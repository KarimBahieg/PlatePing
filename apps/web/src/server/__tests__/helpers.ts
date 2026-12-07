import { expect } from 'vitest';
import { createTestDb, setDbForTests, type Db } from '../db';
import { handle, setDefer } from '../router';
import { MemoryStorage, setStorageForTests } from '../storage';
import { seedDemo, DEV_PASSWORD, DEV_TOTP_SECRET } from '../seed';
import { processPendingIncidents } from '../incidents';
import { processDueDeliveries } from '../delivery';
import { totp } from '../crypto';

let ipCounter = 10;
export const nextIp = () => `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;

export interface Client { cookie: string; ip: string; device?: string; token?: string }
export interface Reply { status: number; json: any; headers: Headers; text: string }

export async function makeApp(opts: { seed?: boolean } = {}) {
  const db = await createTestDb();
  setDbForTests(db);
  setStorageForTests(new MemoryStorage());
  setDefer(() => {}); // tests drive background work explicitly
  if (opts.seed) await seedDemo(db);
  const call = async (method: string, path: string, body?: unknown, c: Partial<Client> & { headers?: Record<string, string>; raw?: BodyInit; origin?: string } = {}): Promise<Reply> => {
    const headers: Record<string, string> = { host: 'localhost:3000', 'x-forwarded-for': c.ip ?? '203.0.113.1', ...(c.headers ?? {}) };
    if (c.cookie) headers.cookie = c.cookie;
    if (c.token) headers.authorization = `Bearer ${c.token}`;
    if (c.cookie || method !== 'GET') headers.origin = c.origin ?? 'http://localhost:3000';
    if (c.device) headers['x-device-id'] = c.device;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await handle(new Request(`http://localhost:3000/api/v1${path}`, { method, headers, body: c.raw ?? (body !== undefined ? JSON.stringify(body) : undefined) }), db);
    const text = await res.text();
    let json: any = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, headers: res.headers, text };
  };
  const work = async () => { await processPendingIncidents(db); return processDueDeliveries(db); };
  const otpFor = async (to: string) => {
    const r = await db.one(`SELECT body FROM dev_outbox WHERE to_address = $1 ORDER BY id DESC LIMIT 1`, [to]);
    return /(\d{6})/.exec(r!.body)![1];
  };
  /** Sign up, read the code from the simulated outbox, verify, return an authenticated client. */
  const register = async (email: string, name = 'Test Person', ip = nextIp()): Promise<Client> => {
    const s = await call('POST', '/auth/sign-up', { email, password: 'correct-horse-battery', displayName: name, acceptTerms: true, locale: 'en' }, { ip });
    expect(s.status).toBe(202);
    const v = await call('POST', '/auth/verify-contact', { identifier: email, code: await otpFor(email), client: 'mobile' }, { ip });
    expect(v.status).toBe(200);
    return { cookie: `pp_session=${v.json.data.token}`, ip, token: undefined };
  };
  const signInSeed = async (email: string, withTotp = false, ip = nextIp()): Promise<Client> => {
    const r = await call('POST', '/auth/sign-in', { identifier: email, password: DEV_PASSWORD, ...(withTotp ? { totp: totp(DEV_TOTP_SECRET) } : {}), client: 'mobile' }, { ip });
    expect(r.status, JSON.stringify(r.json)).toBe(200);
    return { cookie: `pp_session=${r.json.data.token}`, ip };
  };
  const report = (plate: string, c: Partial<Client> & { category?: string; message?: string; jurisdiction?: string; headers?: Record<string, string> } = {}) =>
    call('POST', '/reports', { jurisdiction: c.jurisdiction ?? 'ZZ', plate, category: c.category ?? 'blocking', message: c.message, locale: 'en' }, { ip: c.ip ?? nextIp(), device: c.device ?? `dev${Math.random().toString(36).slice(2)}abcdefghijkl`, headers: c.headers, cookie: c.cookie });
  return { db, call, work, otpFor, register, signInSeed, report };
}
export type App = Awaited<ReturnType<typeof makeApp>>;
export { DEV_PASSWORD };
