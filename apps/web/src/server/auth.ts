import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { signInSchema, signUpSchema, type AdminRole, can, type Permission } from '@plateping/shared';
import type { z } from 'zod';
import type { Db } from './db';
import { audit } from './audit';
import { decryptString, encryptString, hashPassword, keyed, newTotpSecret, otp, randomToken, sessionHash, sha256, verifyPassword, verifyTotp } from './crypto';
import { baseUrl, isProd } from './env';
import { badRequest, forbidden, HttpError, unauthorized } from './errors';
import { sendOtp } from './messaging';
import { enforce, LIMITS } from './ratelimit';

export const SESSION_COOKIE = 'pp_session';
const SESSION_DAYS = 14;
const ADMIN_SESSION_HOURS = 8;

export interface SessionUser {
  id: string; email: string | null; phone: string | null; displayName: string; locale: 'en' | 'ar'; timezone: string;
  emailVerified: boolean; phoneVerified: boolean; status: string; adminRole: AdminRole | null; mfaEnabled: boolean;
}
export interface Session { id: string; user: SessionUser; mfaPassed: boolean; token?: string }

export function normalizePhone(raw: string, region?: string): string | null {
  const p = parsePhoneNumberFromString(raw, (region as CountryCode | undefined) ?? undefined);
  return p && p.isValid() ? p.number : null;
}

export function ipOf(req: Request): string {
  return (req.headers.get('x-forwarded-for')?.split(',')[0] ?? req.headers.get('x-real-ip') ?? '0.0.0.0').trim();
}
export const ipHash = (req: Request) => keyed('ip', ipOf(req));

export function parseCookies(req: Request): Record<string, string> {
  const h = req.headers.get('cookie') ?? '';
  return Object.fromEntries(h.split(';').map((c) => c.trim()).filter(Boolean).map((c) => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
}

export function cookieHeader(name: string, value: string, maxAgeSec: number): string {
  const secure = baseUrl().startsWith('https') || isProd() ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

const rowToUser = (r: any): SessionUser => ({
  id: r.id, email: r.email, phone: r.phone_e164, displayName: r.display_name, locale: r.locale, timezone: r.timezone,
  emailVerified: !!r.email_verified_at, phoneVerified: !!r.phone_verified_at, status: r.status, adminRole: r.admin_role, mfaEnabled: !!r.mfa_enabled_at,
});

/** Cookie (browser) or `Authorization: Bearer` (mobile). Returns null for anonymous callers. */
export async function getSession(db: Db, req: Request): Promise<Session | null> {
  const bearer = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  const token = bearer ?? parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const r = await db.one(
    `SELECT s.id AS sid, s.mfa_passed, s.last_seen_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.status = 'active' AND u.deleted_at IS NULL`,
    [sessionHash(token)],
  );
  if (!r) return null;
  if (Date.now() - new Date(r.last_seen_at).getTime() > 60_000) await db.query('UPDATE sessions SET last_seen_at = now() WHERE id = $1', [r.sid]);
  return { id: r.sid, user: rowToUser(r), mfaPassed: r.mfa_passed, token };
}

export async function requireUser(db: Db, req: Request): Promise<Session> {
  const s = await getSession(db, req);
  if (!s) throw unauthorized();
  return s;
}

/** Admin gate: valid session + role holding `perm` + MFA completed in THIS session. */
export async function requireAdmin(db: Db, req: Request, perm: Permission): Promise<Session> {
  const s = await requireUser(db, req);
  if (!s.user.adminRole) throw forbidden();
  if (!s.user.mfaEnabled || !s.mfaPassed) throw new HttpError(403, 'mfa_required', 'Multi-factor authentication is required for administrative access');
  if (!can(s.user.adminRole, perm)) throw forbidden();
  return s;
}

async function createSession(db: Db, userId: string, req: Request | null, mfaPassed: boolean, adminRole: string | null) {
  const token = randomToken(32);
  const ttl = adminRole ? ADMIN_SESSION_HOURS * 3600 : SESSION_DAYS * 86400;
  await db.query(
    `INSERT INTO sessions (user_id, token_hash, ip_hash, user_agent, mfa_passed, expires_at) VALUES ($1,$2,$3,$4,$5, now() + make_interval(secs => $6))`,
    [userId, sessionHash(token), req ? ipHash(req) : null, req?.headers.get('user-agent')?.slice(0, 200) ?? null, mfaPassed, ttl],
  );
  return { token, maxAge: ttl };
}

async function issueOtp(db: Db, userId: string, channel: 'email' | 'phone', destination: string, locale: 'en' | 'ar', purpose: 'verify' | 'reset' = 'verify') {
  const code = otp();
  await db.query('UPDATE contact_verifications SET consumed_at = now() WHERE user_id = $1 AND channel = $2 AND purpose = $3 AND consumed_at IS NULL', [userId, channel, purpose]);
  await db.query(`INSERT INTO contact_verifications (user_id, channel, destination, code_hash, purpose, expires_at) VALUES ($1,$2,$3,$4,$5, now() + interval '10 minutes')`, [userId, channel, destination, sha256(`${userId}:${code}`), purpose]);
  await sendOtp(db, channel, destination, code, locale, purpose);
}

/**
 * Sign-up never reveals whether an email/phone already has an account: the response is identical, and an existing
 * account holder gets a notice instead of a code. The caller proves control of the contact by entering the code.
 */
export async function signUp(db: Db, req: Request, input: z.infer<typeof signUpSchema>, region?: string) {
  await enforce(db, 'signup_ip', ipOf(req), LIMITS.signUp);
  const email = input.email ?? null;
  const phone = input.phone ? normalizePhone(input.phone, region) : null;
  if (input.phone && !phone) throw badRequest('invalid_phone', 'Enter the phone number with its country code');
  const existing = await db.one('SELECT id, email_verified_at, phone_verified_at FROM users WHERE (lower(email) = $1) OR (phone_e164 = $2)', [email, phone]);
  if (existing) {
    // Same response; tell the real owner out-of-band instead of leaking existence to the requester.
    if (email) await sendNotice(db, 'email', email, input.locale);
    return { status: 'verification_sent' as const };
  }
  const hash = await hashPassword(input.password);
  const user = await db.tx(async (t) => {
    const u = await t.one<{ id: string }>(
      `INSERT INTO users (email, phone_e164, password_hash, display_name, locale) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [email, phone, hash, input.displayName, input.locale],
    );
    await t.query(`INSERT INTO user_identities (user_id, provider, provider_subject) VALUES ($1,'password',$2)`, [u!.id, email ?? phone]);
    const ih = ipHash(req);
    await t.query(`INSERT INTO consent_records (user_id, kind, version, granted, ip_hash) VALUES ($1,'terms','2026-10',true,$2), ($1,'privacy','2026-10',true,$2)`, [u!.id, ih]);
    if (input.smsConsent) await t.query(`INSERT INTO consent_records (user_id, kind, version, granted, ip_hash) VALUES ($1,'sms_notifications','2026-10',true,$2)`, [u!.id, ih]);
    await t.query(`INSERT INTO notification_preferences (user_id, channels, language) VALUES ($1,$2,$3)`, [u!.id, JSON.stringify({ push: true, email: !!email, sms: !!phone && input.smsConsent }), input.locale]);
    return u!;
  });
  // A provider outage must not change the response (and so must not leak anything): the person can request a new code.
  try {
    if (email) await issueOtp(db, user.id, 'email', email, input.locale);
    else await issueOtp(db, user.id, 'phone', phone!, input.locale);
  } catch (e) { console.error('[signup] verification code could not be sent', e instanceof Error ? e.message : e); }
  await audit(db, { userId: user.id, ipHash: ipHash(req) }, 'user.signup', { type: 'user', id: user.id });
  return { status: 'verification_sent' as const };
}

async function sendNotice(db: Db, channel: 'email', to: string, locale: 'en' | 'ar') {
  const { buildRegistry } = await import('./messaging');
  await buildRegistry(db).send({
    deliveryId: `notice_${Date.now()}`, channel, to, locale,
    title: locale === 'ar' ? 'محاولة تسجيل في PlatePing' : 'Someone tried to create a PlatePing account with this email',
    body: locale === 'ar' ? 'لديك حساب بالفعل. إذا لم تكن أنت، تجاهل هذه الرسالة.' : 'You already have an account. If this was not you, ignore this message. If it was, sign in or reset your password.',
    deepLink: `${baseUrl()}/sign-in`,
  });
}

/** Public: proves control of the contact with a code, marks contact verified and signs the person in. */
export async function verifyContactPublic(db: Db, req: Request, identifier: string, code: string, region?: string) {
  await enforce(db, 'otp_verify_ip', ipOf(req), LIMITS.otpVerify);
  const id = identifier.trim().toLowerCase();
  const phone = id.includes('@') ? null : normalizePhone(identifier, region);
  const user = await db.one('SELECT * FROM users WHERE (lower(email) = $1 AND $1 <> \'\') OR (phone_e164 = $2)', [id.includes('@') ? id : '', phone]);
  const fail = () => new HttpError(400, 'invalid_code', 'That code is incorrect or has expired');
  if (!user) throw fail();
  await enforce(db, 'otp_verify_user', user.id, LIMITS.otpVerify);
  const channel = id.includes('@') ? 'email' : 'phone';
  const ok = await consumeOtp(db, user.id, channel, code);
  if (!ok) throw fail();
  return finishSignIn(db, req, user);
}

async function consumeOtp(db: Db, userId: string, channel: 'email' | 'phone', code: string, purpose: 'verify' | 'reset' = 'verify'): Promise<boolean> {
  return db.tx(async (t) => {
    const v = await t.one(`SELECT * FROM contact_verifications WHERE user_id=$1 AND channel=$2 AND purpose=$3 AND consumed_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1 FOR UPDATE`, [userId, channel, purpose]);
    if (!v || v.attempts >= 5) return false;
    if (v.code_hash !== sha256(`${userId}:${code}`)) { await t.query('UPDATE contact_verifications SET attempts = attempts + 1 WHERE id = $1', [v.id]); return false; }
    await t.query('UPDATE contact_verifications SET consumed_at = now() WHERE id = $1', [v.id]);
    if (purpose === 'reset') return true; // a reset code proves control of the contact but does not change verification state
    await t.query(`UPDATE users SET ${channel === 'email' ? 'email_verified_at' : 'phone_verified_at'} = now(), updated_at = now() WHERE id = $1`, [userId]);
    // Contact verification advances vehicles from "unverified" to "contact_verified" — and no further.
    await t.query(`UPDATE vehicles SET verification_status = 'contact_verified', updated_at = now() WHERE owner_user_id = $1 AND verification_status = 'unverified' AND deleted_at IS NULL`, [userId]);
    return true;
  });
}

async function finishSignIn(db: Db, req: Request, user: any, mfaPassed = false) {
  if (user.admin_role && !mfaPassed) {
    // Admin sessions start without MFA; elevated access requires completing TOTP.
  }
  const s = await createSession(db, user.id, req, mfaPassed, user.admin_role);
  await db.query('UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = $1', [user.id]);
  return { ...s, user: rowToUser(user) };
}

export async function signIn(db: Db, req: Request, input: z.infer<typeof signInSchema>, region?: string) {
  await enforce(db, 'signin_ip', ipOf(req), LIMITS.signIn);
  const id = input.identifier.trim().toLowerCase();
  const phone = id.includes('@') ? null : normalizePhone(input.identifier, region);
  await enforce(db, 'signin_id', id, LIMITS.signIn);
  const user = await db.one(`SELECT * FROM users WHERE ((lower(email) = $1) OR (phone_e164 = $2)) AND deleted_at IS NULL`, [id, phone]);
  const pwOk = await verifyPassword(input.password, user?.password_hash); // constant work whether or not the user exists
  const bad = () => new HttpError(401, 'invalid_credentials', 'Incorrect email/phone or password');
  if (!user) throw bad();
  if (user.locked_until && new Date(user.locked_until) > new Date()) throw new HttpError(429, 'account_locked', 'Too many attempts. Try again later.');
  if (!pwOk) {
    const n = user.failed_login_count + 1;
    await db.query(`UPDATE users SET failed_login_count = $2, locked_until = CASE WHEN $2 >= 10 THEN now() + interval '15 minutes' ELSE NULL END WHERE id = $1`, [user.id, n]);
    throw bad();
  }
  if (user.status === 'suspended') throw new HttpError(403, 'account_suspended', 'This account is suspended. You can submit an appeal.');
  if (user.status !== 'active') throw bad();
  const verified = !!user.email_verified_at || !!user.phone_verified_at;
  if (!verified) {
    const ch = user.email ? 'email' : 'phone';
    await enforce(db, 'otp_send', user.id, LIMITS.otpSend);
    await issueOtp(db, user.id, ch, user.email ?? user.phone_e164, user.locale);
    throw new HttpError(403, 'verification_required', 'Verify your contact details to continue');
  }
  let mfaPassed = false;
  if (user.mfa_enabled_at) {
    if (!input.totp) throw new HttpError(401, 'mfa_required', 'Enter your authentication code');
    if (!verifyTotp(decryptString('mfa', user.mfa_secret_enc), input.totp)) throw new HttpError(401, 'invalid_credentials', 'Incorrect authentication code');
    mfaPassed = true;
  }
  const out = await finishSignIn(db, req, user, mfaPassed);
  await audit(db, { userId: user.id, role: user.admin_role, ipHash: ipHash(req) }, 'user.signin', { type: 'user', id: user.id });
  return out;
}

export async function signOut(db: Db, session: Session) {
  await db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [session.id]);
}

export async function resendOtp(db: Db, session: Session, channel: 'email' | 'phone') {
  await enforce(db, 'otp_send', session.user.id, LIMITS.otpSend);
  const dest = channel === 'email' ? session.user.email : session.user.phone;
  if (!dest) throw badRequest('no_contact');
  await issueOtp(db, session.user.id, channel, dest, session.user.locale);
}

export async function verifyContactAuthed(db: Db, session: Session, channel: 'email' | 'phone', code: string) {
  await enforce(db, 'otp_verify_user', session.user.id, LIMITS.otpVerify);
  if (!(await consumeOtp(db, session.user.id, channel, code))) throw new HttpError(400, 'invalid_code', 'That code is incorrect or has expired');
}

export async function addPhone(db: Db, session: Session, phoneRaw: string, region?: string) {
  const phone = normalizePhone(phoneRaw, region);
  if (!phone) throw badRequest('invalid_phone');
  const taken = await db.one('SELECT id FROM users WHERE phone_e164 = $1 AND id <> $2', [phone, session.user.id]);
  if (!taken) await db.query('UPDATE users SET phone_e164 = $2, phone_verified_at = NULL WHERE id = $1', [session.user.id, phone]);
  // identical response either way — do not reveal that the number belongs to someone else
  if (!taken) await issueOtp(db, session.user.id, 'phone', phone, session.user.locale);
}

// --- MFA (required for privileged roles) -------------------------------------------------------------------
export async function beginMfaEnrollment(db: Db, session: Session) {
  if (!session.user.adminRole) throw forbidden();
  if (session.user.mfaEnabled) throw badRequest('mfa_already_enabled');
  const secret = newTotpSecret();
  await db.query('UPDATE users SET mfa_secret_enc = $2 WHERE id = $1', [session.user.id, encryptString('mfa', secret)]);
  return { secret, uri: `otpauth://totp/PlatePing:${encodeURIComponent(session.user.email ?? session.user.id)}?secret=${secret}&issuer=PlatePing` };
}
export async function confirmMfaEnrollment(db: Db, session: Session, code: string) {
  const u = await db.one('SELECT mfa_secret_enc, mfa_enabled_at FROM users WHERE id = $1', [session.user.id]);
  if (!u?.mfa_secret_enc || u.mfa_enabled_at) throw badRequest('mfa_not_pending');
  if (!verifyTotp(decryptString('mfa', u.mfa_secret_enc), code)) throw new HttpError(400, 'invalid_code', 'Incorrect code');
  await db.query('UPDATE users SET mfa_enabled_at = now() WHERE id = $1', [session.user.id]);
  await db.query('UPDATE sessions SET mfa_passed = true WHERE id = $1', [session.id]);
  await audit(db, { userId: session.user.id, role: session.user.adminRole }, 'admin.mfa_enabled', { type: 'user', id: session.user.id });
}

/** Password check without creating a session (used by appeals from suspended accounts and by sensitive re-auth). */
export async function checkCredentials(db: Db, req: Request, identifier: string, password: string, region?: string) {
  await enforce(db, 'signin_ip', ipOf(req), LIMITS.signIn);
  const id = identifier.trim().toLowerCase();
  const phone = id.includes('@') ? null : normalizePhone(identifier, region);
  const user = await db.one(`SELECT * FROM users WHERE ((lower(email) = $1) OR (phone_e164 = $2)) AND deleted_at IS NULL`, [id, phone]);
  const ok = await verifyPassword(password, user?.password_hash);
  if (!user || !ok) throw new HttpError(401, 'invalid_credentials', 'Incorrect email/phone or password');
  return user as { id: string; status: string };
}

// --- account recovery -----------------------------------------------------------------------------------------
const lookupByIdentifier = async (db: Db, identifier: string, region?: string) => {
  const id = identifier.trim().toLowerCase();
  const phone = id.includes('@') ? null : normalizePhone(identifier, region);
  return db.one(`SELECT * FROM users WHERE ((lower(email) = $1 AND $1 <> '') OR phone_e164 = $2) AND status = 'active' AND deleted_at IS NULL`, [id.includes('@') ? id : '', phone]);
};

/** Always answers the same way. A code is sent only when an active account with a verified contact exists. */
export async function requestPasswordReset(db: Db, req: Request, identifier: string, region?: string) {
  await enforce(db, 'reset_ip', ipOf(req), LIMITS.otpSend);
  await enforce(db, 'reset_id', identifier.trim().toLowerCase(), LIMITS.otpSend);
  const u = await lookupByIdentifier(db, identifier, region);
  if (u) {
    const viaEmail = identifier.includes('@');
    const ok = viaEmail ? !!u.email_verified_at : !!u.phone_verified_at;
    if (ok) {
      try { await issueOtp(db, u.id, viaEmail ? 'email' : 'phone', viaEmail ? u.email : u.phone_e164, u.locale, 'reset'); }
      catch (e) { console.error('[reset] code could not be sent', e instanceof Error ? e.message : e); }
      await audit(db, { userId: u.id, ipHash: ipHash(req) }, 'user.password_reset_requested', { type: 'user', id: u.id });
    }
  }
  return { status: 'reset_requested' as const };
}

export async function resetPassword(db: Db, req: Request, identifier: string, code: string, newPassword: string, region?: string) {
  await enforce(db, 'reset_verify_ip', ipOf(req), LIMITS.otpVerify);
  const fail = () => new HttpError(400, 'invalid_code', 'That code is incorrect or has expired');
  const u = await lookupByIdentifier(db, identifier, region);
  if (!u) throw fail();
  await enforce(db, 'reset_verify_user', u.id, LIMITS.otpVerify);
  const ch = identifier.includes('@') ? 'email' : 'phone';
  if (!(await consumeOtp(db, u.id, ch, code, 'reset'))) throw fail();
  const hash = await hashPassword(newPassword);
  await db.tx(async (t) => {
    await t.query('UPDATE users SET password_hash = $2, failed_login_count = 0, locked_until = NULL, updated_at = now() WHERE id = $1', [u.id, hash]);
    await t.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [u.id]); // everyone signed in is signed out
    await audit(t, { userId: u.id, ipHash: ipHash(req) }, 'user.password_reset', { type: 'user', id: u.id });
  });
}

export async function changePassword(db: Db, req: Request, session: Session, current: string, next: string) {
  await enforce(db, 'pwchange_user', session.user.id, LIMITS.signIn);
  const u = await db.one('SELECT password_hash FROM users WHERE id = $1', [session.user.id]);
  if (!(await verifyPassword(current, u?.password_hash))) throw new HttpError(403, 'invalid_credentials', 'Your current password is incorrect');
  const hash = await hashPassword(next);
  await db.tx(async (t) => {
    await t.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [session.user.id, hash]);
    await t.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL', [session.user.id, session.id]);
    await audit(t, { userId: session.user.id, ipHash: ipHash(req) }, 'user.password_changed', { type: 'user', id: session.user.id });
  });
}

export async function listSessions(db: Db, session: Session) {
  const rows = await db.query(`SELECT id, created_at, last_seen_at, user_agent FROM sessions WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now() ORDER BY last_seen_at DESC`, [session.user.id]);
  return rows.map((r: any) => ({ id: r.id, createdAt: r.created_at, lastSeenAt: r.last_seen_at, device: (r.user_agent ?? 'Unknown device').slice(0, 80), current: r.id === session.id }));
}
export async function revokeSession(db: Db, session: Session, id: string) {
  await db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2', [id, session.user.id]);
}
export async function revokeOtherSessions(db: Db, session: Session) {
  await db.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL', [session.user.id, session.id]);
}
export async function updateProfile(db: Db, session: Session, p: { displayName?: string; locale?: 'en' | 'ar'; timezone?: string }) {
  if (p.timezone) { try { new Intl.DateTimeFormat('en', { timeZone: p.timezone }); } catch { throw badRequest('invalid_timezone'); } }
  await db.query('UPDATE users SET display_name = COALESCE($2, display_name), locale = COALESCE($3, locale), timezone = COALESCE($4, timezone), updated_at = now() WHERE id = $1', [session.user.id, p.displayName ?? null, p.locale ?? null, p.timezone ?? null]);
}
