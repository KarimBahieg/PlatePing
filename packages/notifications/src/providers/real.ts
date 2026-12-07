import type { NotificationProvider, OutboundMessage, SendOutcome } from '../types';

/**
 * REAL provider adapters, written against each vendor's documented HTTP API.
 * STATUS: implemented but NOT exercised against live accounts in this repository
 * (no credentials were available). Treat as unverified until you run docs/integrations.md smoke tests.
 */
async function post(url: string, init: RequestInit & { timeoutMs?: number }): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 10_000);
  try { return await fetch(url, { ...init, signal: ctrl.signal }); } finally { clearTimeout(t); }
}
const classify = (status: number): boolean => status >= 500 || status === 429 || status === 408;

export class ResendEmailProvider implements NotificationProvider {
  readonly name = 'resend'; readonly channel = 'email' as const; readonly simulated = false;
  constructor(private apiKey = process.env.RESEND_API_KEY, private from = process.env.EMAIL_FROM) {}
  isConfigured() { return !!this.apiKey && !!this.from; }
  async send(m: OutboundMessage): Promise<SendOutcome> {
    const r = await post('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': m.deliveryId },
      body: JSON.stringify({ from: this.from, to: [m.to], subject: m.title, text: `${m.body}\n\n${m.deepLink}` }),
    });
    if (!r.ok) return { ok: false, retryable: classify(r.status), error: `resend_http_${r.status}` };
    const j = (await r.json()) as { id?: string };
    return { ok: true, providerMessageId: j.id ?? m.deliveryId, status: 'sent' };
  }
}

export class TwilioSmsProvider implements NotificationProvider {
  readonly name = 'twilio'; readonly channel = 'sms' as const; readonly simulated = false;
  constructor(private sid = process.env.TWILIO_ACCOUNT_SID, private token = process.env.TWILIO_AUTH_TOKEN, private from = process.env.TWILIO_FROM) {}
  isConfigured() { return !!this.sid && !!this.token && !!this.from; }
  async send(m: OutboundMessage): Promise<SendOutcome> {
    const body = new URLSearchParams({ To: m.to, From: this.from!, Body: m.body });
    const r = await post(`https://api.twilio.com/2010-04-01/Accounts/${this.sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${this.sid}:${this.token}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!r.ok) return { ok: false, retryable: classify(r.status), error: `twilio_http_${r.status}` };
    const j = (await r.json()) as { sid?: string };
    return { ok: true, providerMessageId: j.sid ?? m.deliveryId, status: 'sent' };
  }
}

export class ExpoPushProvider implements NotificationProvider {
  readonly name = 'expo'; readonly channel = 'push' as const; readonly simulated = false;
  constructor(private accessToken = process.env.EXPO_ACCESS_TOKEN, private enabled = process.env.EXPO_PUSH_ENABLED === 'true') {}
  isConfigured() { return this.enabled; }
  async send(m: OutboundMessage): Promise<SendOutcome> {
    const r = await post('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}) },
      body: JSON.stringify({ to: m.to, title: m.title, body: m.body, data: { deepLink: m.deepLink }, sound: 'default', priority: 'high' }),
    });
    if (!r.ok) return { ok: false, retryable: classify(r.status), error: `expo_http_${r.status}` };
    const j = (await r.json()) as { data?: { status?: string; id?: string; message?: string } };
    if (j.data?.status === 'error') return { ok: false, retryable: false, error: `expo_${j.data.message ?? 'error'}` };
    return { ok: true, providerMessageId: j.data?.id ?? m.deliveryId, status: 'sent' };
  }
}
