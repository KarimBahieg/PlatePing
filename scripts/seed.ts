import './_env';
import { getDb } from '../apps/web/src/server/db';
import { seedDemo } from '../apps/web/src/server/seed';
(async () => { const db = await getDb(); const r = await seedDemo(db); console.log(`Seeded fictional demo data.\n  password for every demo account: ${r.password}\n  admin TOTP secret (dev only): ${r.totpSecret}`); await db.close(); })();
