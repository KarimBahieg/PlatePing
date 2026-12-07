import type { Channel, NotificationProvider, OutboundMessage, SendOutcome } from '../types';

/**
 * SIMULATION ADAPTERS — development and demonstration only. They write to an "outbox" (the `dev_outbox` table in
 * the app) instead of contacting anyone. The ProviderRegistry refuses to use them unless simulation mode is on.
 *
 * Failure injection: a destination containing "+fail" (email) or ending in "0000" (phone) fails retryably,
 * and "+dead" fails permanently — so retry/failure paths can be demonstrated locally.
 */
export type OutboxWriter = (msg: OutboundMessage & { provider: string }) => Promise<void>;

export class SimulatedProvider implements NotificationProvider {
  readonly simulated = true;
  constructor(readonly name: string, readonly channel: Channel, private write: OutboxWriter) {}
  isConfigured() { return true; }
  async send(m: OutboundMessage): Promise<SendOutcome> {
    if (m.to.includes('+dead')) return { ok: false, retryable: false, error: 'sim_permanent_failure' };
    if (m.to.includes('+fail') || m.to.endsWith('0000')) return { ok: false, retryable: true, error: 'sim_transient_failure' };
    await this.write({ ...m, provider: this.name });
    return { ok: true, providerMessageId: `sim_${m.deliveryId}`, status: 'sent' };
  }
}
