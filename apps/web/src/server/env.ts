/** All configuration is read lazily so tests can change process.env. Secrets never reach client bundles. */
const DEV_SECRET = 'dev-only-secret-do-not-use-in-production-0123456789';

export const isSimulation = () => process.env.SIMULATION_MODE === 'true';
export const isProd = () => process.env.NODE_ENV === 'production';
export const baseUrl = () => process.env.BASE_URL ?? 'http://localhost:3000';

export function appSecret(): string {
  const s = process.env.APP_SECRET;
  if (s && s.length >= 32) return s;
  if (isProd() && !isSimulation()) throw new Error('APP_SECRET (>=32 chars) is required in production');
  return DEV_SECRET;
}

/** Refuses to boot a production deployment that still carries simulation or development defaults. */
export function assertProductionSafe() {
  if (!isProd()) return;
  if (isSimulation()) return; // explicit, visible simulation deployment (e.g. a public demo) — banner is shown in the UI
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required in production');
  appSecret();
}

export const enabledCategoriesEnv = () => process.env.ENABLED_CATEGORIES;
export const evidenceDir = () => process.env.EVIDENCE_DIR ?? '.data/evidence';
export const webhookSecret = (provider: string) =>
  process.env[`WEBHOOK_SECRET_${provider.toUpperCase()}`] ?? (isSimulation() ? `${appSecret()}:webhook:${provider}` : '');
export const cronSecret = () => process.env.CRON_SECRET || (isSimulation() ? 'dev-cron' : '');
export const requireVerifiedForSms = () => true;

/** Optional gate for the simulation outbox on a public demo: set DEV_OUTBOX_KEY and open /dev/outbox?key=… (otherwise it is open in simulation mode). */
export const outboxKeyOk = (given: string | null | undefined) => { const k = process.env.DEV_OUTBOX_KEY; return !k || given === k; };
