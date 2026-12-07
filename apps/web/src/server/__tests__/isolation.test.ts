import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, type App } from './helpers';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });

describe('data isolation', () => {
  it('users cannot read or change each other\'s vehicles, incidents or preferences', async () => {
    const sara = await app.signInSeed('sara@plateping.test');
    const eve = await app.register('eve@plateping.test');
    const sv = (await app.call('GET', '/vehicles', undefined, sara)).json.data[0];
    expect((await app.call('DELETE', `/vehicles/${sv.id}`, undefined, eve)).status).toBe(404);
    expect((await app.call('POST', `/vehicles/${sv.id}/verification`, { method: 'manual' }, eve)).status).toBe(404);
    expect((await app.call('PUT', '/me/preferences', { vehicleId: sv.id, channels: { push: false, email: false, sms: false }, emergencyEscalation: false, language: 'en' }, eve)).status).toBe(404);
    await app.report('DEMO100'); await app.work();
    const inc = (await app.call('GET', '/inbox', undefined, sara)).json.data[0];
    for (const [m, p, b] of [['GET', `/inbox/${inc.id}`], ['POST', `/inbox/${inc.id}/respond`, { action: 'resolve' }], ['POST', `/inbox/${inc.id}/messages`, { body: 'hi' }]] as any) {
      expect((await app.call(m, p, b, eve)).status).toBe(404); // indistinguishable from a nonexistent incident
    }
    expect((await app.call('GET', `/reports/${inc.id}`, undefined, eve)).status).toBe(404); // UUID refs only work for the reporting account
  });

  it('organizations are tenant-isolated; non-members get 404, low roles get 403', async () => {
    const palm = await app.signInSeed('owner@palmcourt.test');
    const harbor = await app.signInSeed('owner@harbormall.test');
    const palmOrg = (await app.call('GET', '/orgs', undefined, palm)).json.data[0];
    const harborOrg = (await app.call('GET', '/orgs', undefined, harbor)).json.data[0];
    expect(palmOrg.id).not.toBe(harborOrg.id);
    expect((await app.call('POST', `/orgs/${palmOrg.id}/vehicles`, { jurisdiction: 'ZZ', plate: 'DEMO700' }, palm)).status).toBe(201);
    const premises = await app.call('POST', '/reports', { jurisdiction: 'ZZ', plate: 'DEMO701', category: 'blocking', premises: palmOrg.slug }, { device: 'org-device-aaaaaaaaaaaaa', ip: '198.51.100.77' });
    expect(premises.status).toBe(202);
    for (const p of ['vehicles', 'incidents', 'metrics', 'members', 'audit', 'subscription']) {
      expect((await app.call('GET', `/orgs/${palmOrg.id}/${p}`, undefined, harbor)).status, p).toBe(404);
    }
    expect((await app.call('DELETE', `/orgs/${palmOrg.id}/vehicles/${(await app.call('GET', `/orgs/${palmOrg.id}/vehicles`, undefined, palm)).json.data[0].id}`, undefined, harbor)).status).toBe(404);
    expect((await app.call('PUT', `/orgs/${palmOrg.id}/policy`, { allowedCategories: ['blocking'], dailyCapPerPlate: 1, showMaskedPlates: false }, harbor)).status).toBe(404);
    const mine = (await app.call('GET', `/orgs/${palmOrg.id}/incidents`, undefined, palm)).json.data;
    expect(mine).toHaveLength(1);
    expect(mine[0].plate).toMatch(/•/); // masked
    expect((await app.call('GET', `/orgs/${harborOrg.id}/incidents`, undefined, harbor)).json.data).toHaveLength(0);

    // role limits inside one org
    const viewer = await app.register('viewer@plateping.test');
    await app.call('POST', `/orgs/${palmOrg.id}/members`, { email: 'viewer@plateping.test', role: 'viewer' }, palm);
    expect((await app.call('GET', `/orgs/${palmOrg.id}/incidents`, undefined, viewer)).status).toBe(200);
    expect((await app.call('POST', `/orgs/${palmOrg.id}/vehicles`, { jurisdiction: 'ZZ', plate: 'DEMO702' }, viewer)).status).toBe(403);
    expect((await app.call('GET', `/orgs/${palmOrg.id}/members`, undefined, viewer)).status).toBe(403);
  });

  it('premises incidents never reveal whether the reported vehicle is registered', async () => {
    const palm = await app.signInSeed('owner@palmcourt.test');
    const org = (await app.call('GET', '/orgs', undefined, palm)).json.data[0];
    await app.call('POST', '/reports', { jurisdiction: 'ZZ', plate: 'DEMO100', category: 'blocking', premises: org.slug }, { device: 'org-device-bbbbbbbbbbbbb', ip: '198.51.100.78' });
    await app.work();
    const rows = (await app.call('GET', `/orgs/${org.id}/incidents`, undefined, palm)).json.data.filter((r: any) => r.source === 'premises');
    for (const r of rows) expect(['pending', 'expired', 'acknowledged', 'coming', 'resolved']).toContain(r.status);
    expect(JSON.stringify(rows)).not.toMatch(/sara|queued|suppressed|delivered/i);
  });

  it('admin roles hold least privilege', async () => {
    const support = await app.signInSeed('support@plateping.test', true);
    const analyst = await app.signInSeed('analyst@plateping.test', true);
    const safety = await app.signInSeed('safety@plateping.test', true);
    const admin = await app.signInSeed('admin@plateping.test', true);
    const sara = await app.db.one(`SELECT id FROM users WHERE email = 'sara@plateping.test'`);
    const detail = await app.call('GET', `/admin/users/${sara.id}`, undefined, support);
    expect(detail.json.data.fullAccess).toBe(false);
    expect(detail.json.data.email).not.toMatch(/sara@/);
    const supportRow = await app.db.one(`SELECT id FROM users WHERE email = 'support@plateping.test'`);
    expect((await app.call('POST', '/admin/support-grants', { granteeId: supportRow.id, subjectId: sara.id, reason: 'Ticket 1234: recipient cannot receive alerts' }, support)).status).toBe(403);
    expect((await app.call('POST', '/admin/support-grants', { granteeId: supportRow.id, subjectId: sara.id, reason: 'Ticket 1234: recipient cannot receive alerts' }, admin)).status).toBe(201);
    expect((await app.call('GET', `/admin/users/${sara.id}`, undefined, support)).json.data.email).toBe('sara@plateping.test'); // time-boxed grant
    expect((await app.call('GET', '/admin/analytics', undefined, analyst)).status).toBe(200);
    expect((await app.call('GET', '/admin/audit', undefined, analyst)).status).toBe(403);
    expect((await app.call('POST', `/admin/users/${sara.id}/status`, { status: 'suspended' }, analyst)).status).toBe(403);
    expect((await app.call('GET', '/admin/abuse', undefined, safety)).status).toBe(200);
    expect((await app.call('POST', `/admin/users/${sara.id}/role`, { role: 'super_admin' }, safety)).status).toBe(403);
    // regular users and un-MFA'd sessions are shut out
    const eve = await app.register('eve2@plateping.test');
    expect((await app.call('GET', '/admin/health', undefined, eve)).status).toBe(403);
    const reviewerNoMfa = await app.call('POST', '/auth/sign-in', { identifier: 'analyst@plateping.test', password: 'PlatePing!Demo2026' });
    expect(reviewerNoMfa.status).toBe(401);
  });

  it('API rejects cross-site cookie requests (CSRF) but accepts same-origin', async () => {
    const eve = await app.register('csrf@plateping.test');
    const cookieClient = { cookie: eve.cookie, ip: eve.ip };
    const evil = await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO801' }, { ...cookieClient, origin: 'https://evil.example' });
    expect(evil.status).toBe(403); expect(evil.json.error.code).toBe('csrf_origin');
    expect((await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO801' }, cookieClient)).status).toBe(201);
  });
});
