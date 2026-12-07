import { preferencesSchema, appealSchema, pushEndpointSchema } from '@plateping/shared';
import type { z } from 'zod';
import type { Db } from './db';
import type { Session } from './auth';
import { audit } from './audit';
import { badRequest, notFound } from './errors';
import { ipHash } from './auth';

export interface PrefsView { vehicleId: string | null; inherited: boolean; channels: { push: boolean; email: boolean; sms: boolean }; quietStart: string | null; quietEnd: string | null; emergencyEscalation: boolean; language: string }

export async function getPreferences(db: Db, session: Session, vehicleId: string | null = null): Promise<PrefsView> {
  const own = vehicleId ? await db.one('SELECT * FROM notification_preferences WHERE user_id = $1 AND vehicle_id = $2', [session.user.id, vehicleId]) : null;
  const row = own ?? (await db.one('SELECT * FROM notification_preferences WHERE user_id = $1 AND vehicle_id IS NULL', [session.user.id]));
  return {
    vehicleId, inherited: !own && !!vehicleId,
    channels: row?.channels ?? { push: true, email: true, sms: false },
    quietStart: row?.quiet_start ?? null, quietEnd: row?.quiet_end ?? null,
    emergencyEscalation: row?.emergency_escalation ?? false, language: row?.language ?? session.user.locale,
  };
}

export async function savePreferences(db: Db, session: Session, input: z.infer<typeof preferencesSchema>, req?: Request) {
  const vehicleId = input.vehicleId ?? null;
  if (vehicleId) { const v = await db.one('SELECT 1 x FROM vehicles WHERE id = $1 AND owner_user_id = $2 AND deleted_at IS NULL', [vehicleId, session.user.id]); if (!v) throw notFound('vehicle_not_found'); }
  if (input.channels.sms) {
    if (!session.user.phoneVerified) throw badRequest('phone_not_verified', 'Verify your phone number before enabling SMS alerts');
    await db.query(`INSERT INTO consent_records (user_id, kind, version, granted, ip_hash) VALUES ($1,'sms_notifications','2026-10',true,$2)`, [session.user.id, req ? ipHash(req) : null]);
  }
  if (input.channels.email && !session.user.emailVerified) throw badRequest('email_not_verified', 'Verify your email before enabling email alerts');
  if (input.timezone) await db.query('UPDATE users SET timezone = $2 WHERE id = $1', [session.user.id, input.timezone]);
  const idx = vehicleId ? '(user_id, vehicle_id) WHERE vehicle_id IS NOT NULL' : '(user_id) WHERE vehicle_id IS NULL';
  await db.query(
    `INSERT INTO notification_preferences (user_id, vehicle_id, channels, quiet_start, quiet_end, emergency_escalation, language) VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT ${idx} DO UPDATE SET channels = EXCLUDED.channels, quiet_start = EXCLUDED.quiet_start, quiet_end = EXCLUDED.quiet_end, emergency_escalation = EXCLUDED.emergency_escalation, language = EXCLUDED.language, updated_at = now()`,
    [session.user.id, vehicleId, JSON.stringify(input.channels), input.quietStart ?? null, input.quietEnd ?? null, input.emergencyEscalation, input.language],
  );
  await db.query('UPDATE users SET locale = $2 WHERE id = $1', [session.user.id, input.language]);
}

export async function registerPush(db: Db, session: Session, input: z.infer<typeof pushEndpointSchema>) {
  // A token belongs to one account at a time: re-registering on a shared device moves it.
  await db.query(
    `INSERT INTO push_endpoints (user_id, platform, token) VALUES ($1,$2,$3) ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, revoked_at = NULL`,
    [session.user.id, input.platform, input.token],
  );
}
export async function revokePush(db: Db, session: Session, token: string) {
  await db.query('UPDATE push_endpoints SET revoked_at = now() WHERE token = $1 AND user_id = $2', [token, session.user.id]);
}

export async function submitAppeal(db: Db, session: Session | null, userId: string, input: z.infer<typeof appealSchema>) {
  const a = await db.one(`INSERT INTO appeals (user_id, kind, subject_id, message) VALUES ($1,$2,$3,$4) RETURNING id`, [userId, input.kind, input.subjectId ?? null, input.message]);
  await audit(db, { userId }, 'appeal.submit', { type: 'appeal', id: a!.id });
  return { id: a!.id };
}
