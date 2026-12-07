import { INCIDENT_CATEGORIES, JURISDICTIONS } from '@plateping/config';
import type { Db } from './db';
import { enabledCategoriesEnv } from './env';
import { enabledCategories } from '@plateping/config';

/** Syncs code-defined reference data into tables. Admin-toggled `enabled` flags are preserved. */
export async function syncReferenceData(db: Db) {
  for (const j of JURISDICTIONS) {
    await db.query(
      `INSERT INTO jurisdictions (code, country_code, name, enabled, feature_flags) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (code) DO UPDATE SET country_code = EXCLUDED.country_code, name = EXCLUDED.name, feature_flags = EXCLUDED.feature_flags, config_synced_at = now()`,
      [j.code, j.countryCode, j.name, true, JSON.stringify(j.featureFlags)],
    );
  }
  const enabled = new Set(enabledCategories(enabledCategoriesEnv()).map((c) => c.code));
  for (const c of INCIDENT_CATEGORIES) {
    await db.query(
      `INSERT INTO incident_categories (code, severity, enabled, sort_order) VALUES ($1,$2,$3,$4)
       ON CONFLICT (code) DO UPDATE SET severity = EXCLUDED.severity, sort_order = EXCLUDED.sort_order, enabled = EXCLUDED.enabled`,
      [c.code, c.severity, enabled.has(c.code), c.sortOrder],
    );
  }
}
