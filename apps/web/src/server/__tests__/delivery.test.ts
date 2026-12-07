import { beforeAll, describe, expect, it } from 'vitest';
import { signWebhook } from '@plateping/notifications';
import { makeApp, type App } from './helpers';
import { webhookSecret } from '../env';
import { processDueDeliveries } from '../delivery';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });

const hook = (body: object, sig?: string, t?: number) => {
  const raw = JSON.stringify(body);
  return app.call('POST', '/webhooks/sim', undefined, { raw, headers: { 'content-type': 'application/json', 'x-plateping-signature': sig ?? signWebhook(webhookSecret('sim'), raw, t) } });
};

describe('notification delivery', () => {
  it('retries transient failures with backoff, then dead-letters; permanent failures are not retried', async () => {
    const mk = async (email: string) => (await app.db.one(`INSERT INTO users (email, email_verified_at, display_name) VALUES ($1, now(), 'Injected') RETURNING id`, [email]))!.id;
    await mk('flaky+fail@plateping.test');
    const u = { cookie: '', ip: '' };
    await app.db.query(`INSERT INTO vehicles (owner_user_id, jurisdiction_code, plate_normalized, plate_display, verification_status, verified_at, verification_expires_at) SELECT id,'ZZ','DEMO810','DEMO 810','vehicle_verified', now(), now() + interval '1 year' FROM users WHERE email='flaky+fail@plateping.test'`);
    await app.report('DEMO810');
    const first = await app.work();
    expect(first.failed).toBeGreaterThanOrEqual(1);
    const d = await app.db.one(`SELECT id, status, attempts, next_attempt_at, last_error FROM notification_deliveries WHERE channel = 'email' AND destination LIKE 'flaky+fail%'`);
    expect(d.status).toBe('failed'); expect(d.attempts).toBe(1); expect(d.last_error).toBe('sim_transient_failure');
    expect(new Date(d.next_attempt_at).getTime()).toBeGreaterThan(Date.now());
    let now = Date.now();
    for (let i = 0; i < 5; i++) { now += 3600_000; await processDueDeliveries(app.db, { now: new Date(now) }); }
    const dead = await app.db.one(`SELECT status, attempts, last_error FROM notification_deliveries WHERE id = $1`, [d.id]);
    expect(dead.status).toBe('dead'); expect(dead.attempts).toBe(5);
    expect((await app.db.query('SELECT 1 FROM delivery_attempts WHERE delivery_id = $1', [d.id])).length).toBe(5);
    // incident remains visible in the in-app inbox even though external delivery failed
    expect((await app.db.query(`SELECT 1 FROM incident_recipients r JOIN users x ON x.id = r.user_id WHERE x.email = 'flaky+fail@plateping.test'`)).length).toBe(1);
    void u;

    await mk('gone+dead@plateping.test');
    await app.db.query(`INSERT INTO vehicles (owner_user_id, jurisdiction_code, plate_normalized, plate_display, verification_status, verified_at, verification_expires_at) SELECT id,'ZZ','DEMO811','DEMO 811','vehicle_verified', now(), now() + interval '1 year' FROM users WHERE email='gone+dead@plateping.test'`);
    await app.report('DEMO811'); const s = await app.work();
    expect(s.dead).toBeGreaterThanOrEqual(1);
    expect((await app.db.one(`SELECT attempts FROM notification_deliveries WHERE destination LIKE 'gone+dead%'`)).attempts).toBe(1);
  });

  it('accepts only correctly signed, fresh, non-replayed provider webhooks', async () => {
    const sara = await app.signInSeed('sara@plateping.test');
    await app.report('DEMO100'); await app.work();
    const msg = await app.db.one(`SELECT d.provider_message_id id, d.incident_id FROM notification_deliveries d JOIN users u ON u.id = d.recipient_user_id WHERE u.email = 'sara@plateping.test' AND d.channel = 'email' AND d.provider_message_id IS NOT NULL ORDER BY d.created_at DESC LIMIT 1`);
    const ev = { eventId: 'evt-1', type: 'delivered', messageId: msg.id };
    expect((await hook(ev, 't=1700000000,v1=deadbeef')).status).toBe(401);
    expect((await hook(ev, undefined, Math.floor(Date.now() / 1000) - 3600)).status).toBe(401); // stale → replay window
    expect((await app.call('POST', '/webhooks/sim', undefined, { raw: JSON.stringify(ev), headers: { 'content-type': 'application/json' } })).status).toBe(401); // unsigned
    const inc = () => app.db.one('SELECT status FROM incidents WHERE id = $1', [msg.incident_id]);
    expect((await inc()).status).not.toBe('delivered');
    expect((await hook(ev)).status).toBe(200);
    expect((await inc()).status).toBe('delivered');
    const dup = await hook(ev); expect(dup.json.data.duplicate).toBe(true); // same event id is idempotent
    const id = (await app.call('GET', '/inbox', undefined, sara)).json.data[0].id;
    await app.call('POST', `/inbox/${id}/respond`, { action: 'acknowledge' }, sara);
    await hook({ eventId: 'evt-2', type: 'delivered', messageId: msg.id });
    expect((await inc()).status).toBe('acknowledged'); // late receipts never move status backwards
  });

  it('defers routine alerts during quiet hours but still shows them in the inbox', async () => {
    const u = await app.register('sleeper@plateping.test');
    await app.db.query(`UPDATE users SET timezone = 'UTC' WHERE email = 'sleeper@plateping.test'`);
    const now = new Date(); const h = (n: number) => String((now.getUTCHours() + n + 24) % 24).padStart(2, '0') + ':00';
    expect((await app.call('PUT', '/me/preferences', { channels: { push: false, email: true, sms: false }, quietStart: h(-1), quietEnd: h(2), emergencyEscalation: false, language: 'en' }, u)).status).toBe(200);
    await app.db.query(`INSERT INTO vehicles (owner_user_id, jurisdiction_code, plate_normalized, plate_display, verification_status, verified_at, verification_expires_at) SELECT id,'ZZ','DEMO820','DEMO 820','vehicle_verified', now(), now() + interval '1 year' FROM users WHERE email='sleeper@plateping.test'`);
    await app.report('DEMO820'); await app.work();
    const d = await app.db.one(`SELECT status, next_attempt_at FROM notification_deliveries WHERE destination = 'sleeper@plateping.test'`);
    expect(d.status).toBe('deferred'); expect(new Date(d.next_attempt_at).getTime()).toBeGreaterThan(Date.now());
    expect((await app.call('GET', '/inbox', undefined, u)).json.data).toHaveLength(1);
  });

  it('does not enable SMS without a verified phone, and never uses simulated providers when simulation is off', async () => {
    const u = await app.register('nophone@plateping.test');
    const r = await app.call('PUT', '/me/preferences', { channels: { push: true, email: true, sms: true }, emergencyEscalation: false, language: 'en' }, u);
    expect(r.status).toBe(400); expect(r.json.error.code).toBe('phone_not_verified');
    const { buildRegistry } = await import('../messaging');
    process.env.SIMULATION_MODE = 'false';
    try {
      const reg = buildRegistry(app.db);
      expect(reg.status().filter((p) => p.simulated).every((p) => !p.usable)).toBe(true);
      expect(await reg.send({ deliveryId: 'x', channel: 'email', to: 'a@b.test', title: 't', body: 'b', deepLink: '', locale: 'en' })).toMatchObject({ ok: false, error: 'no_provider_configured:email' });
    } finally { process.env.SIMULATION_MODE = 'true'; }
  });
});
