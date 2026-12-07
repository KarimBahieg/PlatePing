import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, type App } from './helpers';
import { runRetention } from '../privacy';
import { MemoryStorage, setStorageForTests } from '../storage';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });

describe('account lifecycle & privacy rights', () => {
  it('exports and permanently deletes an account, including evidence files', async () => {
    const store = new MemoryStorage(); setStorageForTests(store);
    const u = await app.register('leaver@plateping.test', 'Leaving Person');
    const v = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO900' }, u)).json.data;
    await app.call('POST', `/vehicles/${v.id}/verification`, { method: 'manual' }, u);
    await app.call('POST', `/vehicles/${v.id}/evidence`, { statement: 'my statement' }, u);
    expect(store.m.size).toBe(1);
    await app.report('DEMO900', { cookie: u.cookie }); await app.work();

    const exp = await app.call('GET', '/me/export', undefined, u);
    expect(exp.status).toBe(200);
    expect(exp.json.data.account.email).toBe('leaver@plateping.test');
    expect(exp.json.data.vehicles).toHaveLength(1);
    expect(JSON.stringify(exp.json)).not.toMatch(/password_hash|token_hash|mfa_secret/);

    expect((await app.call('POST', '/me/delete', { password: 'wrong-password' }, u)).status).toBe(403);
    expect((await app.call('POST', '/me/delete', { password: 'correct-horse-battery' }, u)).status).toBe(200);
    expect((await app.call('GET', '/me', undefined, u)).status).toBe(401);
    expect(await app.db.one(`SELECT 1 x FROM users WHERE email = 'leaver@plateping.test'`)).toBeNull();
    expect(await app.db.one(`SELECT 1 x FROM vehicles WHERE plate_normalized = 'DEMO900'`)).toBeNull();
    expect(store.m.size).toBe(0);
    const inc = await app.db.one(`SELECT reporter_user_id FROM incidents WHERE plate_normalized = 'DEMO900'`);
    expect(inc.reporter_user_id).toBeNull(); // incident survives anonymously for aggregate stats
    const del = await app.db.one(`SELECT user_id, user_ref_hash, status FROM deletion_requests ORDER BY requested_at DESC LIMIT 1`);
    expect(del.user_id).toBeNull(); expect(del.status).toBe('completed');
    expect(await app.db.one(`SELECT 1 x FROM audit_events WHERE action = 'privacy.account_deleted'`)).toBeTruthy();
    // the person can sign up again with the same email afterwards
    expect((await app.call('POST', '/auth/sign-up', { email: 'leaver@plateping.test', password: 'correct-horse-battery', displayName: 'Back', acceptTerms: true }, { ip: '192.0.2.99' })).status).toBe(202);
  });

  it('retention minimizes closed incidents and purges expired evidence and old rate-limit rows', async () => {
    const store = new MemoryStorage(); setStorageForTests(store);
    const u = await app.register('retain@plateping.test');
    const v = (await app.call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO910' }, u)).json.data;
    await app.call('POST', `/vehicles/${v.id}/verification`, { method: 'manual' }, u);
    await app.call('POST', `/vehicles/${v.id}/evidence`, { statement: 'x' }, u);
    await app.db.query(`UPDATE verification_evidence SET retention_until = now() - interval '1 day'`);
    await app.report('DEMO911', { message: 'please move' });
    await app.db.query(`UPDATE incidents SET status = 'resolved', created_at = now() - interval '8 days'`);
    await app.db.query(`UPDATE rate_limit_events SET created_at = now() - interval '3 days'`);
    const r = await runRetention(app.db);
    expect(r.evidencePurged).toBeGreaterThanOrEqual(1); expect(store.m.size).toBe(0);
    expect(r.incidentsMinimized).toBeGreaterThanOrEqual(1);
    const i = await app.db.one(`SELECT plate_normalized, message FROM incidents WHERE category_code='blocking' ORDER BY created_at LIMIT 1`);
    expect(i.plate_normalized).toBeNull(); expect(i.message).toBeNull();
    expect(r.rateEventsDeleted).toBeGreaterThan(0);
  });

  it('locks accounts after repeated failures and hides which half of the credentials was wrong', async () => {
    const ip = '192.0.2.200';
    const wrongUser = await app.call('POST', '/auth/sign-in', { identifier: 'nobody@plateping.test', password: 'whatever-pass' }, { ip });
    const wrongPw = await app.call('POST', '/auth/sign-in', { identifier: 'sara@plateping.test', password: 'whatever-pass' }, { ip });
    expect(wrongUser.json).toEqual(wrongPw.json);
    let last = 0; for (let i = 0; i < 12; i++) last = (await app.call('POST', '/auth/sign-in', { identifier: 'omar@plateping.test', password: 'bad-bad-bad-1' }, { ip: `192.0.2.${210 + i}` })).status;
    expect([401, 429]).toContain(last);
    const ok = await app.call('POST', '/auth/sign-in', { identifier: 'omar@plateping.test', password: 'PlatePing!Demo2026' }, { ip: '192.0.2.250' });
    expect(ok.status).toBe(429); expect(['account_locked', 'rate_limited']).toContain(ok.json.error.code);
    expect((await app.db.one(`SELECT locked_until FROM users WHERE email = 'omar@plateping.test'`)).locked_until).not.toBeNull();
  });

  it('suspended users can appeal and an overturned appeal restores access', async () => {
    const admin = await app.signInSeed('admin@plateping.test', true);
    const lina = await app.db.one(`SELECT id FROM users WHERE email = 'lina@plateping.test'`);
    expect((await app.call('POST', `/admin/users/${lina.id}/status`, { status: 'suspended', reason: 'test' }, admin)).status).toBe(200);
    const blocked = await app.call('POST', '/auth/sign-in', { identifier: 'lina@plateping.test', password: 'PlatePing!Demo2026' }, { ip: '192.0.2.120' });
    expect(blocked.json.error.code).toBe('account_suspended');
    expect((await app.call('POST', '/appeals', { identifier: 'lina@plateping.test', password: 'PlatePing!Demo2026', kind: 'account', message: 'I believe this was a mistake, please review.' }, { ip: '192.0.2.121' })).status).toBe(201);
    const safety = await app.signInSeed('safety@plateping.test', true);
    const appeal = (await app.call('GET', '/admin/appeals', undefined, safety)).json.data[0];
    expect((await app.call('POST', `/admin/appeals/${appeal.id}`, { outcome: 'overturned', note: 'Restored' }, safety)).status).toBe(200);
    expect((await app.call('POST', '/auth/sign-in', { identifier: 'lina@plateping.test', password: 'PlatePing!Demo2026' }, { ip: '192.0.2.122' })).status).toBe(200);
  });
});
