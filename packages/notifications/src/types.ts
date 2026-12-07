export type Channel = 'push' | 'email' | 'sms';

export interface OutboundMessage {
  deliveryId: string;
  channel: Channel;
  /** email address, E.164 number or push token. */
  to: string;
  title: string;
  body: string;
  /** Deep link into the authenticated alert screen. Contains no personal data. */
  deepLink: string;
  locale: 'en' | 'ar';
  meta?: Record<string, unknown>;
}

export type SendOutcome =
  | { ok: true; providerMessageId: string; status: 'sent' | 'delivered' }
  | { ok: false; retryable: boolean; error: string };

export interface NotificationProvider {
  readonly name: string;
  readonly channel: Channel;
  /** true for local simulation adapters; the app refuses to use them outside simulation mode. */
  readonly simulated: boolean;
  isConfigured(): boolean;
  send(msg: OutboundMessage): Promise<SendOutcome>;
}

export interface ProviderRegistryConfig {
  /** Ordered provider names per channel: first healthy provider wins, the rest are failovers. */
  order: Partial<Record<Channel, string[]>>;
}
