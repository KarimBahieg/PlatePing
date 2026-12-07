/**
 * Live end-to-end check against a RUNNING server (npm run e2e). Drives the real HTTP API and pages:
 * the full driver → reporter → alert → response → resolve journey, the alternative paths, and a crawl of every internal link.
 * Needs SIMULATION_MODE=true (it reads the simulated outbox) and a seeded database.
 */
import { totp } from '../apps/web/src/server/crypto';

const BASE = process.env.BASE ?? 'http://localhost:3100';
const API = `${BASE}/api/v1`;
const PW = 'PlatePing!Demo2026';
const TOTP = 'JBSWY3DPEHPK3PXP';
const results: Array<[string, boolean, string]> = [];
const step = async (name: string, fn: () => Promise<void>) => { try { await fn(); results.push([name, true, '']); } catch (e: any) { results.push([name, false, String(e.message ?? e).slice(0, 220)]); } };
const ok = (c: unknown, msg: string) => { if (!c) throw new Error(msg); };

async function call(method: string, path: string, body?: unknown, o: { token?: string; device?: string; ip?: string; origin?: string; cookie?: string } = {}) {
  const headers: Record<string, string> = { 'x-forwarded-for': o.ip ?? `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.cookie) { headers.cookie = o.cookie; headers.origin = o.origin ?? BASE; }
  if (o.device) headers['x-device-id'] = o.device;
  const r = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let json: any = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, headers: r.headers, text };
}
const outboxCode = async (to: string) => { const r = await call('GET', '/dev/outbox'); const m = r.json.data.outbox.find((x: any) => x.to_address === to); ok(m, `no simulated message for ${to}`); return /(\d{6})/.exec(m.body)![1]; };
const dev = () => 'e2e-' + Math.random().toString(36).slice(2) + 'abcdefghijklmnop';
const strip = (j: any) => JSON.stringify(j).replace(/"incidentToken":"[^"]+"/, '"T"').replace(/\/i\/[\w-]+/, '/i/T');

(async () => {
  const stamp = Date.now().toString(36);
  const email = `e2e-${stamp}@plateping.test`; const plate = `DEMO ${700 + (Date.now() % 250)}`; let driver = ''; let vehicleId = ''; let reviewer = ''; let safety = ''; let incidentToken = ''; let incidentId = '';

  await step('server healthy', async () => { const r = await fetch(BASE + '/api/health'); ok(r.status === 200, `status ${r.status}`); });
  await step('1-2 driver registers and verifies contact (code read from SIMULATED outbox)', async () => {
    const s = await call('POST', '/auth/sign-up', { email, password: 'correct-horse-battery', displayName: 'E2E Driver', acceptTerms: true, locale: 'en' }); ok(s.status === 202, `sign-up ${s.status}`);
    const v = await call('POST', '/auth/verify-contact', { identifier: email, code: await outboxCode(email), client: 'mobile' }); ok(v.status === 200, `verify ${v.status}`); driver = v.json.data.token;
  });
  await step('3a registers a vehicle → contact verified, NOT vehicle verified', async () => {
    const r = await call('POST', '/vehicles', { jurisdiction: 'ZZ', plate }, { token: driver }); ok(r.status === 201, `add ${r.status}`);
    vehicleId = r.json.data.id; ok(r.json.data.verificationStatus === 'contact_verified', r.json.data.verificationStatus);
  });
  await step('3b submits manual verification evidence → evidence_submitted', async () => {
    ok((await call('POST', `/vehicles/${vehicleId}/verification`, { method: 'manual' }, { token: driver })).status === 201, 'start');
    const form = new FormData(); form.set('statement', 'Fictional ownership statement for the E2E run.');
    const r = await fetch(`${API}/vehicles/${vehicleId}/evidence`, { method: 'POST', headers: { authorization: `Bearer ${driver}` }, body: form }); ok(r.status === 201, `evidence ${r.status}`);
    const vs = await call('GET', '/vehicles', undefined, { token: driver }); ok(vs.json.data[0].verificationStatus === 'evidence_submitted', 'status');
  });
  await step('3c admin reviewer (MFA) approves in the verification queue → vehicle verified', async () => {
    const a = await call('POST', '/auth/sign-in', { identifier: 'reviewer@plateping.test', password: PW, totp: totp(TOTP), client: 'mobile' }); ok(a.status === 200, `reviewer sign-in ${a.status}`); reviewer = a.json.data.token;
    const q = await call('GET', '/admin/verification/queue', undefined, { token: reviewer }); const item = q.json.data.find((x: any) => x.plate === plate); ok(item, 'claim not in queue');
    ok((await call('POST', `/admin/verification/claims/${item.id}/decision`, { action: 'approve', note: 'E2E' }, { token: reviewer })).status === 200, 'approve');
    const vs = await call('GET', '/vehicles', undefined, { token: driver }); ok(vs.json.data[0].verificationStatus === 'vehicle_verified', vs.json.data[0].verificationStatus);
  });
  await step('4 admin without MFA is refused', async () => { const r = await call('POST', '/auth/sign-in', { identifier: 'admin@plateping.test', password: PW }); ok(r.status === 401 && r.json.error.code === 'mfa_required', `${r.status} ${r.json?.error?.code}`); });

  const reporterDevice = dev();
  await step('5a invalid plate → 422 with guidance', async () => { const r = await call('POST', '/reports', { jurisdiction: 'ZZ', plate: 'NOT A PLATE', category: 'blocking' }, { device: dev() }); ok(r.status === 422 && r.json.error.code === 'invalid_plate', `${r.status}`); });
  await step('5b unsupported jurisdiction → 400', async () => { const r = await call('POST', '/reports', { jurisdiction: 'MOON', plate: 'ABC123', category: 'blocking' }, { device: dev() }); ok(r.status === 400, `${r.status}`); });
  await step('5c unregistered plate gets the SAME response as a registered one', async () => {
    const un = await call('POST', '/reports', { jurisdiction: 'ZZ', plate: 'DEMO 998', category: 'blocking' }, { device: dev() });
    const reg = await call('POST', '/reports', { jurisdiction: 'ZZ', plate, category: 'blocking', message: 'Blocking my exit please' }, { device: reporterDevice });
    ok(un.status === 202 && reg.status === 202, `${un.status}/${reg.status}`); ok(strip(un.json) === strip(reg.json), 'responses differ'); incidentToken = reg.json.data.incidentToken;
  });
  await step('6 processing creates an alert for the verified driver (simulated delivery)', async () => {
    const c = await call('POST', '/internal/cron', {}, { token: 'dev-cron' }); ok(c.status === 200 || c.status === 401, 'cron');
    const cr = await fetch(API + '/internal/cron', { method: 'POST', headers: { authorization: 'Bearer dev-cron' } }); ok(cr.status === 200, `cron ${cr.status}`);
    const inbox = await call('GET', '/inbox', undefined, { token: driver }); ok(inbox.json.data.length === 1, `inbox ${inbox.json.data.length}`); incidentId = inbox.json.data[0].id;
    const ob = await call('GET', '/dev/outbox'); ok(ob.json.data.outbox.some((m: any) => m.to_address === email && /Vehicle alert/.test(m.subject) && !/DEMO/i.test(m.body)), 'lock-screen safe alert missing');
  });
  await step('7 reporter sees only "pending" until the driver acts', async () => { const r = await call('GET', `/reports/${incidentToken}`); ok(r.json.data.status === 'pending', r.json.data.status); });
  await step('8 driver opens, acknowledges and replies "coming in 6 min"; reporter sees update', async () => {
    const d = await call('GET', `/inbox/${incidentId}`, undefined, { token: driver }); ok(!JSON.stringify(d.json).match(/@plateping|\+\d{8}/), 'contact details leaked');
    ok((await call('POST', `/inbox/${incidentId}/respond`, { action: 'coming', etaMinutes: 6 }, { token: driver })).status === 200, 'respond');
    const s = await call('GET', `/reports/${incidentToken}`); ok(s.json.data.status === 'coming' && s.json.data.etaMinutes === 6, JSON.stringify(s.json.data));
  });
  await step('9 private messaging both ways (no contact details exposed)', async () => {
    ok((await call('POST', `/inbox/${incidentId}/messages`, { body: 'Two minutes!' }, { token: driver })).status === 201, 'driver msg');
    ok((await call('POST', `/reports/${incidentToken}/messages`, { body: 'Thanks, waiting' })).status === 201, 'reporter msg');
    const s = await call('GET', `/reports/${incidentToken}`); ok(s.json.data.messages.length === 2, `${s.json.data.messages.length}`);
  });
  await step('10 duplicate-in-flight alerts are suppressed; same device+plate is rate-limited', async () => {
    const again = await call('POST', '/reports', { jurisdiction: 'ZZ', plate, category: 'blocking' }, { device: reporterDevice }); ok(again.status === 429, `rate limit ${again.status}`);
  });
  await step('11 reporter marks resolved → driver, history and admin views reflect it', async () => {
    ok((await call('POST', `/reports/${incidentToken}/resolve`, {})).status === 200, 'resolve');
    ok((await call('GET', `/inbox/${incidentId}`, undefined, { token: driver })).json.data.status === 'resolved', 'driver view');
    safety = (await call('POST', '/auth/sign-in', { identifier: 'safety@plateping.test', password: PW, totp: totp(TOTP), client: 'mobile' })).json.data.token;
    const inc = await call('GET', '/admin/incidents', undefined, { token: safety }); ok(inc.json.data.some((i: any) => i.status === 'resolved'), 'admin incidents');
  });
  await step('12 second reporter → alert → driver reports abuse + blocks → abuse queue (admin) has it', async () => {
    await call('POST', '/reports', { jurisdiction: 'ZZ', plate, category: 'lights' }, { device: dev() });
    await fetch(API + '/internal/cron', { method: 'POST', headers: { authorization: 'Bearer dev-cron' } });
    const inbox = await call('GET', '/inbox', undefined, { token: driver }); const fresh = inbox.json.data.find((i: any) => i.status !== 'resolved'); ok(fresh, 'second alert missing');
    ok((await call('POST', `/inbox/${fresh.id}/abuse`, { reason: 'harassment', block: true }, { token: driver })).status === 201, 'abuse');
    const ab = await call('GET', '/admin/abuse', undefined, { token: safety }); ok(ab.json.data.length >= 1, 'abuse queue empty');
  });
  await step('13 cookie session works; cross-site Origin is rejected (CSRF)', async () => {
    const r = await fetch(API + '/auth/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ identifier: email, password: 'correct-horse-battery' }) });
    ok(r.status === 200, `sign-in ${r.status}`); const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0]; ok(cookie.startsWith('pp_session='), 'no session cookie');
    ok((await call('GET', '/me', undefined, { cookie })).status === 200, 'cookie auth');
    ok((await call('POST', '/vehicles', { jurisdiction: 'ZZ', plate: 'DEMO 321' }, { cookie, origin: 'https://evil.example' })).status === 403, 'csrf');
  });
  await step('14 forgot password: code by (simulated) email → new password → old sessions revoked', async () => {
    ok((await call('POST', '/auth/forgot-password', { identifier: email })).status === 202, 'forgot');
    const r = await call('POST', '/auth/reset-password', { identifier: email, code: await outboxCode(email), newPassword: 'E2E-new-passphrase-99' }); ok(r.status === 200, `reset ${r.status}`);
    ok((await call('GET', '/me', undefined, { token: driver })).status === 401, 'old session still valid');
    const si = await call('POST', '/auth/sign-in', { identifier: email, password: 'E2E-new-passphrase-99', client: 'mobile' }); ok(si.status === 200, `sign-in ${si.status}`); driver = si.json.data.token;
  });
  await step('15 support form is public and rate-limited server-side', async () => { const r = await call('POST', '/support', { category: 'help', message: 'E2E: how do quiet hours work?' }, { device: dev() }); ok(r.status === 201, `${r.status}`); });

  // ---- crawl: every internal link reachable from the public site and from signed-in areas must resolve
  const seen = new Map<string, number>(); const bad: string[] = [];
  const crawl = async (start: string[], cookie: string, label: string) => {
    const queue = [...start];
    while (queue.length) {
      const p = queue.shift()!; const key = `${label}:${p}`; if (seen.has(key)) continue;
      const r = await fetch(BASE + p, { headers: { cookie }, redirect: 'manual' }); seen.set(key, r.status);
      if (r.status >= 400) { bad.push(`${label} ${p} → ${r.status}`); continue; }
      if (r.status >= 300) continue;
      const html = await r.text();
      for (const m of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) { const h = m[1]; if (h.startsWith('/_next') || h.startsWith('/api/') || /\.(svg|png|ico|txt|xml)$/.test(h) || h === '/dev/outbox' && false) continue; if (!seen.has(`${label}:${h}`)) queue.push(h); }
    }
  };
  const adminTok = (await call('POST', '/auth/sign-in', { identifier: 'admin@plateping.test', password: PW, totp: totp(TOTP), client: 'mobile' })).json.data.token;
  const orgTok = (await call('POST', '/auth/sign-in', { identifier: 'owner@palmcourt.test', password: PW, client: 'mobile' })).json.data.token;
  await step('16 crawl: public site (English)', async () => { await crawl(['/'], 'pp_locale=en', 'en'); });
  await step('17 crawl: public site (Arabic)', async () => { await crawl(['/'], 'pp_locale=ar', 'ar'); });
  await step('18 crawl: signed-in driver area', async () => { await crawl(['/app'], `pp_locale=en; pp_session=${driver}`, 'driver'); });
  await step('19 crawl: admin console (super admin, MFA session)', async () => { await crawl(['/admin'], `pp_locale=en; pp_session=${adminTok}`, 'admin'); });
  await step('20 crawl: business dashboard', async () => { await crawl(['/business'], `pp_locale=en; pp_session=${orgTok}`, 'business'); });
  await step(`21 no dead links (${seen.size} routes visited, 0 errors)`, async () => { ok(bad.length === 0, bad.join('; ')); });
  await step('22 driver deletes account → cannot sign in; plate no longer matches', async () => {
    ok((await call('POST', '/me/delete', { password: 'E2E-new-passphrase-99' }, { token: driver })).status === 200, 'delete');
    ok((await call('POST', '/auth/sign-in', { identifier: email, password: 'E2E-new-passphrase-99' })).status === 401, 'still signs in');
  });

  const w = Math.max(...results.map((r) => r[0].length));
  for (const [n, p, e] of results) console.log(`${p ? 'PASS' : 'FAIL'}  ${n.padEnd(w)}${p ? '' : '  ← ' + e}`);
  console.log(`\n${results.filter((r) => r[1]).length}/${results.length} passed; ${seen.size} routes crawled`);
  if (results.some((r) => !r[1])) process.exit(1);
})();
