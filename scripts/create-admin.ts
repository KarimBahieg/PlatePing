import './_env';
import { getDb } from '../apps/web/src/server/db';
import { hashPassword } from '../apps/web/src/server/crypto';
import { ADMIN_ROLES } from '../packages/shared/src/permissions';

/**
 * Bootstrap a privileged account in any environment:
 *   ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='long unique passphrase' ADMIN_ROLE=super_admin npm run admin:create
 * The account has NO MFA yet: on first sign-in it can only reach /admin/mfa, where TOTP enrolment is mandatory.
 */
(async () => {
  const email = process.env.ADMIN_EMAIL, pw = process.env.ADMIN_PASSWORD, role = process.env.ADMIN_ROLE ?? 'super_admin';
  if (!email || !pw || pw.length < 14) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 14 chars)');
  if (!(ADMIN_ROLES as readonly string[]).includes(role)) throw new Error(`ADMIN_ROLE must be one of ${ADMIN_ROLES.join(', ')}`);
  const db = await getDb();
  await db.query(
    `INSERT INTO users (email, email_verified_at, password_hash, display_name, admin_role) VALUES ($1, now(), $2, $3, $4)
     ON CONFLICT (lower(email)) WHERE email IS NOT NULL DO UPDATE SET admin_role = EXCLUDED.admin_role, password_hash = EXCLUDED.password_hash`,
    [email.toLowerCase(), await hashPassword(pw), process.env.ADMIN_NAME ?? 'Administrator', role]);
  console.log(`Admin ${email} (${role}) ready. Sign in, then enrol MFA at /admin/mfa.`);
  await db.close();
})();
