import type { Db } from './db';
import type { Session } from './auth';
import { audit } from './audit';
import { keyed, verifyPassword } from './crypto';
import { HttpError } from './errors';
import { getStorage } from './storage';
import { expireIncidents } from './incidents';

/** GDPR-style data export (Art. 15/20): everything we hold about the account, as machine-readable JSON. */
export async function exportUserData(db: Db, session: Session) {
  const id = session.user.id;
  const q = (sql: string) => db.query(sql, [id]);
  const data = {
    exportedAt: new Date().toISOString(),
    account: await db.one('SELECT id, email, email_verified_at, phone_e164, phone_verified_at, display_name, locale, timezone, status, created_at FROM users WHERE id = $1', [id]),
    vehicles: await q('SELECT id, jurisdiction_code, region_code, plate_display, nickname, relationship, verification_status, verification_method, verified_at, notify_enabled, created_at FROM vehicles WHERE owner_user_id = $1 AND deleted_at IS NULL'),
    verificationClaims: await q('SELECT c.id, c.vehicle_id, c.claim_type, c.method, c.status, c.submitted_at, c.decided_at FROM vehicle_claims c WHERE c.claimant_user_id = $1'),
    evidenceMetadata: await q('SELECT id, claim_id, kind, mime_type, size_bytes, created_at, purged_at FROM verification_evidence WHERE uploader_user_id = $1'),
    notificationPreferences: await q('SELECT vehicle_id, channels, quiet_start, quiet_end, emergency_escalation, language FROM notification_preferences WHERE user_id = $1'),
    pushEndpoints: await q('SELECT platform, created_at, revoked_at FROM push_endpoints WHERE user_id = $1'),
    consents: await q('SELECT kind, version, granted, created_at FROM consent_records WHERE user_id = $1'),
    alertsReceived: await q('SELECT i.id, i.category_code, i.status, i.created_at FROM incident_recipients r JOIN incidents i ON i.id = r.incident_id WHERE r.user_id = $1'),
    reportsFiled: await q('SELECT id, category_code, status, created_at FROM incidents WHERE reporter_user_id = $1'),
    messagesSent: await q('SELECT incident_id, body, created_at FROM incident_messages WHERE sender_user_id = $1'),
    appeals: await q('SELECT kind, message, status, created_at FROM appeals WHERE user_id = $1'),
    supportRequests: await q('SELECT category, message, status, created_at FROM support_requests WHERE user_id = $1'),
  };
  await audit(db, { userId: id }, 'privacy.export', { type: 'user', id });
  return data;
}

/**
 * Erasure: files are deleted from storage first, then personal rows are hard-deleted in one transaction.
 * What remains (and why): audit events keep the pseudonymous actor UUID (security accountability, 12-month policy);
 * incidents keep category/timestamps/status with reporter and target links nulled (aggregate analytics, no person);
 * a deletion_requests row proves the request was honoured, holding only a keyed hash.
 */
export async function deleteAccount(db: Db, session: Session, password: string) {
  const u = await db.one('SELECT password_hash, admin_role FROM users WHERE id = $1', [session.user.id]);
  if (!(await verifyPassword(password, u?.password_hash))) throw new HttpError(403, 'invalid_credentials', 'Password confirmation failed');
  if (u?.admin_role) throw new HttpError(409, 'admin_account', 'Privileged accounts must be removed by a super administrator');
  const sole = await db.one(`SELECT 1 x FROM organization_memberships m WHERE m.user_id = $1 AND m.role = 'owner' AND NOT EXISTS (SELECT 1 FROM organization_memberships o WHERE o.organization_id = m.organization_id AND o.role = 'owner' AND o.user_id <> $1)`, [session.user.id]);
  if (sole) throw new HttpError(409, 'sole_org_owner', 'Transfer ownership of your organization before deleting your account');

  const files = await db.query(`SELECT e.storage_key FROM verification_evidence e WHERE e.uploader_user_id = $1 AND e.purged_at IS NULL`, [session.user.id]);
  for (const f of files) await getStorage().delete(f.storage_key);
  await db.tx(async (t) => {
    await t.query('INSERT INTO deletion_requests (user_id, user_ref_hash, status, completed_at) VALUES ($1,$2,\'completed\', now())', [session.user.id, keyed('user-ref', session.user.id)]);
    await t.query('UPDATE deletion_requests SET user_id = NULL WHERE user_id = $1', [session.user.id]);
    await t.query('DELETE FROM users WHERE id = $1', [session.user.id]); // cascades vehicles, claims, evidence rows, prefs, sessions, consents, endpoints, memberships
    await audit(t, { userId: null }, 'privacy.account_deleted', { type: 'user_ref', id: keyed('user-ref', session.user.id).slice(0, 16) });
  });
}

/** Scheduled retention (npm run retention / POST /api/internal/cron). Idempotent. */
export async function runRetention(db: Db) {
  const out: Record<string, number> = {};
  const evidence = await db.query('SELECT id, storage_key FROM verification_evidence WHERE purged_at IS NULL AND retention_until IS NOT NULL AND retention_until < now()');
  for (const e of evidence) { await getStorage().delete(e.storage_key); await db.query('UPDATE verification_evidence SET purged_at = now() WHERE id = $1', [e.id]); }
  out.evidencePurged = evidence.length;
  out.incidentsExpired = await expireIncidents(db);
  const c = async (k: string, sql: string) => { out[k] = (await db.query(`WITH d AS (${sql} RETURNING 1) SELECT count(*)::int n FROM d`))[0].n; };
  // Plates and free text are erased from closed incidents after 7 days (unless an abuse case is still open on them).
  await c('incidentsMinimized', `UPDATE incidents SET plate_normalized = NULL, message = NULL WHERE status IN ('resolved','expired','suppressed') AND created_at < now() - interval '7 days' AND (plate_normalized IS NOT NULL OR message IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM abuse_reports a WHERE a.incident_id = incidents.id AND a.status = 'open')`);
  await c('messagesDeleted', `DELETE FROM incident_messages WHERE created_at < now() - interval '30 days'`);
  await c('rateEventsDeleted', `DELETE FROM rate_limit_events WHERE created_at < now() - interval '2 days'`);
  await c('sessionsDeleted', `DELETE FROM sessions WHERE expires_at < now() - interval '1 day' OR revoked_at < now() - interval '1 day'`);
  await c('otpDeleted', `DELETE FROM contact_verifications WHERE created_at < now() - interval '1 day'`);
  await c('webhookEventsDeleted', `DELETE FROM webhook_events WHERE received_at < now() - interval '7 days'`);
  await c('supportErased', `UPDATE support_requests SET reply_to = NULL, message = '[erased]' WHERE created_at < now() - interval '90 days' AND (reply_to IS NOT NULL OR message <> '[erased]')`);
  await c('outboxDeleted', `DELETE FROM dev_outbox WHERE created_at < now() - interval '1 day'`);
  await c('verificationsExpired', `UPDATE vehicles SET verification_status = 'expired', updated_at = now() WHERE verification_status = 'vehicle_verified' AND verification_expires_at < now()`);
  return out;
}
