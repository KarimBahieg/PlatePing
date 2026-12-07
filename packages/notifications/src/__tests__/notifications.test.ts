import { describe, expect, it } from 'vitest';
import { signWebhook, verifyWebhook, backoffSeconds, shouldRetry, alertTemplate, ProviderRegistry, SimulatedProvider } from '..';

describe('webhook signatures', () => {
  const secret = 's3cret'; const body = '{"a":1}';
  it('verifies, rejects tampering and replays', () => {
    const now = 1_800_000_000;
    expect(verifyWebhook(secret, body, signWebhook(secret, body, now), 300, now)).toMatchObject({ ok: true });
    expect(verifyWebhook(secret, body + ' ', signWebhook(secret, body, now), 300, now)).toMatchObject({ ok: false, reason: 'bad_signature' });
    expect(verifyWebhook('other', body, signWebhook(secret, body, now), 300, now)).toMatchObject({ ok: false });
    expect(verifyWebhook(secret, body, signWebhook(secret, body, now - 1000), 300, now)).toMatchObject({ ok: false, reason: 'stale' });
    expect(verifyWebhook(secret, body, null)).toMatchObject({ ok: false, reason: 'malformed' });
  });
});
describe('retry policy', () => {
  it('backs off exponentially, capped, and stops after max attempts', () => {
    expect(backoffSeconds(1, 0.5)).toBe(30); expect(backoffSeconds(3, 0.5)).toBe(120); expect(backoffSeconds(20, 0.5)).toBe(900);
    expect(shouldRetry(4, true)).toBe(true); expect(shouldRetry(5, true)).toBe(false); expect(shouldRetry(1, false)).toBe(false);
  });
});
describe('templates', () => {
  it('keeps lock-screen text free of personal data and localizes it', () => {
    const en = alertTemplate('en', 'routine', 'push', 'https://x/y'); const ar = alertTemplate('ar', 'routine', 'push', 'https://x/y');
    expect(en.title).toBe('PlatePing — Vehicle alert');
    expect(en.body).toBe('Someone has reported that your vehicle may be blocking another car. Open PlatePing to review the request and respond.');
    expect(ar.body).toMatch(/[\u0600-\u06FF]/);
    expect(alertTemplate('en', 'routine', 'sms', 'https://x/y').body).toContain('https://x/y');
  });
});
describe('provider registry', () => {
  it('fails over between providers and refuses simulated ones when not allowed', async () => {
    const sent: string[] = [];
    const bad = { name: 'bad', channel: 'email' as const, simulated: false, isConfigured: () => true, send: async () => ({ ok: false as const, retryable: true, error: 'boom' }) };
    const sim = new SimulatedProvider('sim', 'email', async (m) => { sent.push(m.to); });
    const msg = { deliveryId: '1', channel: 'email' as const, to: 'a@b.test', title: 't', body: 'b', deepLink: '', locale: 'en' as const };
    const on = new ProviderRegistry({ order: { email: ['bad', 'sim'] } }, [bad, sim], { allowSimulated: true });
    expect(await on.send(msg)).toMatchObject({ ok: true, provider: 'sim' }); expect(sent).toEqual(['a@b.test']);
    const off = new ProviderRegistry({ order: { email: ['bad', 'sim'] } }, [bad, sim], { allowSimulated: false });
    expect(await off.send(msg)).toMatchObject({ ok: false, retryable: true });
  });
});
