import './_env';
import { getDb } from '../apps/web/src/server/db';
import { processPendingIncidents } from '../apps/web/src/server/incidents';
import { processDueDeliveries } from '../apps/web/src/server/delivery';
import { runRetention } from '../apps/web/src/server/privacy';
/** Standalone worker: matches incidents, sends/retries deliveries, runs retention hourly. Run several for throughput (SKIP LOCKED). */
(async () => {
  const db = await getDb();
  let lastRetention = 0;
  console.log('PlatePing worker started');
  for (;;) {
    try {
      const n = await processPendingIncidents(db);
      const d = await processDueDeliveries(db);
      if (n || d.attempted) console.log(new Date().toISOString(), { incidents: n, ...d });
      if (Date.now() - lastRetention > 3600_000) { console.log('retention', await runRetention(db)); lastRetention = Date.now(); }
    } catch (e) { console.error('worker error', e); }
    await new Promise((r) => setTimeout(r, 2000));
  }
})();
