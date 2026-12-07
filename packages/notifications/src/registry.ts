import type { Channel, NotificationProvider, OutboundMessage, ProviderRegistryConfig, SendOutcome } from './types';

/** Picks providers per channel in configured order and fails over when one is unconfigured or errors retryably. */
export class ProviderRegistry {
  private providers = new Map<string, NotificationProvider>();
  constructor(private cfg: ProviderRegistryConfig, providers: NotificationProvider[], private opts: { allowSimulated: boolean }) {
    for (const p of providers) this.providers.set(p.name, p);
  }

  candidates(channel: Channel): NotificationProvider[] {
    const names = this.cfg.order[channel] ?? [];
    return names
      .map((n) => this.providers.get(n))
      .filter((p): p is NotificationProvider => !!p && p.channel === channel && p.isConfigured() && (this.opts.allowSimulated || !p.simulated));
  }

  status() {
    return [...this.providers.values()].map((p) => ({ name: p.name, channel: p.channel, simulated: p.simulated, configured: p.isConfigured(), usable: p.isConfigured() && (this.opts.allowSimulated || !p.simulated) }));
  }

  async send(msg: OutboundMessage): Promise<SendOutcome & { provider?: string }> {
    const list = this.candidates(msg.channel);
    if (list.length === 0) return { ok: false, retryable: false, error: `no_provider_configured:${msg.channel}` };
    let last: SendOutcome = { ok: false, retryable: true, error: 'unknown' };
    for (const p of list) {
      try {
        const r = await p.send(msg);
        if (r.ok) return { ...r, provider: p.name };
        last = r;
        if (!r.retryable) return { ...r, provider: p.name };
      } catch (e) {
        last = { ok: false, retryable: true, error: e instanceof Error ? e.message : 'provider_exception' };
      }
    }
    return last; // every candidate failed retryably
  }
}
