import './_env';
import { getDb, migrate } from '../apps/web/src/server/db';
(async () => { process.env.AUTO_MIGRATE = 'false'; const db = await getDb(); const done = await migrate(db); const { syncReferenceData } = await import('../apps/web/src/server/reference'); await syncReferenceData(db); console.log(done.length ? `Applied: ${done.join(', ')}` : 'Database is up to date.'); await db.close(); })();
