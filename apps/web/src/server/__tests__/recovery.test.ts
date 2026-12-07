import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, nextIp, type App } from './helpers';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });

describe('account recovery', () => {
  it('resets a forgotten password with an emailed code, signs out every session, and does not reveal whether the account exists', async () => {
    const u = await app.register('forgetful@plateping.test');
    const known = await app.call('POST', '/auth/forgot-password', { identifier: 'forgetful@plateping.test' }, { ip: nextIp() });
    const unknown = await app.call('POST', '/auth/forgot-password', { identifier: 'nobody-here@plateping.test' }, { ip: nextIp() });
    expect(known.status).toBe(202); expect(known.json).toEqual(unknown.json);
    const sent = await app.db.query(`SELECT 1 FROM dev_outbox WHERE to_address = 'nobody-here@plateping.test'`);
    expect(sent).toHaveLength(0);

    const code = await app.otpFor('forgetful@plateping.test');
    const ip = nextIp();
    expect((await app.call('POST', '/auth/reset-password', { identifier: 'forgetful@plateping.test', code: '000000', newPassword: 'a-brand-new-passphrase' }, { ip })).status).toBe(400);
    expect((await app.call('POST', '/auth/reset-password', { identifier: 'forgetful@plateping.test', code, newPassword: 'short' }, { ip })).status).toBe(422);
    expect((await app.call('POST', '/auth/reset-password', { identifier: 'forgetful@plateping.test', code, newPassword: 'a-brand-new-passphrase' }, { ip })).status).toBe(200);
    expect((await app.call('GET', '/me', undefined, u)).status).toBe(401); // old session revoked
    expect((await app.call('POST', '/auth/reset-password', { identifier: 'forgetful@plateping.test', code, newPassword: 'another-passphrase-1' }, { ip })).status).toBe(400); // single use
    expect((await app.call('POST', '/auth/sign-in', { identifier: 'forgetful@plateping.test', password: 'correct-horse-battery' }, { ip: nextIp() })).status).toBe(401);
    expect((await app.call('POST', '/auth/sign-in', { identifier: 'forgetful@plateping.test', password: 'a-brand-new-passphrase' }, { ip: nextIp() })).status).toBe(200);
  });

  it('a verification code cannot be used as a reset code (and vice versa)', async () => {
    await app.call('POST', '/auth/sign-up', { email: 'purpose@plateping.test', password: 'correct-horse-battery', displayName: 'P', acceptTerms: true }, { ip: nextIp() });
    const verifyCode = await app.otpFor('purpose@plateping.test');
    expect((await app.call('POST', '/auth/reset-password', { identifier: 'purpose@plateping.test', code: verifyCode, newPassword: 'long-enough-passphrase' }, { ip: nextIp() })).status).toBe(400);
    await app.call('POST', '/auth/verify-contact', { identifier: 'purpose@plateping.test', code: verifyCode }, { ip: nextIp() });
    await app.call('POST', '/auth/forgot-password', { identifier: 'purpose@plateping.test' }, { ip: nextIp() });
    const resetCode = await app.otpFor('purpose@plateping.test');
    expect((await app.call('POST', '/auth/verify-contact', { identifier: 'purpose@plateping.test', code: resetCode }, { ip: nextIp() })).status).toBe(400);
  });

  it('rate-limits reset requests', async () => {
    const ip = nextIp(); let last = 0;
    for (let i = 0; i < 7; i++) last = (await app.call('POST', '/auth/forgot-password', { identifier: `spray${i}@plateping.test` }, { ip })).status;
    expect(last).toBe(429);
  });
});

describe('profile & security', () => {
  it('changes password (revoking other sessions), lists and revokes sessions, and edits the profile', async () => {
    const a = await app.register('secure@plateping.test', 'Secure Person');
    const b = await app.signInSeed('sara@plateping.test'); void b;
    const second = await app.call('POST', '/auth/sign-in', { identifier: 'secure@plateping.test', password: 'correct-horse-battery', client: 'mobile' }, { ip: nextIp() });
    const other = { cookie: `pp_session=${second.json.data.token}`, ip: nextIp() };
    const list = await app.call('GET', '/me/sessions', undefined, a);
    expect(list.json.data).toHaveLength(2); expect(list.json.data.filter((s: any) => s.current)).toHaveLength(1);
    expect((await app.call('POST', '/me/password', { currentPassword: 'wrong-password-x', newPassword: 'new-long-passphrase-1' }, a)).status).toBe(403);
    expect((await app.call('POST', '/me/password', { currentPassword: 'correct-horse-battery', newPassword: 'new-long-passphrase-1' }, a)).status).toBe(200);
    expect((await app.call('GET', '/me', undefined, other)).status).toBe(401); // other device signed out
    expect((await app.call('GET', '/me', undefined, a)).status).toBe(200);
    expect((await app.call('PATCH', '/me', { displayName: 'Renamed', locale: 'ar', timezone: 'Africa/Cairo' }, a)).status).toBe(200);
    const me = (await app.call('GET', '/me', undefined, a)).json.data;
    expect(me).toMatchObject({ displayName: 'Renamed', locale: 'ar', timezone: 'Africa/Cairo' });
    expect((await app.call('PATCH', '/me', { timezone: 'Mars/Olympus' }, a)).status).toBe(400);
    expect((await app.call('POST', '/me/sessions/revoke-others', {}, a)).status).toBe(200);
  });
  it('requires authentication', async () => {
    for (const [m, p] of [['GET', '/me/sessions'], ['POST', '/me/password'], ['PATCH', '/me']] as const) expect((await app.call(m, p, m === 'GET' ? undefined : {}, { ip: nextIp() })).status).toBe(401);
  });
});

describe('help & support', () => {
  it('accepts anonymous requests, rate-limits them, and lets only support roles handle them', async () => {
    const ip = nextIp(); const device = 'support-device-aaaaaaaaaaaaaa';
    const ok = await app.call('POST', '/support', { category: 'country', message: 'Please add Jordan to the supported countries.', replyTo: 'visitor@example.test', locale: 'en' }, { ip, device });
    expect(ok.status).toBe(201);
    expect((await app.call('POST', '/support', { category: 'help', message: 'short' }, { ip, device })).status).toBe(422);
    let last = 0; for (let i = 0; i < 6; i++) last = (await app.call('POST', '/support', { category: 'help', message: 'Another genuine question about alerts.' }, { ip, device })).status;
    expect(last).toBe(429);
    const support = await app.signInSeed('support@plateping.test', true);
    const analyst = await app.signInSeed('analyst@plateping.test', true);
    expect((await app.call('GET', '/admin/support', undefined, analyst)).status).toBe(403);
    const list = (await app.call('GET', '/admin/support', undefined, support)).json.data;
    expect(list.length).toBeGreaterThanOrEqual(1); expect(JSON.stringify(list)).not.toContain('visitor@example.test'); // reply address is never listed
    expect((await app.call('POST', `/admin/support/${list[0].id}`, { status: 'closed', note: 'Logged for roadmap' }, support)).status).toBe(200);
    const row = await app.db.one(`SELECT reply_to FROM support_requests WHERE id = $1`, [list[0].id]);
    expect(row.reply_to).toBeNull(); // contact erased on closure
  });
});
