import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, nextIp, type App } from './helpers';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });

describe('abuse controls (server-enforced)', () => {
  it('rate-limits one device and requires CAPTCHA after repeated anonymous reports', async () => {
    const device = 'limit-device-aaaaaaaaaa'; const ip = nextIp();
    expect((await app.report('DEMO101', { device, ip })).status).toBe(202);
    expect((await app.report('DEMO102', { device, ip })).status).toBe(202);
    const third = await app.report('DEMO103', { device, ip });
    expect(third.status).toBe(428);
    expect(third.json.error.code).toBe('captcha_required');
    const withCaptcha = await app.call('POST', '/reports', { jurisdiction: 'ZZ', plate: 'DEMO103', category: 'blocking', captchaToken: 'sim-ok' }, { device, ip });
    expect(withCaptcha.status).toBe(202);
  });

  it('limits repeat alerts for the same plate from the same reporter', async () => {
    const device = 'pair-device-aaaaaaaaaaaa'; const ip = nextIp();
    expect((await app.report('DEMO110', { device, ip })).status).toBe(202);
    const again = await app.report('DEMO110', { device, ip });
    expect(again.status).toBe(429);
    expect(again.headers.get('retry-after')).toBeTruthy();
  });

  it('flags enumeration: many distinct plates from one network are throttled', async () => {
    const ip = nextIp(); let blocked = false;
    for (let i = 0; i < 12 && !blocked; i++) {
      const r = await app.call('POST', '/reports', { jurisdiction: 'ZZ', plate: `DEMO${500 + i}`, category: 'blocking', captchaToken: 'sim-ok' }, { ip, device: `enum-device-${i}-aaaaaaaaaaaa` });
      if (r.status === 429) blocked = true;
    }
    expect(blocked).toBe(true);
  });

  it('suppresses duplicate alerts to one vehicle from different reporters (flood protection)', async () => {
    await app.report('DEMO100'); await app.report('DEMO100'); await app.report('DEMO100');
    await app.work();
    const rows = await app.db.query(`SELECT suppress_reason, count(*)::int n FROM incidents WHERE plate_normalized = 'DEMO100' GROUP BY 1`);
    const m = Object.fromEntries(rows.map((r: any) => [r.suppress_reason ?? 'delivered', r.n]));
    expect(m.delivered).toBeGreaterThanOrEqual(1);
    expect(m.duplicate).toBeGreaterThanOrEqual(2);
    const sara = await app.signInSeed('sara@plateping.test');
    const inbox = await app.call('GET', '/inbox', undefined, sara);
    expect(inbox.json.data.length).toBeLessThanOrEqual(2);
  });

  it('blocks messages containing links and invalid plate formats', async () => {
    expect((await app.report('DEMO120', { message: 'visit http://evil.example' })).status).toBe(422);
    const bad = await app.report('NOT-A-PLATE!!');
    expect(bad.status).toBe(422);
  });

  it('lets a recipient report abuse and block a reporter; later reports are silently suppressed', async () => {
    const sara = await app.signInSeed('sara@plateping.test');
    const dev = 'blockme-device-aaaaaaaaaa';
    await app.db.query(`DELETE FROM incident_recipients`); await app.db.query(`UPDATE incidents SET status='expired', expires_at = now() - interval '1 minute'`);
    const r = await app.report('DEMO100', { device: dev });
    await app.work();
    const id = (await app.call('GET', '/inbox', undefined, sara)).json.data[0].id;
    expect((await app.call('POST', `/inbox/${id}/abuse`, { reason: 'harassment', details: 'repeat', block: true }, sara)).status).toBe(201);
    const open = await app.db.query(`SELECT * FROM abuse_reports WHERE status = 'open'`);
    expect(open.length).toBe(1);
    await app.db.query(`UPDATE incidents SET status='resolved', resolved_at = now()`); // clear duplicate window
    await app.db.query(`DELETE FROM rate_limit_events`); // simulate the passage of time past the pair window
    const again = await app.report('DEMO100', { device: dev, ip: nextIp() });
    expect(again.status).toBe(202); // reporter is not told
    await app.work();
    const last = await app.db.one(`SELECT suppress_reason, status FROM incidents ORDER BY created_at DESC LIMIT 1`);
    expect(last.suppress_reason).toBe('blocked');
    expect(r.status).toBe(202);
  });

  it('enforces per-target quota in limited-verification mode', async () => {
    const omar = await app.db.one(`SELECT id FROM vehicles WHERE plate_normalized = 'DEMO200'`);
    for (let i = 0; i < 6; i++) { await app.db.query(`UPDATE incidents SET status='resolved' WHERE target_vehicle_id = $1`, [omar.id]); await app.report('DEMO200'); await app.work(); }
    const n = await app.db.one(`SELECT count(*)::int n FROM incidents WHERE target_vehicle_id = $1 AND suppress_reason IS NULL`, [omar.id]);
    expect(n.n).toBeLessThanOrEqual(5);
    const capped = await app.db.one(`SELECT count(*)::int n FROM incidents WHERE target_vehicle_id = $1 AND suppress_reason = 'target_cap'`, [omar.id]);
    expect(capped.n).toBeGreaterThanOrEqual(1);
  });
});
