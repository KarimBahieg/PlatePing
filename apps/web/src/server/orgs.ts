import { PLANS, getPlan, enabledCategories } from '@plateping/config';
import { orgCan, publicStatus, normalizePlate, maskPlate, type OrgRole } from '@plateping/shared';
import type { Db } from './db';
import type { Session } from './auth';
import { audit } from './audit';
import { randomToken } from './crypto';
import { conflict, forbidden, HttpError, notFound, badRequest } from './errors';
import { assertJurisdictionEnabled } from './vehicles';
import { baseUrl, enabledCategoriesEnv, isSimulation } from './env';

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'org';

export async function createOrg(db: Db, session: Session, input: { name: string; type: string }) {
  return db.tx(async (t) => {
    const slug = `${slugify(input.name)}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
    const o = await t.one(`INSERT INTO organizations (name, slug, type) VALUES ($1,$2,$3) RETURNING *`, [input.name, slug, input.type]);
    await t.query(`INSERT INTO organization_memberships (organization_id, user_id, role) VALUES ($1,$2,'owner')`, [o!.id, session.user.id]);
    await t.query(`INSERT INTO organization_subscriptions (organization_id, plan_code, status) VALUES ($1,'community','trialing')`, [o!.id]);
    await audit(t, { userId: session.user.id }, 'org.create', { type: 'org', id: o!.id, orgId: o!.id });
    return orgView(o, 'owner');
  });
}

const orgView = (o: any, role: OrgRole) => ({ id: o.id, name: o.name, slug: o.slug, type: o.type, role, settings: o.settings, premisesLink: `${baseUrl()}/r/${o.slug}` });

export async function myOrgs(db: Db, session: Session) {
  const rows = await db.query(`SELECT o.*, m.role FROM organizations o JOIN organization_memberships m ON m.organization_id = o.id WHERE m.user_id = $1 ORDER BY o.name`, [session.user.id]);
  return rows.map((r: any) => orgView(r, r.role));
}

/**
 * Tenant isolation choke point. EVERY organization query goes through this: a non-member receives 404 (not 403), so
 * the existence of other tenants' organizations is not revealed. Role permissions are then checked on top.
 */
export async function orgAccess(db: Db, session: Session, orgId: string, perm?: string) {
  if (!/^[0-9a-f-]{36}$/i.test(orgId)) throw notFound('org_not_found');
  const r = await db.one(`SELECT o.*, m.role FROM organizations o JOIN organization_memberships m ON m.organization_id = o.id WHERE o.id = $1 AND m.user_id = $2 AND o.status = 'active'`, [orgId, session.user.id]);
  if (!r) throw notFound('org_not_found');
  if (perm && !orgCan(r.role, perm)) throw forbidden();
  return { org: r, role: r.role as OrgRole };
}

export async function subscription(db: Db, session: Session, orgId: string) {
  await orgAccess(db, session, orgId);
  const s = await db.one('SELECT * FROM organization_subscriptions WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1', [orgId]);
  const plan = getPlan(s?.plan_code ?? 'free')!;
  const used = await db.one(`SELECT (SELECT count(*)::int FROM incidents WHERE organization_id = $1 AND created_at > date_trunc('month', now())) AS incidents, (SELECT count(*)::int FROM vehicles WHERE organization_id = $1 AND deleted_at IS NULL) AS vehicles, (SELECT count(*)::int FROM organization_memberships WHERE organization_id = $1) AS seats`, [orgId]);
  return { plan, status: s?.status ?? 'active', usage: used, plans: PLANS };
}

/** Billing-ready: plan changes are recorded here; payment collection is provider-specific (docs/integrations.md). */
export async function changePlan(db: Db, session: Session, orgId: string, planCode: string) {
  await orgAccess(db, session, orgId, 'billing:manage');
  if (!getPlan(planCode)) throw badRequest('unknown_plan');
  if (!isSimulation()) throw new HttpError(501, 'billing_not_configured', 'Connect a billing provider to change plans (see docs/integrations.md)');
  await db.query(`UPDATE organization_subscriptions SET plan_code = $2, status = 'active' WHERE organization_id = $1`, [orgId, planCode]);
  await audit(db, { userId: session.user.id }, 'org.plan_change', { type: 'org', id: orgId, orgId }, { planCode, simulated: true });
}

export async function addMember(db: Db, session: Session, orgId: string, email: string, role: 'admin' | 'operator' | 'viewer') {
  await orgAccess(db, session, orgId, 'members:manage');
  const sub = await subscription(db, session, orgId);
  if (sub.usage.seats >= sub.plan.entitlements.seats) throw new HttpError(402, 'seat_limit', 'Your plan has no free seats');
  const u = await db.one(`SELECT id FROM users WHERE lower(email) = $1 AND status = 'active'`, [email.toLowerCase()]);
  if (u) await db.query(`INSERT INTO organization_memberships (organization_id, user_id, role) VALUES ($1,$2,$3) ON CONFLICT (organization_id, user_id) DO NOTHING`, [orgId, u.id, role]);
  await audit(db, { userId: session.user.id }, 'org.member_add', { type: 'org', id: orgId, orgId }, { role }); // same response whether or not the person has an account
}
export async function listMembers(db: Db, session: Session, orgId: string) {
  await orgAccess(db, session, orgId, 'members:manage');
  return (await db.query(`SELECT m.id, m.role, u.display_name, u.email FROM organization_memberships m JOIN users u ON u.id = m.user_id WHERE m.organization_id = $1 ORDER BY m.created_at`, [orgId])).map((r: any) => ({ id: r.id, role: r.role, displayName: r.display_name, email: r.email }));
}
export async function removeMember(db: Db, session: Session, orgId: string, memberId: string) {
  await orgAccess(db, session, orgId, 'members:manage');
  const m = await db.one('SELECT * FROM organization_memberships WHERE id = $1 AND organization_id = $2', [memberId, orgId]);
  if (!m) throw notFound();
  if (m.role === 'owner') { const n = await db.one(`SELECT count(*)::int n FROM organization_memberships WHERE organization_id = $1 AND role = 'owner'`, [orgId]); if (n!.n <= 1) throw conflict('last_owner'); }
  await db.query('DELETE FROM organization_memberships WHERE id = $1', [memberId]);
  await audit(db, { userId: session.user.id }, 'org.member_remove', { type: 'org', id: orgId, orgId });
}

export async function updatePolicy(db: Db, session: Session, orgId: string, policy: { allowedCategories: string[]; dailyCapPerPlate: number; showMaskedPlates: boolean }) {
  await orgAccess(db, session, orgId, 'policy:manage');
  const allowed = new Set(enabledCategories(enabledCategoriesEnv()).map((c) => c.code));
  if (!policy.allowedCategories.every((c) => allowed.has(c))) throw badRequest('category_unavailable');
  await db.query('UPDATE organizations SET settings = $2 WHERE id = $1', [orgId, JSON.stringify(policy)]);
  await audit(db, { userId: session.user.id }, 'org.policy_update', { type: 'org', id: orgId, orgId }, policy);
}

// Fleet vehicles ---------------------------------------------------------------------------------------------------
export async function addFleetVehicle(db: Db, session: Session, orgId: string, input: { jurisdiction: string; plate: string; nickname?: string }) {
  await orgAccess(db, session, orgId, 'fleet:manage');
  const sub = await subscription(db, session, orgId);
  if (sub.usage.vehicles >= sub.plan.entitlements.fleetVehicles) throw new HttpError(402, 'fleet_limit', 'Your plan has no free fleet slots');
  const j = await assertJurisdictionEnabled(db, input.jurisdiction);
  const p = normalizePlate(j, input.plate);
  if (!p.ok) throw new HttpError(422, 'invalid_plate', 'Invalid plate for this jurisdiction', { reason: p.reason });
  try {
    const v = await db.one(`INSERT INTO vehicles (organization_id, jurisdiction_code, plate_normalized, plate_display, nickname, relationship, verification_status) VALUES ($1,$2,$3,$4,$5,'company','contact_verified') RETURNING id`, [orgId, j.code, p.normalized, p.display, input.nickname ?? null]);
    await audit(db, { userId: session.user.id }, 'org.vehicle_add', { type: 'vehicle', id: v!.id, orgId });
    return { id: v!.id };
  } catch (e: any) { if (/duplicate key|unique/i.test(String(e?.message))) throw conflict('already_registered'); throw e; }
}
export async function listFleet(db: Db, session: Session, orgId: string) {
  await orgAccess(db, session, orgId, 'incidents:view');
  return (await db.query(`SELECT id, jurisdiction_code, plate_display, nickname, verification_status FROM vehicles WHERE organization_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`, [orgId])).map((r: any) => ({ id: r.id, jurisdiction: r.jurisdiction_code, plate: r.plate_display, nickname: r.nickname, verificationStatus: r.verification_status }));
}
export async function removeFleetVehicle(db: Db, session: Session, orgId: string, vehicleId: string) {
  await orgAccess(db, session, orgId, 'fleet:manage');
  await db.query('UPDATE vehicles SET deleted_at = now(), notify_enabled = false WHERE id = $1 AND organization_id = $2', [vehicleId, orgId]);
}

// Incidents, metrics, audit ------------------------------------------------------------------------------------------
/**
 * Organizations never see owner identity. Premises incidents (someone reported a vehicle at the site) expose only the
 * reporter-visible status — an operator cannot learn whether the reported vehicle is registered. Incidents about the
 * organization's OWN fleet vehicles show the full ladder because the org is the recipient.
 */
export async function orgIncidents(db: Db, session: Session, orgId: string, limit = 100) {
  const { org } = await orgAccess(db, session, orgId, 'incidents:view');
  const rows = await db.query(
    `SELECT i.id, i.category_code, i.status, i.created_at, i.acknowledged_at, i.resolved_at, i.plate_normalized, i.expires_at, (i.organization_id = $1) AS premises, (v.organization_id = $1) AS fleet
     FROM incidents i LEFT JOIN vehicles v ON v.id = i.target_vehicle_id
     WHERE i.organization_id = $1 OR v.organization_id = $1 ORDER BY i.created_at DESC LIMIT $2`, [orgId, limit]);
  return rows.map((r: any) => {
    let pub = publicStatus(r.status);
    if (pub === 'pending' && new Date(r.expires_at) < new Date()) pub = 'expired';
    return {
      id: r.id, category: r.category_code, source: r.fleet ? 'fleet' : 'premises', status: r.fleet ? r.status : pub, createdAt: r.created_at, acknowledgedAt: r.fleet ? r.acknowledged_at : null, resolvedAt: r.resolved_at,
      plate: r.plate_normalized ? (org.settings.showMaskedPlates ? maskPlate(r.plate_normalized) : null) : null,
    };
  });
}

export async function orgMetrics(db: Db, session: Session, orgId: string) {
  await orgAccess(db, session, orgId, 'incidents:view');
  const r = await db.one(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'resolved')::int AS resolved,
            count(*) FILTER (WHERE status IN ('acknowledged','coming','resolved'))::int AS responded,
            COALESCE(round(percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (resolved_at - created_at)) / 60) FILTER (WHERE resolved_at IS NOT NULL))::int, NULL) AS median_resolve_min
     FROM incidents WHERE organization_id = $1 AND created_at > now() - interval '30 days'`, [orgId]);
  const deliveries = await db.query(
    `SELECT d.status, count(*)::int n FROM notification_deliveries d JOIN incidents i ON i.id = d.incident_id JOIN vehicles v ON v.id = i.target_vehicle_id WHERE v.organization_id = $1 GROUP BY d.status`, [orgId]);
  return { windowDays: 30, total: r!.total, resolved: r!.resolved, responded: r!.responded, resolutionRate: r!.total ? r!.resolved / r!.total : null, medianResolveMinutes: r!.median_resolve_min, fleetDeliveries: Object.fromEntries(deliveries.map((d: any) => [d.status, d.n])) };
}

export async function orgAudit(db: Db, session: Session, orgId: string) {
  await orgAccess(db, session, orgId, 'audit:view');
  return (await db.query(`SELECT a.action, a.created_at, u.display_name AS actor FROM audit_events a LEFT JOIN users u ON u.id = a.actor_user_id WHERE a.organization_id = $1 ORDER BY a.id DESC LIMIT 100`, [orgId])).map((r: any) => ({ action: r.action, at: r.created_at, actor: r.actor }));
}
