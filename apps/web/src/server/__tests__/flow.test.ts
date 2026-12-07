import { beforeAll, describe, expect, it } from 'vitest';
import { makeApp, type App } from './helpers';

let app: App;
beforeAll(async () => { app = await makeApp({ seed: true }); });

describe('end-to-end: report → alert → acknowledge → resolve (simulation mode)', () => {
  it('delivers a simulated alert to the registered driver and keeps the reporter updated', async () => {
    const sara = await app.signInSeed('sara@plateping.test');
    const device = 'device-e2e-aaaaaaaaaaaa';
    const rep = await app.report('demo 100', { device });
    expect(rep.status).toBe(202);
    expect(rep.json.data.status).toBe('accepted');
    const token = rep.json.data.incidentToken as string;

    const stats = await app.work();
    expect(stats.sent).toBeGreaterThanOrEqual(2); // email + push endpoint for Sara
    const outbox = await app.db.query(`SELECT channel, subject, body, deep_link FROM dev_outbox WHERE subject LIKE 'PlatePing%' ORDER BY id`);
    expect(outbox.length).toBeGreaterThanOrEqual(2);
    for (const m of outbox) {
      expect(m.body).not.toMatch(/DEMO/i); // lock-screen safe: no plate in the notification
      expect(m.deep_link).toMatch(/\/app\/inbox\//);
    }

    const inbox = await app.call('GET', '/inbox', undefined, sara);
    expect(inbox.json.data).toHaveLength(1);
    const id = inbox.json.data[0].id;
    expect(inbox.json.data[0].status).toBe('sent');

    // Reporter sees only the collapsed public status before the owner acts.
    const before = await app.call('GET', `/reports/${token}`, undefined, { ip: '198.51.100.9' });
    expect(before.json.data.status).toBe('pending');

    expect((await app.call('POST', `/inbox/${id}/respond`, { action: 'coming', etaMinutes: 7 }, sara)).status).toBe(200);
    const after = await app.call('GET', `/reports/${token}`, undefined, { ip: '198.51.100.9' });
    expect(after.json.data.status).toBe('coming');
    expect(after.json.data.etaMinutes).toBe(7);

    expect((await app.call('POST', `/inbox/${id}/messages`, { body: 'Two minutes, sorry!' }, sara)).status).toBe(201);
    expect((await app.call('POST', `/reports/${token}/messages`, { body: 'Thank you' }, { ip: '198.51.100.9' })).status).toBe(201);
    const thread = await app.call('GET', `/reports/${token}`, undefined, { ip: '198.51.100.9' });
    expect(thread.json.data.messages.map((m: any) => m.from)).toEqual(['recipient', 'reporter']);

    expect((await app.call('POST', `/reports/${token}/resolve`, {}, { ip: '198.51.100.9' })).status).toBe(200);
    const done = await app.call('GET', `/inbox/${id}`, undefined, sara);
    expect(done.json.data.status).toBe('resolved');
    // Never leaks contact details to either side.
    expect(JSON.stringify(done.json)).not.toMatch(/sara@|\+1202|password/i);
  });
});
