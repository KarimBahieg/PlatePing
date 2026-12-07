import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Signature scheme used for provider webhooks (matches the common "t=…,v1=…" convention):
 *   header = "t=<unix seconds>,v1=<hex hmac-sha256 of `${t}.${rawBody}`>"
 * Replay protection: reject timestamps outside the tolerance window; the caller also dedupes event IDs.
 */
export function signWebhook(secret: string, rawBody: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return `t=${timestamp},v1=${v1}`;
}

export type WebhookCheck = { ok: true; timestamp: number } | { ok: false; reason: 'malformed' | 'stale' | 'bad_signature' };

export function verifyWebhook(secret: string, rawBody: string, header: string | null, toleranceSeconds = 300, nowSeconds = Math.floor(Date.now() / 1000)): WebhookCheck {
  if (!header) return { ok: false, reason: 'malformed' };
  const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=') as [string, string]));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || !parts.v1) return { ok: false, reason: 'malformed' };
  if (Math.abs(nowSeconds - t) > toleranceSeconds) return { ok: false, reason: 'stale' };
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  let given: Buffer;
  try { given = Buffer.from(parts.v1, 'hex'); } catch { return { ok: false, reason: 'malformed' }; }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: 'bad_signature' };
  return { ok: true, timestamp: t };
}
