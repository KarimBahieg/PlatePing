import { getCategory } from '@plateping/config';
import { advance, normalizePlate, publicStatus, eligibility, reportSchema, respondSchema, abuseReportSchema, PREDEFINED_RESPONSES, type IncidentStatus, type VerificationStatus } from '@plateping/shared';
import type { z } from 'zod';
import { audit } from './audit';
import { getSession, ipOf, parseCookies, type Session } from './auth';
import type { Db } from './db';
import { keyed, randomToken, sessionHash } from './crypto';
import { badRequest, forbidden, HttpError, notFound } from './errors';
import { isSimulation, baseUrl } from './env';
import { allow, count, enforce, LIMITS, record } from './ratelimit';
import { assertJurisdictionEnabled } from './vehicles';
import { bumpIncident, planDeliveries } from './delivery';

export const DEVICE_COOKIE = 'pp_device';
const INCIDENT_TTL_HOURS = 4;
const LINK_TTL_HOURS = 24;

export function deviceIdOf(req: Request): { id: string; isNew: boolean } {
  const given = req.headers.get('x-device-id') ?? parseCookies(req)[DEVICE_COOKIE];
  if (given && /^[A-Za-z0-9_-]{16,64}$/.test(given)) return { id: given, isNew: false };
  return { id: randomToken(24), isNew: true };
}

async function verifyCaptcha(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  if (isSimulation() && token === 'sim-ok') return true; // simulation-only bypass; never active in production mode
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return false; // fail closed
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token }) });
  return !!((await r.json()) as { success?: boolean }).success;
}

const URLISH = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|xyz|info)\b)/i;
export function cleanMessage(m?: string): string | null {
  if (!m) return null;
  const s = m.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (URLISH.test(s)) throw new HttpError(422, 'links_not_allowed', 'Messages cannot contain links');
  return s.slice(0, 240);
}

export interface ReportContext { deviceId: string; session: Session | null; idempotencyKey?: string | null; ip: string }

/**
 * Create a notification request. Deliberately does NOT look the plate up: matching runs afterwards in
 * processIncident(), so response content AND timing are identical whether or not the plate is registered.
 */
export async function createReport(db: Db, input: z.infer<typeof reportSchema>, ctx: ReportContext) {
  const j = await assertJurisdictionEnabled(db, input.jurisdiction);
  const cat = await db.one('SELECT code, enabled FROM incident_categories WHERE code = $1', [input.category]);
  if (!cat?.enabled) throw badRequest('category_unavailable', 'This reason is not available');
  const p = normalizePlate(j, input.plate);
  if (!p.ok) throw new HttpError(422, 'invalid_plate', 'That plate does not match the format for this jurisdiction', { reason: p.reason });
  const message = cleanMessage(input.message);

  let org: any = null;
  if (input.premises) {
    org = await db.one(`SELECT id, settings FROM organizations WHERE slug = $1 AND status = 'active'`, [input.premises]);
    if (!org) throw badRequest('unknown_premises');
    if (!org.settings.allowedCategories.includes(input.category)) throw badRequest('category_unavailable', 'This reason is not accepted at these premises');
  }

  const deviceHash = keyed('device', ctx.deviceId);
  const plateHash = keyed('plate', `${j.code}:${p.normalized}`);
  const ip = ctx.ip;

  // Escalating friction: after a few anonymous reports in an hour, require a CAPTCHA.
  if (!ctx.session) {
    const recent = await count(db, 'report_device', deviceHash, 3600);
    if (recent >= LIMITS.captchaAfter && !(await verifyCaptcha(input.captchaToken))) throw new HttpError(428, 'captcha_required', 'Please complete the verification challenge');
  }

  // Server-side limits. None of them depend on whether the plate is registered (no oracle).
  await enforce(db, 'report_device', deviceHash, LIMITS.reportDevice);
  await enforce(db, 'report_device_day', deviceHash, LIMITS.reportDeviceDay);
  await enforce(db, 'report_ip', ip, LIMITS.reportIp);
  if (ctx.session) await enforce(db, 'report_user', ctx.session.user.id, LIMITS.reportUserDay);
  await enforce(db, 'report_plate', plateHash, LIMITS.reportTargetPlateDay);
  await enforce(db, 'report_pair', `${deviceHash}:${plateHash}`, LIMITS.reportSamePair);
  if ((await count(db, 'report_ip_plate', `${ip}:${plateHash}`, 3600)) === 0) {
    await enforce(db, 'report_distinct_plates_ip', ip, LIMITS.reportDistinctPlatesIp);
    await record(db, 'report_ip_plate', `${ip}:${plateHash}`);
  }

  // Idempotent retries: same device + key → same incident and the same public token.
  const token = ctx.idempotencyKey ? keyed('idem-token', `${deviceHash}:${ctx.idempotencyKey}`).slice(0, 32) : randomToken(24);
  const existing = ctx.idempotencyKey ? await db.one('SELECT expires_at FROM incidents WHERE public_token_hash = $1', [sessionHash(token)]) : null;
  if (!existing) {
    const inc = await db.tx(async (t) => {
      const row = await t.one<{ id: string }>(
        `INSERT INTO incidents (public_token_hash, reporter_user_id, reporter_device_hash, jurisdiction_code, plate_normalized, plate_hash, category_code, message, organization_id, locale, idempotency_key, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now() + make_interval(hours => $12)) RETURNING id`,
        [sessionHash(token), ctx.session?.user.id ?? null, deviceHash, j.code, p.normalized, plateHash, input.category, message, org?.id ?? null, input.locale, ctx.idempotencyKey ?? null, INCIDENT_TTL_HOURS],
      );
      await t.query(`INSERT INTO incident_status_history (incident_id, from_status, to_status, actor) VALUES ($1,NULL,'accepted','system')`, [row!.id]);
      return row!;
    });
    return { id: inc.id, response: publicAccepted(token) };
  }
  return { id: null, response: publicAccepted(token) };
}

/** The ONLY thing a public reporter learns at submission time. Identical for every plate. */
function publicAccepted(token: string) {
  return {
    status: 'accepted' as const,
    incidentToken: token,
    statusUrl: `${baseUrl()}/i/${token}`,
    message: 'If this vehicle is registered and eligible for notifications, your request will be processed.',
  };
}

/** Match, apply recipient-side protections and enqueue deliveries. Runs off the request path (after() or worker). */
export async function processIncident(db: Db, incidentId: string, now = new Date()) {
  const inc = await db.one(
    `SELECT i.*, c.severity FROM incidents i JOIN incident_categories c ON c.code = i.category_code WHERE i.id = $1 AND i.processed_at IS NULL`, [incidentId]);
  if (!inc) return { processed: false };
  const done = async (patch: { status?: IncidentStatus; reason?: string; vehicleId?: string | null; restricted?: boolean } = {}) => {
    await db.query(`UPDATE incidents SET processed_at = now(), target_vehicle_id = $2, suppress_reason = $3, restricted = $4 WHERE id = $1`, [incidentId, patch.vehicleId ?? null, patch.reason ?? null, patch.restricted ?? false]);
    if (patch.status) await bumpIncident(db, incidentId, patch.status, 'system');
    return { processed: true, status: patch.status ?? 'accepted' };
  };

  const j = await assertJurisdictionEnabled(db, inc.jurisdiction_code).catch(() => null);
  if (!j) return done({ reason: 'jurisdiction_disabled' });
  const candidates = await db.query(
    `SELECT v.*, u.status AS owner_status FROM vehicles v LEFT JOIN users u ON u.id = v.owner_user_id
     WHERE v.jurisdiction_code = $1 AND v.plate_normalized = $2 AND v.deleted_at IS NULL AND v.notify_enabled
       AND (v.owner_user_id IS NULL OR u.status = 'active')`,
    [inc.jurisdiction_code, inc.plate_normalized],
  );
  const eligible = candidates.map((v: any) => ({ v, e: eligibility(v.verification_status as VerificationStatus, j, v.verification_expires_at ? new Date(v.verification_expires_at) : null, now) })).filter((x) => x.e.eligible);
  const verified = eligible.find((x) => !x.e.restricted);
  let target = verified;
  if (!target) {
    if (eligible.length === 1) target = eligible[0];
    else return done({ reason: eligible.length > 1 ? 'contested' : 'no_eligible_vehicle', status: undefined });
  }
  const v = target.v;
  const restricted = target.e.restricted;

  // Recipient set: owner (+ active authorized drivers) or fleet operators.
  let recipients: Array<{ userId: string; vehicleId: string }> = [];
  if (v.owner_user_id) {
    recipients.push({ userId: v.owner_user_id, vehicleId: v.id });
    const drv = await db.query(`SELECT d.user_id FROM authorized_drivers d WHERE d.vehicle_id = $1 AND d.status = 'active'`, [v.id]);
    for (const d of drv) recipients.push({ userId: d.user_id, vehicleId: v.id });
  } else {
    const ops = await db.query(`SELECT user_id FROM organization_memberships WHERE organization_id = $1 AND role IN ('owner','admin','operator')`, [v.organization_id]);
    recipients = ops.map((o: any) => ({ userId: o.user_id, vehicleId: v.id }));
  }

  // Recipient-controlled block list (device or registered reporter).
  const blocked = await db.query(
    `SELECT blocker_user_id FROM blocked_relationships WHERE blocker_user_id = ANY($1::uuid[]) AND (blocked_device_hash = $2 OR ($3::uuid IS NOT NULL AND blocked_user_id = $3::uuid))`,
    [recipients.map((r) => r.userId), inc.reporter_device_hash, inc.reporter_user_id],
  );
  const blockedSet = new Set(blocked.map((b: any) => b.blocker_user_id));
  recipients = recipients.filter((r) => !blockedSet.has(r.userId));
  if (recipients.length === 0) return done({ reason: 'blocked', status: 'suppressed', vehicleId: v.id });

  // Duplicate suppression and per-target quota (flood protection).
  const dup = await db.one(
    `SELECT 1 AS x FROM incidents WHERE target_vehicle_id = $1 AND id <> $2 AND status NOT IN ('suppressed','resolved','expired') AND created_at > now() - make_interval(mins => $3)`,
    [v.id, incidentId, LIMITS.duplicateWindowMin],
  );
  if (dup) return done({ reason: 'duplicate', status: 'suppressed', vehicleId: v.id });
  const cap = restricted ? j.limitedVerification.dailyCap : LIMITS.perTargetDelivered;
  const delivered = await db.one(`SELECT count(*)::int n FROM incidents WHERE target_vehicle_id = $1 AND id <> $2 AND suppress_reason IS NULL AND created_at > now() - interval '24 hours'`, [v.id, incidentId]);
  if ((delivered?.n ?? 0) >= cap) return done({ reason: 'target_cap', status: 'suppressed', vehicleId: v.id });

  // Org-level daily cap per plate, if the premises configured one.
  if (inc.organization_id) {
    const org = await db.one('SELECT settings FROM organizations WHERE id = $1', [inc.organization_id]);
    const n = await db.one(`SELECT count(*)::int n FROM incidents WHERE organization_id = $1 AND plate_hash = $2 AND id <> $3 AND created_at > now() - interval '24 hours'`, [inc.organization_id, inc.plate_hash, incidentId]);
    if (org && (n?.n ?? 0) >= org.settings.dailyCapPerPlate) return done({ reason: 'org_cap', status: 'suppressed', vehicleId: v.id });
  }

  for (const r of recipients) await db.query('INSERT INTO incident_recipients (incident_id, user_id, vehicle_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [incidentId, r.userId, r.vehicleId]);
  const queued = await planDeliveries(db, { id: incidentId, severity: inc.severity }, recipients, now);
  return done({ vehicleId: v.id, restricted, status: queued > 0 ? 'queued' : undefined });
}

/** Process any unprocessed incidents (called by the worker and after each request). */
export async function processPendingIncidents(db: Db, limit = 50) {
  const rows = await db.query('SELECT id FROM incidents WHERE processed_at IS NULL ORDER BY created_at LIMIT $1', [limit]);
  for (const r of rows) await processIncident(db, r.id);
  return rows.length;
}

// --- reporter side ------------------------------------------------------------------------------------------------
async function reporterIncident(db: Db, req: Request, ref: string) {
  const isId = /^[0-9a-f-]{36}$/i.test(ref);
  if (isId) {
    const s = await getSession(db, req);
    if (!s) throw notFound();
    const i = await db.one('SELECT * FROM incidents WHERE id = $1 AND reporter_user_id = $2', [ref, s.user.id]);
    if (!i) throw notFound();
    return i;
  }
  const i = await db.one(`SELECT * FROM incidents WHERE public_token_hash = $1 AND created_at > now() - make_interval(hours => $2)`, [sessionHash(ref), LINK_TTL_HOURS]);
  if (!i) throw notFound('incident_not_found');
  return i;
}

const PUBLIC_STATUS_TEXT: Record<string, string> = {
  pending: 'Request accepted. If this vehicle is registered and eligible for notifications, it is being processed.',
  acknowledged: 'The vehicle user has seen your request.',
  coming: 'The vehicle user is on the way.',
  resolved: 'This issue was marked resolved.',
  expired: 'No response yet. The request has expired — you can try again or contact on-site staff.',
};

export function reporterView(i: any, messages: any[]) {
  let pub = publicStatus(i.status as IncidentStatus);
  if (pub === 'pending' && new Date(i.expires_at) < new Date()) pub = 'expired';
  return {
    id: i.id,
    status: pub,
    statusText: PUBLIC_STATUS_TEXT[pub],
    category: i.category_code,
    createdAt: i.created_at,
    etaMinutes: pub === 'coming' ? i.eta_minutes : null,
    etaAt: pub === 'coming' ? i.eta_at : null,
    resolvedAt: i.resolved_at,
    messages: messages.map((m) => ({ id: m.id, from: m.sender_role, kind: m.kind, code: m.predefined_code, body: m.body, at: m.created_at })),
    canFollowUp: !['resolved', 'expired'].includes(pub),
  };
}

export async function getReporterIncident(db: Db, req: Request, ref: string) {
  const i = await reporterIncident(db, req, ref);
  const msgs = await db.query(`SELECT * FROM incident_messages WHERE incident_id = $1 ORDER BY created_at`, [i.id]);
  return reporterView(i, msgs);
}

export async function reporterResolve(db: Db, req: Request, ref: string) {
  const i = await reporterIncident(db, req, ref);
  await closeIncident(db, i.id, 'reporter');
}

export async function reporterFollowUp(db: Db, req: Request, ref: string, body: string) {
  const i = await reporterIncident(db, req, ref);
  if (['resolved', 'expired'].includes(i.status) || new Date(i.expires_at) < new Date()) throw new HttpError(409, 'incident_closed');
  const text = cleanMessage(body)!;
  const n = await db.one(`SELECT count(*)::int n FROM incident_messages WHERE incident_id = $1 AND sender_role = 'reporter'`, [i.id]);
  if (n!.n >= LIMITS.followUpPerIncident) throw new HttpError(429, 'follow_up_limit', 'You have reached the follow-up limit for this request');
  await db.query(`INSERT INTO incident_messages (incident_id, sender_role, sender_user_id, body) VALUES ($1,'reporter',NULL,$2)`, [i.id, text]);
}

export async function reporterAbuse(db: Db, req: Request, ref: string, input: z.infer<typeof abuseReportSchema>) {
  const i = await reporterIncident(db, req, ref);
  const s = await getSession(db, req);
  await db.query(`INSERT INTO abuse_reports (incident_id, filed_by_user_id, filed_by_role, reason, details) VALUES ($1,$2,'reporter',$3,$4)`, [i.id, s?.user.id ?? null, input.reason, input.details ?? null]);
}

async function closeIncident(db: Db, id: string, by: 'reporter' | 'recipient' | 'system' | 'admin') {
  await db.tx(async (t) => {
    const cur = await t.one('SELECT status FROM incidents WHERE id = $1 FOR UPDATE', [id]);
    if (!cur || ['resolved'].includes(cur.status)) return;
    await t.query(`UPDATE incidents SET status = 'resolved', resolved_at = now(), resolved_by = $2 WHERE id = $1`, [id, by]);
    await t.query(`INSERT INTO incident_status_history (incident_id, from_status, to_status, actor) VALUES ($1,$2,'resolved',$3)`, [id, cur.status, by === 'reporter' ? 'reporter' : by === 'recipient' ? 'recipient' : 'system']);
    await t.query(`UPDATE notification_deliveries SET status = 'dead', last_error = 'incident_closed' WHERE incident_id = $1 AND status IN ('pending','deferred','failed')`, [id]);
  });
}

// --- recipient side ---------------------------------------------------------------------------------------------
export async function inbox(db: Db, session: Session) {
  const rows = await db.query(
    `SELECT i.id, i.category_code, i.status, i.created_at, i.restricted, i.eta_minutes, r.read_at, v.plate_display, v.nickname, v.jurisdiction_code
     FROM incident_recipients r JOIN incidents i ON i.id = r.incident_id JOIN vehicles v ON v.id = r.vehicle_id
     WHERE r.user_id = $1 ORDER BY i.created_at DESC LIMIT 100`, [session.user.id]);
  return rows.map((r: any) => ({ id: r.id, category: r.category_code, status: r.status, createdAt: r.created_at, restricted: r.restricted, etaMinutes: r.eta_minutes, unread: !r.read_at, plate: r.plate_display, nickname: r.nickname, jurisdiction: r.jurisdiction_code }));
}

async function recipientIncident(db: Db, session: Session, id: string) {
  const r = await db.one(
    `SELECT i.*, r.read_at, v.plate_display, v.nickname, v.jurisdiction_code AS vj FROM incident_recipients r JOIN incidents i ON i.id = r.incident_id JOIN vehicles v ON v.id = r.vehicle_id WHERE r.user_id = $1 AND i.id = $2`,
    [session.user.id, id]);
  if (!r) throw notFound('incident_not_found'); // not yours → indistinguishable from nonexistent
  return r;
}

export async function recipientView(db: Db, session: Session, id: string) {
  const i = await recipientIncident(db, session, id);
  await db.query('UPDATE incident_recipients SET read_at = COALESCE(read_at, now()) WHERE incident_id = $1 AND user_id = $2', [id, session.user.id]);
  const j = (await import('@plateping/config')).getJurisdiction(i.vj);
  const msgs = await db.query('SELECT * FROM incident_messages WHERE incident_id = $1 ORDER BY created_at', [id]);
  const showText = !i.restricted || j?.limitedVerification.allowFreeText;
  return {
    id: i.id, category: i.category_code, severity: getCategory(i.category_code)?.severity ?? 'routine', status: i.status as IncidentStatus, createdAt: i.created_at, expiresAt: i.expires_at,
    plate: i.plate_display, nickname: i.nickname, message: showText ? i.message : null, messageHidden: !!i.message && !showText,
    restricted: i.restricted, etaMinutes: i.eta_minutes, reporter: i.reporter_user_id ? 'registered' : 'anonymous',
    messages: msgs.map((m: any) => ({ id: m.id, from: m.sender_role, kind: m.kind, code: m.predefined_code, body: m.body, at: m.created_at })),
  };
}

export async function recipientRespond(db: Db, session: Session, id: string, input: z.infer<typeof respondSchema>) {
  const i = await recipientIncident(db, session, id);
  if (['resolved', 'expired'].includes(i.status)) throw new HttpError(409, 'incident_closed');
  if (input.action === 'resolve') { await closeIncident(db, id, 'recipient'); return; }
  if (input.action === 'predefined') {
    if (!input.predefined || !PREDEFINED_RESPONSES.includes(input.predefined)) throw badRequest('invalid_response');
    await db.query(`INSERT INTO incident_messages (incident_id, sender_role, sender_user_id, kind, predefined_code, body) VALUES ($1,'recipient',$2,'predefined',$3,$3)`, [id, session.user.id, input.predefined]);
    if (input.predefined === 'coming_now') await markComing(db, id, 2);
    else if (input.predefined === 'five_minutes') await markComing(db, id, 5);
    else await bumpIncident(db, id, 'acknowledged', 'system'), await stampAck(db, id);
    return;
  }
  if (input.action === 'acknowledge') { await bumpIncident(db, id, 'acknowledged', 'system'); await stampAck(db, id); return; }
  if (input.action === 'coming') { await markComing(db, id, input.etaMinutes ?? 5); return; }
}
async function stampAck(db: Db, id: string) { await db.query('UPDATE incidents SET acknowledged_at = COALESCE(acknowledged_at, now()) WHERE id = $1', [id]); }
async function markComing(db: Db, id: string, eta: number) {
  await stampAck(db, id);
  await bumpIncident(db, id, 'coming', 'system');
  await db.query(`UPDATE incidents SET eta_minutes = $2, eta_at = now() + make_interval(mins => $2) WHERE id = $1`, [id, eta]);
}

export async function recipientMessage(db: Db, session: Session, id: string, body: string) {
  const i = await recipientIncident(db, session, id);
  if (['resolved', 'expired'].includes(i.status)) throw new HttpError(409, 'incident_closed');
  const text = cleanMessage(body)!;
  const n = await db.one(`SELECT count(*)::int n FROM incident_messages WHERE incident_id = $1 AND sender_role = 'recipient'`, [id]);
  if (n!.n >= LIMITS.messagePerIncidentPerSide) throw new HttpError(429, 'message_limit');
  await db.query(`INSERT INTO incident_messages (incident_id, sender_role, sender_user_id, body) VALUES ($1,'recipient',$2,$3)`, [id, session.user.id, text]);
}

export async function recipientAbuse(db: Db, session: Session, id: string, input: z.infer<typeof abuseReportSchema>) {
  const i = await recipientIncident(db, session, id);
  await db.tx(async (t) => {
    await t.query(`INSERT INTO abuse_reports (incident_id, filed_by_user_id, filed_by_role, reason, details) VALUES ($1,$2,'recipient',$3,$4)`, [id, session.user.id, input.reason, input.details ?? null]);
    if (input.block) await t.query(`INSERT INTO blocked_relationships (blocker_user_id, blocked_device_hash, blocked_user_id, incident_id) VALUES ($1,$2,$3,$4)`, [session.user.id, i.reporter_device_hash, i.reporter_user_id, id]);
    await audit(t, { userId: session.user.id }, 'abuse.report', { type: 'incident', id }, { reason: input.reason, block: input.block });
  });
}

/** History for signed-in reporters (incidents they filed). */
export async function reporterHistory(db: Db, session: Session) {
  const rows = await db.query('SELECT id, category_code, status, created_at, expires_at, jurisdiction_code, plate_normalized FROM incidents WHERE reporter_user_id = $1 ORDER BY created_at DESC LIMIT 100', [session.user.id]);
  return rows.map((r: any) => {
    let pub = publicStatus(r.status);
    if (pub === 'pending' && new Date(r.expires_at) < new Date()) pub = 'expired';
    return { id: r.id, category: r.category_code, status: pub, createdAt: r.created_at, jurisdiction: r.jurisdiction_code, plate: r.plate_normalized };
  });
}

/** Expire stale open incidents (retention job + worker). Unmatched, suppressed and unanswered all look the same. */
export async function expireIncidents(db: Db) {
  const rows = await db.query(`UPDATE incidents SET status = 'expired' WHERE status IN ('accepted','queued','sent','delivered','suppressed') AND expires_at < now() RETURNING id, status`);
  for (const r of rows) await db.query(`INSERT INTO incident_status_history (incident_id, from_status, to_status, actor) VALUES ($1,NULL,'expired','system')`, [r.id]);
  return rows.length;
}
export { advance };
