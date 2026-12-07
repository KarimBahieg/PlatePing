import { alertTemplate, backoffSeconds, shouldRetry, MAX_ATTEMPTS, verifyWebhook, type Channel } from '@plateping/notifications';
import { advance, shouldDefer, quietHoursEnd, type IncidentStatus } from '@plateping/shared';
import type { Db } from './db';
import { buildRegistry } from './messaging';
import { baseUrl, webhookSecret } from './env';
import { HttpError } from './errors';

interface Recipient { userId: string; vehicleId: string }

/** Decide which channels each recipient gets for an incident and enqueue delivery rows. Returns the number enqueued. */
export async function planDeliveries(db: Db, incident: { id: string; severity: 'routine' | 'safety' }, recipients: Recipient[], now = new Date()): Promise<number> {
  let n = 0;
  for (const r of recipients) {
    const u = await db.one('SELECT id, email, email_verified_at, phone_e164, phone_verified_at, locale, timezone FROM users WHERE id = $1 AND status = \'active\'', [r.userId]);
    if (!u) continue;
    const prefs = (await db.one('SELECT * FROM notification_preferences WHERE user_id = $1 AND vehicle_id = $2', [r.userId, r.vehicleId]))
      ?? (await db.one('SELECT * FROM notification_preferences WHERE user_id = $1 AND vehicle_id IS NULL', [r.userId]));
    const ch = prefs?.channels ?? { push: true, email: true, sms: false };
    const q = { start: prefs?.quiet_start ?? null, end: prefs?.quiet_end ?? null, timezone: u.timezone ?? 'UTC' };
    const defer = shouldDefer(q, { severity: incident.severity, emergencyEscalation: !!prefs?.emergency_escalation }, now);
    const when = defer ? quietHoursEnd(q, now) : now;
    const dests: Array<{ channel: Channel; to: string }> = [];
    if (ch.push) for (const e of await db.query('SELECT token FROM push_endpoints WHERE user_id = $1 AND revoked_at IS NULL', [u.id])) dests.push({ channel: 'push', to: e.token });
    if (ch.email && u.email && u.email_verified_at) dests.push({ channel: 'email', to: u.email });
    if (ch.sms && u.phone_e164 && u.phone_verified_at) dests.push({ channel: 'sms', to: u.phone_e164 });
    for (const d of dests) {
      await db.query(
        `INSERT INTO notification_deliveries (incident_id, recipient_user_id, channel, destination, status, next_attempt_at) VALUES ($1,$2,$3,$4,$5,$6)`,
        [incident.id, u.id, d.channel, d.to, defer ? 'deferred' : 'pending', when],
      );
      n++;
    }
  }
  return n;
}

async function bumpIncident(db: Db, incidentId: string, to: IncidentStatus, actor: 'system' | 'provider' = 'provider') {
  const cur = await db.one('SELECT status FROM incidents WHERE id = $1 FOR UPDATE', [incidentId]);
  if (!cur) return;
  const next = advance(cur.status, to);
  if (next !== cur.status) {
    await db.query('UPDATE incidents SET status = $2 WHERE id = $1', [incidentId, next]);
    await db.query('INSERT INTO incident_status_history (incident_id, from_status, to_status, actor) VALUES ($1,$2,$3,$4)', [incidentId, cur.status, next, actor]);
  }
}
export { bumpIncident };

/**
 * Worker tick: claim due deliveries (SKIP LOCKED so several workers can run), send through the provider registry
 * with failover, record every attempt, and schedule retries with backoff. Safe to call repeatedly.
 */
export async function processDueDeliveries(db: Db, opts: { limit?: number; now?: Date } = {}): Promise<{ attempted: number; sent: number; failed: number; dead: number }> {
  const registry = buildRegistry(db);
  const stats = { attempted: 0, sent: 0, failed: 0, dead: 0 };
  const claimed = await db.tx(async (t) =>
    t.query(
      `UPDATE notification_deliveries SET status = 'sending', attempts = attempts + 1
       WHERE id IN (SELECT id FROM notification_deliveries WHERE status IN ('pending','deferred','failed') AND next_attempt_at <= $2 ORDER BY next_attempt_at LIMIT $1 FOR UPDATE SKIP LOCKED)
       RETURNING *`,
      [opts.limit ?? 50, opts.now ?? new Date()],
    ),
  );
  for (const d of claimed) {
    stats.attempted++;
    const inc = await db.one(
      `SELECT i.id, i.status, i.locale, c.severity FROM incidents i JOIN incident_categories c ON c.code = i.category_code WHERE i.id = $1`, [d.incident_id]);
    // Do not alert about incidents that are already finished.
    if (!inc || ['resolved', 'expired'].includes(inc.status)) {
      await db.query(`UPDATE notification_deliveries SET status = 'dead', last_error = 'incident_closed' WHERE id = $1`, [d.id]);
      continue;
    }
    const user = await db.one('SELECT locale FROM users WHERE id = $1', [d.recipient_user_id]);
    const locale = (user?.locale ?? 'en') as 'en' | 'ar';
    const link = `${baseUrl()}/app/inbox/${d.incident_id}`;
    const tpl = alertTemplate(locale, inc.severity, d.channel, link);
    const res = await registry.send({ deliveryId: d.id, channel: d.channel, to: d.destination, title: tpl.title, body: tpl.body, deepLink: link, locale });
    await db.query('INSERT INTO delivery_attempts (delivery_id, attempt_no, provider, outcome, error) VALUES ($1,$2,$3,$4,$5)', [d.id, d.attempts, res.provider ?? null, res.ok ? 'sent' : 'error', res.ok ? null : res.error]);
    if (res.ok) {
      stats.sent++;
      await db.query(`UPDATE notification_deliveries SET status = $2, provider = $3, provider_message_id = $4, sent_at = now(), last_error = NULL, delivered_at = CASE WHEN $2 = 'delivered' THEN now() END WHERE id = $1`, [d.id, res.status, res.provider, res.providerMessageId]);
      await bumpIncident(db, d.incident_id, res.status === 'delivered' ? 'delivered' : 'sent');
    } else if (shouldRetry(d.attempts, res.retryable)) {
      stats.failed++;
      await db.query(`UPDATE notification_deliveries SET status = 'failed', provider = $2, last_error = $3, next_attempt_at = now() + make_interval(secs => $4) WHERE id = $1`, [d.id, res.provider ?? null, res.error, backoffSeconds(d.attempts)]);
    } else {
      stats.dead++;
      await db.query(`UPDATE notification_deliveries SET status = 'dead', provider = $2, last_error = $3 WHERE id = $1`, [d.id, res.provider ?? null, `${res.error}${d.attempts >= MAX_ATTEMPTS ? ':max_attempts' : ''}`]);
    }
  }
  return stats;
}

/**
 * Provider webhook (delivery receipts). Signed with HMAC-SHA256 over `${t}.${body}`; stale timestamps and repeated
 * event IDs are rejected. Only a valid signature can change a delivery's status — reporters and recipients cannot.
 *
 * NOTE: real vendors each have their own signature format (Twilio, Resend/Svix, …). This generic verifier is what the
 * simulation and a self-hosted relay use; add a vendor-specific verifier per provider before enabling their webhooks.
 */
export async function handleWebhook(db: Db, provider: string, rawBody: string, signature: string | null) {
  const secret = webhookSecret(provider);
  if (!secret) throw new HttpError(404, 'webhook_not_configured');
  const check = verifyWebhook(secret, rawBody, signature);
  if (!check.ok) throw new HttpError(401, 'invalid_signature', `Webhook rejected: ${check.reason}`);
  let ev: { eventId: string; type: 'delivered' | 'failed' | 'opened'; messageId: string; error?: string };
  try { ev = JSON.parse(rawBody); } catch { throw new HttpError(400, 'invalid_json'); }
  if (!ev?.eventId || !ev?.messageId || !['delivered', 'failed', 'opened'].includes(ev.type)) throw new HttpError(400, 'invalid_event');
  const fresh = await db.one('INSERT INTO webhook_events (id, provider) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id', [`${provider}:${ev.eventId}`, provider]);
  if (!fresh) return { duplicate: true };
  const d = await db.one('SELECT id, incident_id FROM notification_deliveries WHERE provider_message_id = $1', [ev.messageId]);
  if (!d) return { matched: false };
  if (ev.type === 'delivered') {
    await db.query(`UPDATE notification_deliveries SET status = 'delivered', delivered_at = now() WHERE id = $1 AND status IN ('sent','sending')`, [d.id]);
    await bumpIncident(db, d.incident_id, 'delivered');
  } else if (ev.type === 'failed') {
    await db.query(`UPDATE notification_deliveries SET status = 'failed', last_error = $2, next_attempt_at = now() + interval '30 seconds' WHERE id = $1 AND status IN ('sent','sending')`, [d.id, (ev.error ?? 'provider_reported_failure').slice(0, 200)]);
  }
  return { matched: true };
}
