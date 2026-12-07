import './_env';
import { getDb } from '../apps/web/src/server/db';
import { runRetention } from '../apps/web/src/server/privacy';
(async () => { const db = await getDb(); console.log(await runRetention(db)); await db.close(); })();
