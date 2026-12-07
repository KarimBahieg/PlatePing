/**
 * Live-site checker:  BASE=https://your-site npm run check:live        (optional: EXPECT_SIM=true|false, DEMO=1 to also test the seeded demo login)
 * Read-only apart from one neutral report on a fictional plate (simulation mode only). Exit code 1 if anything FAILS.
 */
const BASE = (process.env.BASE ?? '').replace(/\/$/, '');
if (!BASE) { console.error('Set BASE, e.g. BASE=https://plateping.onrender.com npm run check:live'); process.exit(2); }
const EXPECT_SIM = process.env.EXPECT_SIM; const isHttps = BASE.startsWith('https://'); const isLocal = /localhost|127\.0\.0\.1/.test(BASE);
type R = ['PASS' | 'WARN' | 'FAIL', string, string];
const out: R[] = []; const add = (s: R[0], n: string, d = '') => out.push([s, n, d]);
const get = (p: string, h: Record<string, string> = {}) => fetch(BASE + p, { headers: h, redirect: 'manual' });

(async () => {
  const t0 = Date.now(); let health: Response | null = null;
  try { health = await get('/api/health'); } catch (e: any) { add('FAIL', 'site reachable', `${BASE} did not answer: ${e.message}. Free hosts need ~1 min to wake up — retry.`); }
  if (health) {
    const j: any = await health.json().catch(() => null);
    add(health.status === 200 && j?.ok ? 'PASS' : 'FAIL', 'health endpoint (app + database)', `/api/health → ${health.status} ${JSON.stringify(j)} in ${Date.now() - t0} ms`);
    if (!health.ok) { report(); return; }
  } else { report(); return; }

  for (const p of ['/', '/report', '/sign-in', '/sign-up', '/forgot-password', '/how-it-works', '/features', '/drivers', '/businesses', '/trust', '/pricing', '/faq', '/contact', '/about', '/privacy', '/terms', '/cookies', '/data-rights']) {
    const r = await get(p); add(r.status === 200 ? 'PASS' : 'FAIL', `page ${p}`, `HTTP ${r.status}`);
  }
  const ar = await (await get('/', { cookie: 'pp_locale=ar' })).text();
  add(/<html[^>]*lang="ar"[^>]*dir="rtl"/.test(ar) ? 'PASS' : 'FAIL', 'Arabic renders right-to-left', 'html lang=ar dir=rtl');

  const home = await get('/');
  for (const [h, why] of [['content-security-policy', 'CSP'], ['x-frame-options', 'clickjacking'], ['x-content-type-options', 'nosniff'], ['strict-transport-security', 'HSTS'], ['referrer-policy', 'referrer']] as const) add(home.headers.get(h) ? 'PASS' : 'FAIL', `security header: ${why}`, home.headers.get(h) ?? 'missing');
  add(isHttps || isLocal ? 'PASS' : 'FAIL', 'served over HTTPS', isHttps ? 'https' : isLocal ? 'local (http ok)' : 'plain http on a public host — session cookies would be sent in clear text');

  const meta: any = await (await get('/api/v1/meta')).json().catch(() => null);
  const sim = !!meta?.data?.simulationMode;
  add(meta?.data?.jurisdictions?.length ? 'PASS' : 'FAIL', 'API reference data', `${meta?.data?.jurisdictions?.length ?? 0} jurisdictions, ${meta?.data?.categories?.length ?? 0} report reasons`);
  add(EXPECT_SIM == null ? 'PASS' : String(sim) === EXPECT_SIM ? 'PASS' : 'FAIL', `mode is ${sim ? 'SIMULATION (prototype)' : 'PRODUCTION'}`, EXPECT_SIM == null ? 'set EXPECT_SIM to assert this' : `expected ${EXPECT_SIM}`);
  add(sim && !isLocal ? 'WARN' : 'PASS', 'simulation mode on a public URL', sim && !isLocal ? 'OK for a demo with fictional data only — never put real personal data in it' : 'n/a');

  for (const p of ['/api/v1/me', '/api/v1/vehicles', '/api/v1/inbox', '/api/v1/admin/health', '/api/v1/orgs']) { const r = await get(p); add(r.status === 401 ? 'PASS' : 'FAIL', `protected ${p} requires sign-in`, `HTTP ${r.status}`); }
  for (const p of ['/app', '/admin', '/business']) { const r = await get(p); add([307, 302, 303].includes(r.status) && /sign-in/.test(r.headers.get('location') ?? '') ? 'PASS' : 'FAIL', `page ${p} redirects to sign-in`, `HTTP ${r.status} → ${r.headers.get('location')}`); }
  const csrf = await fetch(BASE + '/api/v1/auth/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example', cookie: 'pp_session=x' }, body: '{}' });
  add(csrf.status === 403 ? 'PASS' : 'FAIL', 'cross-site POST with a session cookie is blocked (CSRF)', `HTTP ${csrf.status}`);

  const ob = await get('/dev/outbox'); const obApi = await get('/api/v1/dev/outbox');
  if (!sim) add(ob.status === 404 && obApi.status === 404 ? 'PASS' : 'FAIL', 'simulation outbox hidden in production', `/dev/outbox ${ob.status}, api ${obApi.status}`);
  else add(ob.status === 404 ? 'PASS' : 'WARN', 'simulation outbox protected by DEV_OUTBOX_KEY', ob.status === 404 ? 'needs ?key=…' : 'OPEN — anyone can read simulated messages (incl. sign-up codes). Set DEV_OUTBOX_KEY.');

  if (sim) {
    const dev = 'check-live-' + Math.random().toString(36).slice(2) + 'abcdefghij';
    const a = await fetch(BASE + '/api/v1/reports', { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-id': dev }, body: JSON.stringify({ jurisdiction: 'ZZ', plate: 'DEMO 997', category: 'blocking' }) });
    const aj: any = await a.json().catch(() => null);
    add(a.status === 202 && aj?.data?.status === 'accepted' ? 'PASS' : 'FAIL', 'report on an unregistered plate → neutral "accepted"', `HTTP ${a.status}; ${aj?.data?.message ?? JSON.stringify(aj)}`);
    const st = aj?.data?.incidentToken ? await (await get(`/api/v1/reports/${aj.data.incidentToken}`)).json().catch(() => null) : null;
    add(st?.data?.status === 'pending' ? 'PASS' : 'FAIL', 'reporter status page works', `status = ${st?.data?.status}`);
    const bad = await fetch(BASE + '/api/v1/reports', { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-id': dev }, body: JSON.stringify({ jurisdiction: 'ZZ', plate: '!!', category: 'blocking' }) });
    add(bad.status === 422 ? 'PASS' : 'FAIL', 'invalid plate is rejected with guidance', `HTTP ${bad.status}`);
  }
  if (process.env.DEMO) {
    const r = await fetch(BASE + '/api/v1/auth/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ identifier: 'sara@plateping.test', password: 'PlatePing!Demo2026' }) });
    const sc = r.headers.get('set-cookie') ?? '';
    add(r.status === 200 ? 'PASS' : 'FAIL', 'seeded demo driver can sign in', `HTTP ${r.status} (run \`npm run db:seed\` against the live database if this fails)`);
    add(/HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc) ? 'PASS' : 'FAIL', 'session cookie is HttpOnly + SameSite=Lax', sc.split(';').slice(1).join(';').trim());
    add(isHttps ? (/Secure/i.test(sc) ? 'PASS' : 'FAIL') : 'PASS', 'session cookie is Secure on HTTPS', isHttps ? sc : 'n/a on http');
  }
  if (process.env.DEMO) {
    const { totp } = await import('../apps/web/src/server/crypto');
    const r = await fetch(BASE + '/api/v1/auth/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify({ identifier: 'admin@plateping.test', password: 'PlatePing!Demo2026', totp: totp('JBSWY3DPEHPK3PXP') }) });
    add(r.status === 200 ? 'PASS' : 'FAIL', 'seeded admin (with authenticator code) can sign in', r.status === 200 ? 'APP_SECRET matches the one used for seeding' : `HTTP ${r.status}: if 500, the server APP_SECRET differs from the one used when you ran db:seed — re-seed with the same value`);
  }
  report();
})();

function report() {
  const w = Math.max(...out.map((o) => o[1].length));
  for (const [s, n, d] of out) console.log(`${s === 'PASS' ? '✅' : s === 'WARN' ? '⚠️ ' : '❌'} ${s}  ${n.padEnd(w)}  ${d}`);
  const f = out.filter((o) => o[0] === 'FAIL').length, wn = out.filter((o) => o[0] === 'WARN').length;
  console.log(`\n${out.length - f - wn} passed, ${wn} warning(s), ${f} failed`);
  process.exit(f ? 1 : 0);
}
