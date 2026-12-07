import type { Db } from './db';
import { otpTemplate, resetTemplate, ProviderRegistry, SimulatedProvider, ResendEmailProvider, TwilioSmsProvider, ExpoPushProvider, type Channel } from '@plateping/notifications';
import { isSimulation } from './env';

/** Builds the provider registry for this process. Simulated adapters are only usable when SIMULATION_MODE=true. */
export function buildRegistry(db: Db): ProviderRegistry {
  const out = async (m: any) => {
    await db.query('INSERT INTO dev_outbox (channel, provider, to_address, subject, body, deep_link) VALUES ($1,$2,$3,$4,$5,$6)', [m.channel, m.provider, m.to, m.title, m.body, m.deepLink]);
  };
  const order: Record<Channel, string[]> = {
    email: (process.env.EMAIL_PROVIDERS ?? 'resend,sim-email').split(','),
    sms: (process.env.SMS_PROVIDERS ?? 'twilio,sim-sms').split(','),
    push: (process.env.PUSH_PROVIDERS ?? 'expo,sim-push').split(','),
  };
  return new ProviderRegistry(
    { order },
    [new ResendEmailProvider(), new TwilioSmsProvider(), new ExpoPushProvider(), new SimulatedProvider('sim-email', 'email', out), new SimulatedProvider('sim-sms', 'sms', out), new SimulatedProvider('sim-push', 'push', out)],
    { allowSimulated: isSimulation() },
  );
}

/** One-time codes are sent immediately through the same provider layer (no queue: the user is waiting). */
export async function sendOtp(db: Db, channel: 'email' | 'phone', to: string, code: string, locale: 'en' | 'ar', purpose: 'verify' | 'reset' = 'verify') {
  const t = purpose === 'reset' ? resetTemplate(locale, code) : otpTemplate(locale, code);
  const reg = buildRegistry(db);
  const res = await reg.send({ deliveryId: `otp_${Date.now()}`, channel: channel === 'phone' ? 'sms' : 'email', to, title: t.title, body: t.body, deepLink: '', locale });
  if (!res.ok) throw new Error(`otp_send_failed:${res.error}`);
}
