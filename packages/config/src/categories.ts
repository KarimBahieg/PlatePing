import type { IncidentCategory } from './types';

export const INCIDENT_CATEGORIES: IncidentCategory[] = [
  { code: 'blocking', nameKey: 'cat.blocking', severity: 'routine', enabledByDefault: true, sortOrder: 1 },
  { code: 'lights', nameKey: 'cat.lights', severity: 'routine', enabledByDefault: false, sortOrder: 2 },
  { code: 'window', nameKey: 'cat.window', severity: 'routine', enabledByDefault: false, sortOrder: 3 },
  { code: 'alarm', nameKey: 'cat.alarm', severity: 'routine', enabledByDefault: false, sortOrder: 4 },
  { code: 'safety', nameKey: 'cat.safety', severity: 'safety', enabledByDefault: false, sortOrder: 5 },
  { code: 'other', nameKey: 'cat.other', severity: 'routine', enabledByDefault: false, sortOrder: 6 },
];

/** ENABLED_CATEGORIES="blocking,lights" overrides the defaults. */
export function enabledCategories(override?: string): IncidentCategory[] {
  if (override && override.trim()) {
    const set = new Set(override.split(',').map((s) => s.trim()));
    return INCIDENT_CATEGORIES.filter((c) => set.has(c.code));
  }
  return INCIDENT_CATEGORIES.filter((c) => c.enabledByDefault);
}

export function getCategory(code: string) {
  return INCIDENT_CATEGORIES.find((c) => c.code === code);
}
