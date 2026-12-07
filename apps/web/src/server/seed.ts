import type { Db } from './db';
import { encryptString, hashPassword, sha256 } from './crypto';
import { getStorage } from './storage';
import { isSimulation } from './env';

/** Development-only credentials. Every record is FICTIONAL (reserved .test domain, jurisdiction "ZZ", plates DEMOnnn). */
export const DEV_PASSWORD = 'PlatePing!Demo2026';
export const DEV_TOTP_SECRET = 'JBSWY3DPEHPK3PXP'; // well-known example secret: dev admins only

export async function seedDemo(db: Db) {
  if (!isSimulation()) throw new Error('Refusing to seed demo data outside SIMULATION_MODE=true');
  const hash = await hashPassword(DEV_PASSWORD);
  const mfa = encryptString('mfa', DEV_TOTP_SECRET);
  const user = async (email: string, name: string, extra: { role?: string; phone?: string } = {}) => {
    const r = await db.one(
      `INSERT INTO users (email, email_verified_at, phone_e164, phone_verified_at, password_hash, display_name, admin_role, mfa_secret_enc, mfa_enabled_at)
       VALUES ($1, now(), $2, CASE WHEN $2::text IS NULL THEN NULL ELSE now() END, $3, $4, $5, $6, CASE WHEN $5::text IS NULL THEN NULL ELSE now() END)
       ON CONFLICT (lower(email)) WHERE email IS NOT NULL DO UPDATE SET display_name = EXCLUDED.display_name RETURNING id`,
      [email, extra.phone ?? null, hash, name, extra.role ?? null, extra.role ? mfa : null]);
    await db.query(`INSERT INTO notification_preferences (user_id, channels) VALUES ($1,$2) ON CONFLICT (user_id) WHERE vehicle_id IS NULL DO NOTHING`, [r!.id, JSON.stringify({ push: true, email: true, sms: !!extra.phone })]);
    return r!.id as string;
  };
  const roles: Array<[string, string, string]> = [
    ['admin@plateping.test', 'Dev Super Admin', 'super_admin'], ['reviewer@plateping.test', 'Dev Verification Reviewer', 'verification_reviewer'],
    ['safety@plateping.test', 'Dev Trust & Safety', 'trust_safety'], ['support@plateping.test', 'Dev Support Agent', 'support_agent'], ['analyst@plateping.test', 'Dev Analyst', 'analyst'],
  ];
  for (const [e, n, r] of roles) await user(e, n, { role: r });

  const sara = await user('sara@plateping.test', 'Sara (demo driver)', { phone: '+12025550143' });
  const omar = await user('omar@plateping.test', 'Omar (demo driver, limited)');
  const lina = await user('lina@plateping.test', 'Lina (demo claimant)');
  const youssef = await user('youssef@plateping.test', 'Youssef (demo leased car)');
  const reem = await user('reem@plateping.test', 'Reem (demo reporter)');
  const owner = await user('owner@palmcourt.test', 'Palm Court Owner');
  const other = await user('owner@harbormall.test', 'Harbor Mall Owner');

  const vehicle = async (uid: string, plate: string, status: string, relationship = 'owner', method: string | null = null) => {
    const r = await db.one(
      `INSERT INTO vehicles (owner_user_id, jurisdiction_code, plate_normalized, plate_display, relationship, verification_status, verification_method, verified_at, verification_expires_at)
       VALUES ($1,'ZZ',$2,$3,$4,$5,$6, CASE WHEN $5 = 'vehicle_verified' THEN now() END, CASE WHEN $5 = 'vehicle_verified' THEN now() + interval '365 days' END)
       ON CONFLICT (owner_user_id, jurisdiction_code, plate_normalized) WHERE deleted_at IS NULL AND owner_user_id IS NOT NULL DO UPDATE SET verification_status = EXCLUDED.verification_status RETURNING id`,
      [uid, plate, plate.replace('DEMO', 'DEMO '), relationship, status, method]);
    return r!.id as string;
  };
  await vehicle(sara, 'DEMO100', 'vehicle_verified', 'owner', 'registry');
  await vehicle(omar, 'DEMO200', 'contact_verified');
  const linaV = await vehicle(lina, 'DEMO300', 'evidence_submitted');
  const youV = await vehicle(youssef, 'DEMO400', 'evidence_submitted', 'leased');

  for (const [uid, vid, type, text] of [[lina, linaV, 'owner', 'Fictional registration statement for demo purposes.'], [youssef, youV, 'authorized_driver', 'Fictional lease authorization for demo purposes.']] as const) {
    const exists = await db.one('SELECT id FROM vehicle_claims WHERE vehicle_id = $1', [vid]);
    if (exists) continue;
    const c = await db.one(`INSERT INTO vehicle_claims (vehicle_id, claimant_user_id, claim_type, method) VALUES ($1,$2,$3,$4) RETURNING id`, [vid, uid, type, type === 'owner' ? 'document' : 'authorized_driver']);
    // Evidence files live in this machine's storage, so they are only created for local databases (a remote server could not read them).
    if (process.env.DATABASE_URL) continue;
    const stored = await getStorage().put(Buffer.from(text));
    await db.query(`INSERT INTO verification_evidence (claim_id, uploader_user_id, kind, storage_key, mime_type, size_bytes, sha256) VALUES ($1,$2,'other',$3,'text/plain',$4,$5)`, [c!.id, uid, stored.key, text.length, sha256(text)]);
  }
  await db.query(`INSERT INTO push_endpoints (user_id, platform, token) VALUES ($1,'android','ExponentPushToken[sim-sara-0001]') ON CONFLICT (token) DO NOTHING`, [sara]);

  const org = async (uid: string, name: string, slug: string, type: string, plan: string) => {
    const o = await db.one(`INSERT INTO organizations (name, slug, type) VALUES ($1,$2,$3) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [name, slug, type]);
    await db.query(`INSERT INTO organization_memberships (organization_id, user_id, role) VALUES ($1,$2,'owner') ON CONFLICT DO NOTHING`, [o!.id, uid]);
    if (!(await db.one('SELECT 1 x FROM organization_subscriptions WHERE organization_id = $1', [o!.id]))) await db.query(`INSERT INTO organization_subscriptions (organization_id, plan_code, status) VALUES ($1,$2,'active')`, [o!.id, plan]);
    return o!.id as string;
  };
  await org(owner, 'Palm Court Compound (demo)', 'palm-court-demo', 'compound', 'operator');
  await org(other, 'Harbor Mall (demo)', 'harbor-mall-demo', 'mall', 'community');
  await db.query(`UPDATE organizations SET settings = jsonb_set(settings, '{allowedCategories}', '["blocking","lights","window","alarm","safety","other"]') WHERE slug IN ('palm-court-demo','harbor-mall-demo')`);
  return { password: DEV_PASSWORD, totpSecret: DEV_TOTP_SECRET };
}
