import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, type App } from './helpers';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });
const strip = (j: any) => JSON.stringify(j).replace(/"incidentToken":"[^"]+"/, '"T"').replace(/\/i\/[A-Za-z0-9_-]+/, '/i/T');

describe('plate lookup privacy (anti-enumeration)', () => {
  it('returns an identical response for registered, unregistered and ineligible plates', async () => {
    const registered = await app.report('DEMO100');
    const unregistered = await app.report('DEMO999');
    const limited = await app.report('DEMO200'); // contact-verified only
    expect(registered.status).toBe(202);
    expect(strip(registered.json)).toBe(strip(unregistered.json));
    expect(strip(registered.json)).toBe(strip(limited.json));
    expect([...registered.headers.keys()].sort()).toEqual([...unregistered.headers.keys()].sort());
  });

  it('does not perform matching on the request path (timing cannot reveal registration)', async () => {
    const r = await app.report('DEMO100', { device: 'timing-device-aaaaaaaaaaa' });
    expect(r.status).toBe(202);
    const row = await app.db.one(`SELECT processed_at, target_vehicle_id FROM incidents ORDER BY created_at DESC LIMIT 1`);
    expect(row.processed_at).toBeNull();
    expect(row.target_vehicle_id).toBeNull();
  });

  it('keeps reporter status identical until the recipient acts, for matched and unmatched plates', async () => {
    const a = await app.report('DEMO100'); const b = await app.report('DEMO998');
    await app.work();
    const sa = await app.call('GET', `/reports/${a.json.data.incidentToken}`);
    const sb = await app.call('GET', `/reports/${b.json.data.incidentToken}`);
    const norm = (x: any) => ({ ...x.json.data, id: 'x', createdAt: 'x' });
    expect(norm(sa)).toEqual(norm(sb));
    expect(sa.json.data.status).toBe('pending');
  });

  it('never returns owner identity or contact details to unauthenticated callers', async () => {
    const r = await app.report('DEMO100');
    await app.work();
    const status = await app.call('GET', `/reports/${r.json.data.incidentToken}`);
    const blob = JSON.stringify([r.json, status.json]);
    expect(blob).not.toMatch(/sara|@plateping\.test|\+1202|user_id|owner|vehicle_id/i);
    for (const p of ['/vehicles', '/inbox', '/me', '/admin/users', '/orgs']) expect((await app.call('GET', p)).status).toBe(401);
  });

  it('exposes no endpoint that looks up a plate directly', async () => {
    for (const p of ['/lookup', '/plates/DEMO100', '/vehicles/search?plate=DEMO100']) expect([401, 404, 405]).toContain((await app.call('GET', p)).status);
  });

  it('rejects an unknown/expired token without distinguishing the cause', async () => {
    const r = await app.call('GET', '/reports/not-a-real-token-xxxxxxxxxxxxxx');
    expect(r.status).toBe(404);
  });

  it('sign-up responses do not reveal whether an account exists', async () => {
    const body = { email: 'sara@plateping.test', password: 'correct-horse-battery', displayName: 'Imposter', acceptTerms: true };
    const dupe = await app.call('POST', '/auth/sign-up', body, { ip: '192.0.2.50' });
    const fresh = await app.call('POST', '/auth/sign-up', { ...body, email: 'brand-new@plateping.test' }, { ip: '192.0.2.51' });
    expect(dupe.status).toBe(fresh.status);
    expect(dupe.json).toEqual(fresh.json);
  });

  it('a reporter cannot change verification status or mark deliveries as delivered', async () => {
    const reporter = await app.register('mallory@plateping.test');
    const v = await app.db.one(`SELECT id FROM vehicles WHERE plate_normalized = 'DEMO200'`);
    expect((await app.call('PATCH', `/vehicles/${v.id}`, { verificationStatus: 'vehicle_verified', notifyEnabled: true }, reporter)).status).toBe(404);
    expect((await app.call('POST', `/webhooks/sim`, { eventId: 'e1', type: 'delivered', messageId: 'sim_x' }, { headers: { 'x-plateping-signature': 't=1,v1=bad' } })).status).toBe(401);
    const row = await app.db.one(`SELECT verification_status FROM vehicles WHERE id = $1`, [v.id]);
    expect(row.verification_status).toBe('contact_verified');
  });
});
