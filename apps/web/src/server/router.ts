import { z, ZodError } from 'zod';
import { JURISDICTIONS, enabledCategories, getCategory, PLANS } from '@plateping/config';
import {
  abuseReportSchema, addVehicleSchema, adminRoleSchema, appealSchema, messageSchema, orgCreateSchema, orgMemberSchema, orgPolicySchema, orgVehicleSchema,
  preferencesSchema, pushEndpointSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, profileSchema, supportSchema, reportSchema, resendContactSchema, respondSchema, reviewDecisionSchema, signInSchema, signUpSchema, startVerificationSchema, verifyContactSchema, email,
} from '@plateping/shared';
import { getDb, type Db } from './db';
import * as auth from './auth';
import * as veh from './vehicles';
import * as inc from './incidents';
import * as dlv from './delivery';
import * as prefs from './prefs';
import * as priv from './privacy';
import * as orgs from './orgs';
import * as adm from './admin';
import * as an from './analytics';
import * as sup from './support';
import { HttpError, badRequest, forbidden, unauthorized } from './errors';
import { baseUrl, cronSecret, isSimulation, outboxKeyOk } from './env';
import { signWebhook } from '@plateping/notifications';
import { webhookSecret } from './env';
import { runRetention } from './privacy';

export interface Ctx { db: Db; req: Request; params: Record<string, string>; url: URL; body: any; raw: string; setCookies: string[]; headers: Record<string, string> }
type Handler = (c: Ctx) => Promise<unknown> | unknown;
interface Route { method: string; path: string; handler: Handler; status?: number; auth?: 'none' | 'user' | 'admin' | 'org'; raw?: boolean }

const ok = <T>(data: T) => ({ data });
const S = (c: Ctx) => auth.requireUser(c.db, c.req);
const parse = <T extends z.ZodTypeAny>(schema: T, v: unknown): z.infer<T> => schema.parse(v);
const region = (c: Ctx) => (c.body?.region as string | undefined) ?? c.url.searchParams.get('region') ?? undefined;

/** Scheduler for off-request work (matching + first delivery attempt). The worker process is the reliable path. */
let defer: (fn: () => Promise<unknown>) => void = (fn) => { setImmediate(() => { fn().catch((e) => console.error('[deferred]', e)); }); };
export const setDefer = (d: typeof defer) => { defer = d; };

export const ROUTES: Route[] = [
  // ---- public meta & reporting
  { method: 'GET', path: '/meta', auth: 'none', handler: async (c) => {
    const cats = await c.db.query('SELECT code, severity FROM incident_categories WHERE enabled ORDER BY sort_order');
    const enabled = await c.db.query('SELECT code FROM jurisdictions WHERE enabled');
    const en = new Set(enabled.map((r: any) => r.code));
    return ok({
      simulationMode: isSimulation(),
      jurisdictions: JURISDICTIONS.filter((j) => en.has(j.code) && (!j.simulationOnly || isSimulation())).map((j) => ({ code: j.code, country: j.countryCode, name: j.name, nameAr: j.nameAr, regions: j.regions ?? [], example: j.plateFormats[0].example, limitedVerification: j.limitedVerification.enabled, verificationMethods: j.verificationMethods, defaultLocale: j.defaultLocale })),
      categories: cats.map((r: any) => ({ code: r.code, severity: r.severity, nameKey: getCategory(r.code)?.nameKey })),
      plans: PLANS,
    });
  } },
  { method: 'POST', path: '/reports', auth: 'none', status: 202, handler: async (c) => {
    const input = parse(reportSchema, c.body);
    const session = await auth.getSession(c.db, c.req);
    const dev = inc.deviceIdOf(c.req);
    if (dev.isNew) c.setCookies.push(auth.cookieHeader(inc.DEVICE_COOKIE, dev.id, 365 * 86400));
    const r = await inc.createReport(c.db, input, { deviceId: dev.id, session, idempotencyKey: c.req.headers.get('idempotency-key'), ip: auth.ipOf(c.req) });
    if (r.id) { const id = r.id; defer(async () => { await inc.processIncident(c.db, id); await dlv.processDueDeliveries(c.db, { limit: 10 }); }); }
    return ok(r.response);
  } },
  { method: 'GET', path: '/reports/:ref', auth: 'none', handler: async (c) => ok(await inc.getReporterIncident(c.db, c.req, c.params.ref)) },
  { method: 'POST', path: '/reports/:ref/resolve', auth: 'none', handler: async (c) => { await inc.reporterResolve(c.db, c.req, c.params.ref); return ok({ status: 'resolved' }); } },
  { method: 'POST', path: '/reports/:ref/messages', auth: 'none', status: 201, handler: async (c) => { await inc.reporterFollowUp(c.db, c.req, c.params.ref, parse(messageSchema, c.body).body); return ok({ sent: true }); } },
  { method: 'POST', path: '/reports/:ref/abuse', auth: 'none', status: 201, handler: async (c) => { await inc.reporterAbuse(c.db, c.req, c.params.ref, parse(abuseReportSchema, c.body)); return ok({ received: true }); } },

  // ---- authentication
  { method: 'POST', path: '/auth/sign-up', auth: 'none', status: 202, handler: async (c) => ok(await auth.signUp(c.db, c.req, parse(signUpSchema, c.body), region(c))) },
  { method: 'POST', path: '/auth/verify-contact', auth: 'none', handler: async (c) => {
    const b = parse(z.object({ identifier: z.string().min(3).max(254), code: z.string().regex(/^\d{6}$/), client: z.enum(['web', 'mobile']).optional() }), c.body);
    const r = await auth.verifyContactPublic(c.db, c.req, b.identifier, b.code, region(c));
    c.setCookies.push(auth.cookieHeader(auth.SESSION_COOKIE, r.token, r.maxAge));
    return ok({ user: r.user, ...(b.client === 'mobile' ? { token: r.token } : {}) });
  } },
  { method: 'POST', path: '/auth/sign-in', auth: 'none', handler: async (c) => {
    const r = await auth.signIn(c.db, c.req, parse(signInSchema, c.body), region(c));
    c.setCookies.push(auth.cookieHeader(auth.SESSION_COOKIE, r.token, r.maxAge));
    return ok({ user: r.user, ...(c.body?.client === 'mobile' ? { token: r.token } : {}) });
  } },
  { method: 'POST', path: '/auth/sign-out', auth: 'user', handler: async (c) => { await auth.signOut(c.db, await S(c)); c.setCookies.push(auth.cookieHeader(auth.SESSION_COOKIE, '', 0)); return ok({ signedOut: true }); } },
  { method: 'POST', path: '/auth/forgot-password', auth: 'none', status: 202, handler: async (c) => ok(await auth.requestPasswordReset(c.db, c.req, parse(forgotPasswordSchema, c.body).identifier, region(c))) },
  { method: 'POST', path: '/auth/reset-password', auth: 'none', handler: async (c) => { const b = parse(resetPasswordSchema, c.body); await auth.resetPassword(c.db, c.req, b.identifier, b.code, b.newPassword, region(c)); return ok({ reset: true }); } },
  { method: 'POST', path: '/support', auth: 'none', status: 201, handler: async (c) => { const dev = inc.deviceIdOf(c.req); if (dev.isNew) c.setCookies.push(auth.cookieHeader(inc.DEVICE_COOKIE, dev.id, 365 * 86400)); return ok(await sup.createSupportRequest(c.db, parse(supportSchema, c.body), { ip: auth.ipOf(c.req), deviceId: dev.id, session: await auth.getSession(c.db, c.req) })); } },
  { method: 'POST', path: '/appeals', auth: 'none', status: 201, handler: async (c) => {
    const b = parse(appealSchema.and(z.object({ identifier: z.string().min(3), password: z.string().min(1) })), c.body);
    const u = await auth.checkCredentials(c.db, c.req, b.identifier, b.password, region(c));
    return ok(await prefs.submitAppeal(c.db, null, u.id, b));
  } },

  // ---- account
  { method: 'GET', path: '/me', auth: 'user', handler: async (c) => ok((await S(c)).user) },
  { method: 'PATCH', path: '/me', auth: 'user', handler: async (c) => { await auth.updateProfile(c.db, await S(c), parse(profileSchema, c.body)); return ok({ saved: true }); } },
  { method: 'POST', path: '/me/password', auth: 'user', handler: async (c) => { const b = parse(changePasswordSchema, c.body); await auth.changePassword(c.db, c.req, await S(c), b.currentPassword, b.newPassword); return ok({ changed: true }); } },
  { method: 'GET', path: '/me/sessions', auth: 'user', handler: async (c) => ok(await auth.listSessions(c.db, await S(c))) },
  { method: 'POST', path: '/me/sessions/revoke-others', auth: 'user', handler: async (c) => { await auth.revokeOtherSessions(c.db, await S(c)); return ok({ done: true }); } },
  { method: 'DELETE', path: '/me/sessions/:id', auth: 'user', handler: async (c) => { await auth.revokeSession(c.db, await S(c), c.params.id); return ok({ done: true }); } },
  { method: 'POST', path: '/me/contact/resend', auth: 'user', handler: async (c) => { await auth.resendOtp(c.db, await S(c), parse(resendContactSchema, c.body).channel); return ok({ sent: true }); } },
  { method: 'POST', path: '/me/contact/verify', auth: 'user', handler: async (c) => { const b = parse(verifyContactSchema, c.body); await auth.verifyContactAuthed(c.db, await S(c), b.channel, b.code); return ok({ verified: true }); } },
  { method: 'POST', path: '/me/phone', auth: 'user', handler: async (c) => { await auth.addPhone(c.db, await S(c), parse(z.object({ phone: z.string().min(6).max(24) }), c.body).phone, region(c)); return ok({ sent: true }); } },
  { method: 'POST', path: '/me/mfa/enroll', auth: 'user', handler: async (c) => ok(await auth.beginMfaEnrollment(c.db, await S(c))) },
  { method: 'POST', path: '/me/mfa/confirm', auth: 'user', handler: async (c) => { await auth.confirmMfaEnrollment(c.db, await S(c), parse(z.object({ code: z.string().regex(/^\d{6}$/) }), c.body).code); return ok({ enabled: true }); } },
  { method: 'GET', path: '/me/export', auth: 'user', handler: async (c) => { c.headers['Content-Disposition'] = 'attachment; filename="plateping-data-export.json"'; return ok(await priv.exportUserData(c.db, await S(c))); } },
  { method: 'POST', path: '/me/delete', auth: 'user', handler: async (c) => { await priv.deleteAccount(c.db, await S(c), parse(z.object({ password: z.string().min(1) }), c.body).password); c.setCookies.push(auth.cookieHeader(auth.SESSION_COOKIE, '', 0)); return ok({ deleted: true }); } },
  { method: 'GET', path: '/me/preferences', auth: 'user', handler: async (c) => ok(await prefs.getPreferences(c.db, await S(c), c.url.searchParams.get('vehicleId'))) },
  { method: 'PUT', path: '/me/preferences', auth: 'user', handler: async (c) => { await prefs.savePreferences(c.db, await S(c), parse(preferencesSchema, c.body), c.req); return ok({ saved: true }); } },
  { method: 'POST', path: '/me/push', auth: 'user', status: 201, handler: async (c) => { await prefs.registerPush(c.db, await S(c), parse(pushEndpointSchema, c.body)); return ok({ registered: true }); } },
  { method: 'DELETE', path: '/me/push', auth: 'user', handler: async (c) => { await prefs.revokePush(c.db, await S(c), parse(z.object({ token: z.string() }), c.body).token); return ok({ revoked: true }); } },
  { method: 'GET', path: '/me/invites', auth: 'user', handler: async (c) => ok(await veh.myInvites(c.db, await S(c))) },
  { method: 'POST', path: '/me/invites/:id', auth: 'user', handler: async (c) => { await veh.respondToInvite(c.db, await S(c), c.params.id, parse(z.object({ accept: z.boolean() }), c.body).accept); return ok({ done: true }); } },
  { method: 'GET', path: '/me/reports', auth: 'user', handler: async (c) => ok(await inc.reporterHistory(c.db, await S(c))) },

  // ---- vehicles & verification
  { method: 'GET', path: '/vehicles', auth: 'user', handler: async (c) => ok(await veh.listVehicles(c.db, await S(c))) },
  { method: 'POST', path: '/vehicles', auth: 'user', status: 201, handler: async (c) => ok(await veh.addVehicle(c.db, await S(c), parse(addVehicleSchema, c.body))) },
  { method: 'PATCH', path: '/vehicles/:id', auth: 'user', handler: async (c) => { await veh.setNotifyEnabled(c.db, await S(c), c.params.id, parse(z.object({ notifyEnabled: z.boolean() }), c.body).notifyEnabled); return ok({ saved: true }); } },
  { method: 'DELETE', path: '/vehicles/:id', auth: 'user', handler: async (c) => { await veh.removeVehicle(c.db, await S(c), c.params.id); return ok({ removed: true }); } },
  { method: 'POST', path: '/vehicles/:id/verification', auth: 'user', status: 201, handler: async (c) => ok(await veh.startVerification(c.db, await S(c), c.params.id, parse(startVerificationSchema, c.body).method)) },
  { method: 'GET', path: '/vehicles/:id/verification', auth: 'user', handler: async (c) => ok(await veh.myClaimState(c.db, await S(c), c.params.id)) },
  { method: 'POST', path: '/vehicles/:id/evidence', auth: 'user', status: 201, raw: true, handler: async (c) => {
    const s = await S(c);
    const ct = c.req.headers.get('content-type') ?? '';
    if (ct.startsWith('multipart/form-data')) {
      const f = await c.req.formData();
      const file = f.get('file');
      const kind = z.enum(['registration_document', 'authorization_letter', 'other']).parse(f.get('kind') ?? 'registration_document');
      const statement = (f.get('statement') as string | null) ?? undefined;
      const upload = file && typeof file !== 'string' ? { bytes: Buffer.from(await (file as File).arrayBuffer()), mime: (file as File).type } : undefined;
      return ok(await veh.submitEvidence(c.db, s, c.params.id, { kind, file: upload, statement }));
    }
    const b = parse(z.object({ kind: z.enum(['registration_document', 'authorization_letter', 'other']).default('other'), statement: z.string().max(2000) }), JSON.parse(c.raw || '{}'));
    return ok(await veh.submitEvidence(c.db, s, c.params.id, { kind: b.kind, statement: b.statement }));
  } },
  { method: 'GET', path: '/vehicles/:id/drivers', auth: 'user', handler: async (c) => ok(await veh.listDrivers(c.db, await S(c), c.params.id)) },
  { method: 'POST', path: '/vehicles/:id/drivers', auth: 'user', status: 202, handler: async (c) => { await veh.inviteDriver(c.db, await S(c), c.params.id, parse(z.object({ email }), c.body).email); return ok({ invited: true }); } },
  { method: 'DELETE', path: '/vehicles/:id/drivers/:driverId', auth: 'user', handler: async (c) => { await veh.revokeDriver(c.db, await S(c), c.params.id, c.params.driverId); return ok({ revoked: true }); } },

  // ---- recipient inbox
  { method: 'GET', path: '/inbox', auth: 'user', handler: async (c) => ok(await inc.inbox(c.db, await S(c))) },
  { method: 'GET', path: '/inbox/:id', auth: 'user', handler: async (c) => ok(await inc.recipientView(c.db, await S(c), c.params.id)) },
  { method: 'POST', path: '/inbox/:id/respond', auth: 'user', handler: async (c) => { await inc.recipientRespond(c.db, await S(c), c.params.id, parse(respondSchema, c.body)); return ok({ done: true }); } },
  { method: 'POST', path: '/inbox/:id/messages', auth: 'user', status: 201, handler: async (c) => { await inc.recipientMessage(c.db, await S(c), c.params.id, parse(messageSchema, c.body).body); return ok({ sent: true }); } },
  { method: 'POST', path: '/inbox/:id/abuse', auth: 'user', status: 201, handler: async (c) => { await inc.recipientAbuse(c.db, await S(c), c.params.id, parse(abuseReportSchema, c.body)); return ok({ received: true }); } },

  // ---- admin
  { method: 'GET', path: '/admin/verification/queue', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'verification:review'); return ok(await veh.reviewQueue(c.db, { status: c.url.searchParams.get('status') ?? undefined })); } },
  { method: 'GET', path: '/admin/verification/claims/:id', auth: 'admin', handler: async (c) => ok(await veh.getClaim(c.db, await auth.requireAdmin(c.db, c.req, 'verification:review'), c.params.id)) },
  { method: 'POST', path: '/admin/verification/claims/:id/decision', auth: 'admin', handler: async (c) => { const b = parse(reviewDecisionSchema, c.body); await veh.decideClaim(c.db, await auth.requireAdmin(c.db, c.req, 'verification:review'), c.params.id, b.action, b.note, b.replaceExisting); return ok({ done: true }); } },
  { method: 'GET', path: '/admin/verification/evidence/:id', auth: 'admin', raw: true, handler: async (c) => {
    const e = await veh.readEvidence(c.db, await auth.requireAdmin(c.db, c.req, 'verification:evidence'), c.params.id);
    return new Response(new Uint8Array(e.bytes), { headers: { 'Content-Type': e.mime, 'Cache-Control': 'no-store', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
  } },
  { method: 'GET', path: '/admin/users', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'user:view_basic'); return ok(await adm.listUsers(c.db, await S(c), c.url.searchParams.get('q') ?? undefined)); } },
  { method: 'GET', path: '/admin/users/:id', auth: 'admin', handler: async (c) => ok(await adm.userDetail(c.db, await auth.requireAdmin(c.db, c.req, 'user:view_basic'), c.params.id)) },
  { method: 'POST', path: '/admin/users/:id/status', auth: 'admin', handler: async (c) => { const b = parse(z.object({ status: z.enum(['active', 'suspended']), reason: z.string().max(300).optional() }), c.body); await adm.setUserStatus(c.db, await auth.requireAdmin(c.db, c.req, 'user:suspend'), c.params.id, b.status, b.reason); return ok({ done: true }); } },
  { method: 'POST', path: '/admin/users/:id/role', auth: 'admin', handler: async (c) => { const b = parse(adminRoleSchema.omit({ userId: true }), c.body); await adm.setAdminRole(c.db, await auth.requireAdmin(c.db, c.req, 'role:manage'), c.params.id, b.role); return ok({ done: true }); } },
  { method: 'POST', path: '/admin/support-grants', auth: 'admin', status: 201, handler: async (c) => { const b = parse(z.object({ granteeId: z.string().uuid(), subjectId: z.string().uuid(), reason: z.string(), minutes: z.number().int().min(5).max(240).default(60) }), c.body); await adm.grantSupportAccess(c.db, await auth.requireAdmin(c.db, c.req, 'support_grant:create'), b.granteeId, b.subjectId, b.reason, b.minutes); return ok({ granted: true }); } },
  { method: 'GET', path: '/admin/abuse', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'abuse:handle'); return ok(await adm.listAbuse(c.db, c.url.searchParams.get('status') ?? 'open')); } },
  { method: 'POST', path: '/admin/abuse/:id', auth: 'admin', handler: async (c) => { const b = parse(z.object({ action: z.enum(['actioned', 'dismissed']), note: z.string().max(500).optional(), suspendReporter: z.boolean().optional() }), c.body); await adm.handleAbuse(c.db, await auth.requireAdmin(c.db, c.req, 'abuse:handle'), c.params.id, b.action, b.note, b.suspendReporter); return ok({ done: true }); } },
  { method: 'GET', path: '/admin/appeals', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'appeal:decide'); return ok(await adm.listAppeals(c.db, c.url.searchParams.get('status') ?? 'open')); } },
  { method: 'POST', path: '/admin/appeals/:id', auth: 'admin', handler: async (c) => { const b = parse(z.object({ outcome: z.enum(['upheld', 'overturned']), note: z.string().max(500).optional() }), c.body); await adm.decideAppeal(c.db, await auth.requireAdmin(c.db, c.req, 'appeal:decide'), c.params.id, b.outcome, b.note); return ok({ done: true }); } },
  { method: 'GET', path: '/admin/support', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'support:handle'); return ok(await sup.listSupport(c.db, c.url.searchParams.get('status') ?? 'open')); } },
  { method: 'POST', path: '/admin/support/:id', auth: 'admin', handler: async (c) => { const b = parse(z.object({ status: z.enum(['answered', 'closed']), note: z.string().max(500).optional() }), c.body); await sup.updateSupport(c.db, await auth.requireAdmin(c.db, c.req, 'support:handle'), c.params.id, b.status, b.note); return ok({ done: true }); } },
  { method: 'GET', path: '/admin/incidents', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'incident:view'); return ok(await adm.listIncidentsAdmin(c.db)); } },
  { method: 'GET', path: '/admin/deliveries', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'delivery:view'); return ok(await adm.deliveryMonitor(c.db)); } },
  { method: 'GET', path: '/admin/jurisdictions', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'jurisdiction:manage'); return ok(await adm.jurisdictionAdmin(c.db)); } },
  { method: 'POST', path: '/admin/jurisdictions/:code', auth: 'admin', handler: async (c) => { await adm.setJurisdictionEnabled(c.db, await auth.requireAdmin(c.db, c.req, 'jurisdiction:manage'), c.params.code, parse(z.object({ enabled: z.boolean() }), c.body).enabled); return ok({ done: true }); } },
  { method: 'GET', path: '/admin/providers', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'provider:view'); return ok(adm.providerStatus(c.db)); } },
  { method: 'GET', path: '/admin/audit', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'audit:view'); return ok(await adm.auditLog(c.db, { action: c.url.searchParams.get('action') ?? undefined })); } },
  { method: 'GET', path: '/admin/privacy-requests', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'privacy:handle'); return ok(await adm.privacyRequests(c.db)); } },
  { method: 'GET', path: '/admin/analytics', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'analytics:view'); return ok(await an.productMetrics(c.db, Number(c.url.searchParams.get('days') ?? 30))); } },
  { method: 'GET', path: '/admin/health', auth: 'admin', handler: async (c) => { await auth.requireAdmin(c.db, c.req, 'system:health'); return ok(await adm.health(c.db)); } },

  // ---- business
  { method: 'GET', path: '/orgs', auth: 'user', handler: async (c) => ok(await orgs.myOrgs(c.db, await S(c))) },
  { method: 'POST', path: '/orgs', auth: 'user', status: 201, handler: async (c) => ok(await orgs.createOrg(c.db, await S(c), parse(orgCreateSchema, c.body))) },
  { method: 'GET', path: '/orgs/:id/subscription', auth: 'org', handler: async (c) => ok(await orgs.subscription(c.db, await S(c), c.params.id)) },
  { method: 'POST', path: '/orgs/:id/plan', auth: 'org', handler: async (c) => { await orgs.changePlan(c.db, await S(c), c.params.id, parse(z.object({ planCode: z.string() }), c.body).planCode); return ok({ done: true }); } },
  { method: 'GET', path: '/orgs/:id/members', auth: 'org', handler: async (c) => ok(await orgs.listMembers(c.db, await S(c), c.params.id)) },
  { method: 'POST', path: '/orgs/:id/members', auth: 'org', status: 202, handler: async (c) => { const b = parse(orgMemberSchema, c.body); await orgs.addMember(c.db, await S(c), c.params.id, b.email, b.role); return ok({ invited: true }); } },
  { method: 'DELETE', path: '/orgs/:id/members/:memberId', auth: 'org', handler: async (c) => { await orgs.removeMember(c.db, await S(c), c.params.id, c.params.memberId); return ok({ removed: true }); } },
  { method: 'PUT', path: '/orgs/:id/policy', auth: 'org', handler: async (c) => { await orgs.updatePolicy(c.db, await S(c), c.params.id, parse(orgPolicySchema, c.body)); return ok({ saved: true }); } },
  { method: 'GET', path: '/orgs/:id/vehicles', auth: 'org', handler: async (c) => ok(await orgs.listFleet(c.db, await S(c), c.params.id)) },
  { method: 'POST', path: '/orgs/:id/vehicles', auth: 'org', status: 201, handler: async (c) => ok(await orgs.addFleetVehicle(c.db, await S(c), c.params.id, parse(orgVehicleSchema, c.body))) },
  { method: 'DELETE', path: '/orgs/:id/vehicles/:vehicleId', auth: 'org', handler: async (c) => { await orgs.removeFleetVehicle(c.db, await S(c), c.params.id, c.params.vehicleId); return ok({ removed: true }); } },
  { method: 'GET', path: '/orgs/:id/incidents', auth: 'org', handler: async (c) => ok(await orgs.orgIncidents(c.db, await S(c), c.params.id)) },
  { method: 'GET', path: '/orgs/:id/metrics', auth: 'org', handler: async (c) => ok(await orgs.orgMetrics(c.db, await S(c), c.params.id)) },
  { method: 'GET', path: '/orgs/:id/audit', auth: 'org', handler: async (c) => ok(await orgs.orgAudit(c.db, await S(c), c.params.id)) },

  // ---- provider webhooks & internal jobs
  { method: 'POST', path: '/webhooks/:provider', auth: 'none', raw: true, handler: async (c) => ok(await dlv.handleWebhook(c.db, c.params.provider, c.raw, c.req.headers.get('x-plateping-signature'))) },
  { method: 'POST', path: '/internal/cron', auth: 'none', handler: async (c) => {
    const secret = cronSecret();
    if (!secret || c.req.headers.get('authorization') !== `Bearer ${secret}`) throw unauthorized();
    const processed = await inc.processPendingIncidents(c.db);
    const deliveries = await dlv.processDueDeliveries(c.db);
    const retention = c.url.searchParams.get('retention') === '1' ? await runRetention(c.db) : undefined;
    return ok({ processed, deliveries, retention });
  } },

  // ---- simulation-only helpers (404 outside simulation mode)
  { method: 'GET', path: '/dev/outbox', auth: 'none', handler: async (c) => {
    if (!isSimulation()) throw new HttpError(404, 'not_found');
    if (!outboxKeyOk(c.url.searchParams.get('key') ?? c.req.headers.get('x-outbox-key'))) throw new HttpError(404, 'not_found');
    const rows = await c.db.query('SELECT id::int, channel, provider, to_address, subject, body, deep_link, created_at FROM dev_outbox ORDER BY id DESC LIMIT 50');
    const dl = await c.db.query(`SELECT id, channel, status, provider_message_id FROM notification_deliveries WHERE provider_message_id LIKE 'sim_%' ORDER BY created_at DESC LIMIT 50`);
    return ok({ simulated: true, outbox: rows, deliveries: dl });
  } },
  { method: 'POST', path: '/dev/simulate-webhook', auth: 'none', handler: async (c) => {
    if (!isSimulation()) throw new HttpError(404, 'not_found');
    if (!outboxKeyOk(c.req.headers.get('x-outbox-key'))) throw new HttpError(404, 'not_found');
    const b = parse(z.object({ messageId: z.string(), type: z.enum(['delivered', 'failed', 'opened']) }), c.body);
    // Goes through the REAL signed-webhook path, signed with the simulation secret.
    const body = JSON.stringify({ eventId: `evt_${Date.now()}_${Math.random().toString(36).slice(2)}`, type: b.type, messageId: b.messageId });
    return ok(await dlv.handleWebhook(c.db, 'sim', body, signWebhook(webhookSecret('sim'), body)));
  } },
];

function compile(path: string) {
  const keys: string[] = [];
  const re = new RegExp('^' + path.replace(/:([A-Za-z]+)/g, (_m, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  return { re, keys };
}
const COMPILED = ROUTES.map((r) => ({ r, ...compile(r.path) }));

function json(status: number, body: unknown, headers: Record<string, string> = {}, cookies: string[] = []) {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
}

/** CSRF defence for cookie-authenticated browsers: state-changing requests must come from our own origin. */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return !req.headers.get('cookie')?.includes(auth.SESSION_COOKIE + '='); // cookie session without Origin → reject
  const host = req.headers.get('host');
  try { const o = new URL(origin); return o.host === host || o.origin === new URL(baseUrl()).origin; } catch { return false; }
}

export async function handle(req: Request, dbOverride?: Db): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/v1/, '') || '/';
  let match: { r: Route; params: Record<string, string> } | null = null;
  let pathExists = false;
  for (const { r, re, keys } of COMPILED) {
    const m = re.exec(path);
    if (!m) continue;
    pathExists = true;
    if (r.method !== req.method) continue;
    match = { r, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
    break;
  }
  if (!match) return json(pathExists ? 405 : 404, { error: { code: pathExists ? 'method_not_allowed' : 'not_found', message: 'No such endpoint' } });

  try {
    const db = dbOverride ?? (await getDb());
    const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const bearer = req.headers.get('authorization')?.startsWith('Bearer ');
    if (mutating && !bearer && match.r.path !== '/webhooks/:provider' && match.r.path !== '/internal/cron' && !sameOrigin(req)) throw new HttpError(403, 'csrf_origin', 'Cross-site request blocked');
    let raw = '';
    let body: any = undefined;
    const ct = req.headers.get('content-type') ?? '';
    if (mutating && !ct.startsWith('multipart/form-data')) {
      raw = await req.text();
      if (raw.length > 100_000) throw new HttpError(413, 'payload_too_large');
      if (raw && !match.r.raw) {
        if (!ct.includes('application/json')) throw new HttpError(415, 'unsupported_media_type', 'Use application/json');
        try { body = JSON.parse(raw); } catch { throw badRequest('invalid_json'); }
      }
    }
    // Authentication comes before validation: anonymous callers learn nothing about a protected route's body schema.
    if ((match.r.auth ?? 'none') !== 'none') await auth.requireUser(db, req);
    const ctx: Ctx = { db, req, params: match.params, url, body: body ?? (mutating ? {} : undefined), raw, setCookies: [], headers: {} };
    const out = await match.r.handler(ctx);
    if (out instanceof Response) return out;
    return json(match.r.status ?? 200, out, ctx.headers, ctx.setCookies);
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: { code: e.code, message: e.message, details: e.details } }, e.headers);
    if (e instanceof ZodError) return json(422, { error: { code: 'validation_failed', message: 'Some fields are invalid', details: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) } });
    console.error('[api]', req.method, path, e);
    return json(500, { error: { code: 'internal_error', message: 'Something went wrong' } });
  }
}
