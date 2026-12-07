import { can, type AdminRole } from '@plateping/shared';
import { JURISDICTIONS } from '@plateping/config';
import type { Db } from './db';
import type { Session } from './auth';
import { audit } from './audit';
import { buildRegistry } from './messaging';
import { forbidden, HttpError, notFound } from './errors';
import { isSimulation } from './env';

const maskEmail = (e: string | null) => (e ? e.replace(/^(.).*?(@.)(.*)$/, (_m, a, b, c) => `${a}•••${b}${'•'.repeat(Math.max(2, c.length - 2))}`) : null);
const A = (s: Session) => ({ userId: s.user.id, role: s.user.adminRole });

/** Ordinary roles see masked contact data only. Full detail needs super_admin or a time-boxed, audited support grant. */
export async function listUsers(db: Db, admin: Session, q?: string) {
  const rows = await db.query(
    `SELECT u.id, u.display_name, u.email, u.status, u.admin_role, u.created_at, (u.email_verified_at IS NOT NULL OR u.phone_verified_at IS NOT NULL) AS contact_verified,
            (SELECT count(*)::int FROM vehicles v WHERE v.owner_user_id = u.id AND v.deleted_at IS NULL) AS vehicles
     FROM users u WHERE ($1::text IS NULL OR u.display_name ILIKE '%' || $1 || '%' OR u.id::text = $1) ORDER BY u.created_at DESC LIMIT 100`, [q?.trim() || null]);
  return rows.map((r: any) => ({ id: r.id, displayName: r.display_name, emailMasked: maskEmail(r.email), status: r.status, adminRole: r.admin_role, contactVerified: r.contact_verified, vehicles: r.vehicles, createdAt: r.created_at }));
}

export async function userDetail(db: Db, admin: Session, userId: string) {
  const grant = await db.one('SELECT id FROM support_access_grants WHERE grantee_user_id = $1 AND subject_user_id = $2 AND expires_at > now()', [admin.user.id, userId]);
  const full = can(admin.user.adminRole, 'user:view_full') || !!grant;
  const u = await db.one('SELECT id, display_name, email, phone_e164, status, suspended_reason, created_at, locale FROM users WHERE id = $1', [userId]);
  if (!u) throw notFound();
  const vehicles = await db.query('SELECT id, jurisdiction_code, plate_display, verification_status, relationship FROM vehicles WHERE owner_user_id = $1 AND deleted_at IS NULL', [userId]);
  await audit(db, A(admin), full ? 'user.view_full' : 'user.view_basic', { type: 'user', id: userId });
  return { id: u.id, displayName: u.display_name, email: full ? u.email : maskEmail(u.email), phone: full ? u.phone_e164 : u.phone_e164 ? '••••' + u.phone_e164.slice(-3) : null, status: u.status, suspendedReason: u.suspended_reason, createdAt: u.created_at, fullAccess: full,
    vehicles: vehicles.map((v: any) => ({ id: v.id, jurisdiction: v.jurisdiction_code, plate: v.plate_display, status: v.verification_status, relationship: v.relationship })) };
}

export async function setUserStatus(db: Db, admin: Session, userId: string, status: 'active' | 'suspended', reason?: string) {
  if (userId === admin.user.id) throw forbidden('self_action');
  const u = await db.one('SELECT admin_role FROM users WHERE id = $1', [userId]);
  if (!u) throw notFound();
  if (u.admin_role && !can(admin.user.adminRole, 'role:manage')) throw forbidden();
  await db.tx(async (t) => {
    await t.query('UPDATE users SET status = $2, suspended_reason = $3, updated_at = now() WHERE id = $1', [userId, status, status === 'suspended' ? reason ?? 'policy' : null]);
    if (status === 'suspended') await t.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
    await audit(t, A(admin), `user.${status === 'suspended' ? 'suspend' : 'reinstate'}`, { type: 'user', id: userId }, { reason });
  });
}

export async function grantSupportAccess(db: Db, admin: Session, granteeId: string, subjectId: string, reason: string, minutes = 60) {
  if (reason.trim().length < 10) throw new HttpError(422, 'reason_required', 'Describe the support case (min. 10 characters)');
  await db.query(`INSERT INTO support_access_grants (grantee_user_id, subject_user_id, granted_by, reason, expires_at) VALUES ($1,$2,$3,$4, now() + make_interval(mins => $5))`, [granteeId, subjectId, admin.user.id, reason, Math.min(minutes, 240)]);
  await audit(db, A(admin), 'support.grant', { type: 'user', id: subjectId }, { grantee: granteeId, minutes });
}

export async function setAdminRole(db: Db, admin: Session, userId: string, role: AdminRole | null) {
  if (userId === admin.user.id) throw forbidden('self_action');
  await db.query('UPDATE users SET admin_role = $2, mfa_enabled_at = CASE WHEN $2::text IS NULL THEN NULL ELSE mfa_enabled_at END WHERE id = $1', [userId, role]);
  await db.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1', [userId]); // role changes take effect immediately
  await audit(db, A(admin), 'admin.role_set', { type: 'user', id: userId }, { role });
}

// Abuse -----------------------------------------------------------------------------------------------------
export async function listAbuse(db: Db, status = 'open') {
  const rows = await db.query(`SELECT a.id, a.incident_id, a.filed_by_role, a.reason, a.details, a.status, a.created_at, i.category_code, i.jurisdiction_code FROM abuse_reports a LEFT JOIN incidents i ON i.id = a.incident_id WHERE a.status = $1 ORDER BY a.created_at LIMIT 100`, [status]);
  return rows.map((r: any) => ({ id: r.id, incidentId: r.incident_id, filedBy: r.filed_by_role, reason: r.reason, details: r.details, status: r.status, createdAt: r.created_at, category: r.category_code, jurisdiction: r.jurisdiction_code }));
}
export async function handleAbuse(db: Db, admin: Session, id: string, action: 'actioned' | 'dismissed', note?: string, suspendReporter = false) {
  await db.tx(async (t) => {
    const a = await t.one('SELECT a.*, i.reporter_user_id FROM abuse_reports a LEFT JOIN incidents i ON i.id = a.incident_id WHERE a.id = $1', [id]);
    if (!a) throw notFound();
    await t.query('UPDATE abuse_reports SET status = $2, handled_by = $3, handled_note = $4, handled_at = now() WHERE id = $1', [id, action, admin.user.id, note ?? null]);
    if (action === 'actioned' && suspendReporter && a.filed_by_role === 'recipient' && a.reporter_user_id) {
      await t.query(`UPDATE users SET status = 'suspended', suspended_reason = 'abuse report', updated_at = now() WHERE id = $1`, [a.reporter_user_id]);
      await t.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1', [a.reporter_user_id]);
    }
    await audit(t, A(admin), `abuse.${action}`, { type: 'abuse_report', id });
  });
}

export async function listAppeals(db: Db, status = 'open') {
  return (await db.query(`SELECT a.id, a.kind, a.message, a.status, a.created_at, u.display_name FROM appeals a JOIN users u ON u.id = a.user_id WHERE a.status = $1 ORDER BY a.created_at LIMIT 100`, [status])).map((r: any) => ({ id: r.id, kind: r.kind, message: r.message, status: r.status, createdAt: r.created_at, user: r.display_name }));
}
export async function decideAppeal(db: Db, admin: Session, id: string, outcome: 'upheld' | 'overturned', note?: string) {
  await db.tx(async (t) => {
    const a = await t.one('SELECT * FROM appeals WHERE id = $1 AND status = \'open\' FOR UPDATE', [id]);
    if (!a) throw notFound();
    await t.query('UPDATE appeals SET status = $2, decided_by = $3, decision_note = $4, decided_at = now() WHERE id = $1', [id, outcome, admin.user.id, note ?? null]);
    if (outcome === 'overturned' && a.kind === 'account') await t.query(`UPDATE users SET status = 'active', suspended_reason = NULL WHERE id = $1 AND status = 'suspended'`, [a.user_id]);
    await audit(t, A(admin), `appeal.${outcome}`, { type: 'appeal', id });
  });
}

// Operations ------------------------------------------------------------------------------------------------
export async function listIncidentsAdmin(db: Db, limit = 100) {
  const rows = await db.query(`SELECT id, jurisdiction_code, category_code, status, suppress_reason, restricted, created_at, acknowledged_at, resolved_at, (target_vehicle_id IS NOT NULL) AS matched, left(plate_hash, 8) AS plate_ref FROM incidents ORDER BY created_at DESC LIMIT $1`, [limit]);
  return rows.map((r: any) => ({ id: r.id, jurisdiction: r.jurisdiction_code, category: r.category_code, status: r.status, suppressReason: r.suppress_reason, restricted: r.restricted, matched: r.matched, plateRef: r.plate_ref, createdAt: r.created_at, acknowledgedAt: r.acknowledged_at, resolvedAt: r.resolved_at }));
}
export async function deliveryMonitor(db: Db) {
  const byStatus = await db.query(`SELECT channel, status, count(*)::int n FROM notification_deliveries WHERE created_at > now() - interval '7 days' GROUP BY channel, status ORDER BY channel, status`);
  const recent = await db.query(`SELECT d.id, d.channel, d.status, d.provider, d.attempts, d.last_error, d.created_at, d.next_attempt_at FROM notification_deliveries d ORDER BY d.created_at DESC LIMIT 50`);
  return { byStatus, recent: recent.map((r: any) => ({ id: r.id, channel: r.channel, status: r.status, provider: r.provider, attempts: r.attempts, error: r.last_error, createdAt: r.created_at, nextAttemptAt: r.next_attempt_at })) };
}
export async function jurisdictionAdmin(db: Db) {
  const rows = await db.query('SELECT code, enabled FROM jurisdictions');
  const en = new Map(rows.map((r: any) => [r.code, r.enabled]));
  const counts = await db.query(`SELECT jurisdiction_code c, count(*) FILTER (WHERE verification_status = 'vehicle_verified')::int verified, count(*)::int total FROM vehicles WHERE deleted_at IS NULL GROUP BY 1`);
  const cm = new Map(counts.map((r: any) => [r.c, r]));
  return JURISDICTIONS.filter((j) => !j.simulationOnly || isSimulation()).map((j) => ({
    code: j.code, name: j.name, enabled: en.get(j.code) ?? false, methods: j.verificationMethods, registryProvider: j.registryProvider, limitedVerification: j.limitedVerification,
    plateFormats: j.plateFormats.map((f) => f.pattern), legalReview: j.legalReview, vehicles: (cm.get(j.code) as any)?.total ?? 0, verified: (cm.get(j.code) as any)?.verified ?? 0,
  }));
}
export async function setJurisdictionEnabled(db: Db, admin: Session, code: string, enabled: boolean) {
  const r = await db.one('UPDATE jurisdictions SET enabled = $2 WHERE code = $1 RETURNING code', [code, enabled]);
  if (!r) throw notFound();
  await audit(db, A(admin), 'jurisdiction.toggle', { type: 'jurisdiction', id: code }, { enabled });
}
export const providerStatus = (db: Db) => buildRegistry(db).status();
export async function auditLog(db: Db, filter?: { action?: string }) {
  const rows = await db.query(`SELECT a.id::int, a.action, a.actor_role, a.target_type, a.target_id, a.created_at, u.display_name FROM audit_events a LEFT JOIN users u ON u.id = a.actor_user_id WHERE ($1::text IS NULL OR a.action LIKE $1 || '%') ORDER BY a.id DESC LIMIT 200`, [filter?.action ?? null]);
  return rows.map((r: any) => ({ id: r.id, action: r.action, role: r.actor_role, targetType: r.target_type, targetId: r.target_id, at: r.created_at, actor: r.display_name }));
}
export async function privacyRequests(db: Db) {
  return (await db.query('SELECT id, status, requested_at, completed_at, left(user_ref_hash, 10) AS ref FROM deletion_requests ORDER BY requested_at DESC LIMIT 100')).map((r: any) => ({ id: r.id, status: r.status, requestedAt: r.requested_at, completedAt: r.completed_at, ref: r.ref }));
}
export async function health(db: Db) {
  const t0 = Date.now();
  await db.query('SELECT 1');
  const q = await db.one(`SELECT (SELECT count(*)::int FROM notification_deliveries WHERE status IN ('pending','failed','deferred') AND next_attempt_at <= now()) AS due,
     (SELECT count(*)::int FROM notification_deliveries WHERE status = 'dead' AND created_at > now() - interval '24 hours') AS dead24,
     (SELECT count(*)::int FROM incidents WHERE processed_at IS NULL AND created_at < now() - interval '1 minute') AS unprocessed,
     (SELECT count(*)::int FROM vehicle_claims WHERE status IN ('open','under_review','needs_info') AND method <> 'registry') AS review_backlog`);
  const providers = providerStatus(db);
  return { database: { ok: true, latencyMs: Date.now() - t0 }, queue: q, providers, simulationMode: isSimulation(), providersNotConfigured: providers.filter((p) => !p.configured).map((p) => p.name) };
}
