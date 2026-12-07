import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { appSecret } from './env';

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;

export const randomToken = (bytes = 24) => randomBytes(bytes).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
/** Keyed hash for rate-limit keys, device ids, plate hashes. Uses the app secret as pepper. */
export const keyed = (purpose: string, value: string) => createHmac('sha256', appSecret()).update(`${purpose}\0${value}`).digest('hex');
export const sessionHash = (token: string) => keyed('session', token);
export const otp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

const N = 16384, R = 8, P = 1;
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scrypt(pw, salt, 32, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64url')}$${h.toString('base64url')}`;
}
const DUMMY = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
/** Always performs one scrypt, so unknown accounts cost the same as wrong passwords. */
export async function verifyPassword(pw: string, stored: string | null | undefined): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = (stored || DUMMY).split('$');
  if (alg !== 'scrypt') return false;
  const h = await scrypt(pw, Buffer.from(salt, 'base64url'), 32, { N: Number(n), r: Number(r), p: Number(p) });
  const expected = Buffer.from(hash, 'base64url');
  return !!stored && expected.length === h.length && timingSafeEqual(h, expected);
}

function aesKey(purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', appSecret(), 'plateping', purpose, 32));
}
/** AES-256-GCM. Output: iv(12) | tag(16) | ciphertext. */
export function encrypt(purpose: string, data: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', aesKey(purpose), iv);
  const enc = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]);
}
export function decrypt(purpose: string, blob: Buffer): Buffer {
  const d = createDecipheriv('aes-256-gcm', aesKey(purpose), blob.subarray(0, 12));
  d.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
}
export const encryptString = (purpose: string, s: string) => encrypt(purpose, Buffer.from(s)).toString('base64');
export const decryptString = (purpose: string, s: string) => decrypt(purpose, Buffer.from(s, 'base64')).toString();

// --- TOTP (RFC 6238, SHA-1, 30s, 6 digits) -------------------------------------------------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(buf: Buffer): string {
  let bits = '', out = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out;
}
export function base32Decode(s: string): Buffer {
  let bits = '';
  for (const ch of s.replace(/=+$/, '').toUpperCase()) bits += B32.indexOf(ch).toString(2).padStart(5, '0');
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
export const newTotpSecret = () => base32Encode(randomBytes(20));
export function totp(secret: string, atMs = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / 30000)));
  const h = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const off = h[h.length - 1] & 0xf;
  const code = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(code % 1_000_000).padStart(6, '0');
}
export function verifyTotp(secret: string, code: string, atMs = Date.now()): boolean {
  for (const w of [-1, 0, 1]) if (totp(secret, atMs + w * 30000) === code) return true;
  return false;
}
