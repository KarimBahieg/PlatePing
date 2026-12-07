import type { Db } from './db';
import { keyed } from './crypto';
import { tooMany } from './errors';

export interface Limit { limit: number; windowSec: number }

/** Count events in the window without recording one. */
export async function count(db: Db, bucket: string, key: string, windowSec: number): Promise<number> {
  const r = await db.one<{ n: number }>(
    `SELECT count(*)::int AS n FROM rate_limit_events WHERE bucket = $1 AND key_hash = $2 AND created_at > now() - make_interval(secs => $3)`,
    [bucket, keyed('rl', key), windowSec],
  );
  return r?.n ?? 0;
}

export async function record(db: Db, bucket: string, key: string) {
  await db.query('INSERT INTO rate_limit_events (bucket, key_hash) VALUES ($1, $2)', [bucket, keyed('rl', key)]);
}

/**
 * Sliding-window limiter backed by the database so limits hold across instances and restarts.
 * Returns false (and records nothing) when the limit is exceeded.
 */
export async function allow(db: Db, bucket: string, key: string, { limit, windowSec }: Limit): Promise<boolean> {
  return db.tx(async (t) => {
    await t.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${bucket}:${key}`]);
    if ((await count(t, bucket, key, windowSec)) >= limit) return false;
    await record(t, bucket, key);
    return true;
  });
}

export async function enforce(db: Db, bucket: string, key: string, lim: Limit) {
  if (!(await allow(db, bucket, key, lim))) throw tooMany(Math.min(lim.windowSec, 3600));
}

/** Server-side policy table. Every limit is enforced on the server; the client never sees or controls these. */
export const LIMITS = {
  reportDevice: { limit: 6, windowSec: 3600 } as Limit,
  reportDeviceDay: { limit: 12, windowSec: 86400 } as Limit,
  reportIp: { limit: 15, windowSec: 3600 } as Limit,
  reportUserDay: { limit: 25, windowSec: 86400 } as Limit,
  reportTargetPlateDay: { limit: 8, windowSec: 86400 } as Limit, // attempts per plate hash, matched or not (no oracle)
  reportSamePair: { limit: 1, windowSec: 900 } as Limit, // one alert per reporter+plate per 15 minutes
  /** distinct-plate probing: many different plates from one source looks like enumeration */
  reportDistinctPlatesIp: { limit: 8, windowSec: 3600 } as Limit,
  captchaAfter: 2, // anonymous reports per hour before CAPTCHA is required
  followUpPerIncident: 3,
  messagePerIncidentPerSide: 10,
  signIn: { limit: 10, windowSec: 900 } as Limit,
  signUp: { limit: 8, windowSec: 3600 } as Limit,
  otpSend: { limit: 5, windowSec: 3600 } as Limit,
  otpVerify: { limit: 10, windowSec: 900 } as Limit,
  contact: { limit: 5, windowSec: 3600 } as Limit,
  perTargetDelivered: 5, // alerts delivered to one vehicle per 24h, regardless of reporter
  duplicateWindowMin: 10,
};
