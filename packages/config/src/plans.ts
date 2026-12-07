import type { Plan } from './types';

/**
 * Subscription plans live in configuration, not in code paths.
 * ALL PRICES ARE UNVALIDATED PROPOSALS (see docs/financial-assumptions.md). Minor currency units.
 */
export const PLANS: Plan[] = [
  { code: 'free', name: 'Free', priceMonthly: 0, currency: 'USD', entitlements: { seats: 1, fleetVehicles: 0, incidentsPerMonth: 0, premisesLinks: 0, exportReports: false, apiAccess: false } },
  { code: 'community', name: 'Community', priceMonthly: 4900, currency: 'USD', entitlements: { seats: 3, fleetVehicles: 25, incidentsPerMonth: 300, premisesLinks: 2, exportReports: false, apiAccess: false } },
  { code: 'operator', name: 'Operator', priceMonthly: 19900, currency: 'USD', entitlements: { seats: 15, fleetVehicles: 250, incidentsPerMonth: 3000, premisesLinks: 20, exportReports: true, apiAccess: false } },
  { code: 'enterprise', name: 'Enterprise', priceMonthly: null, currency: 'USD', entitlements: { seats: 500, fleetVehicles: 100000, incidentsPerMonth: 1000000, premisesLinks: 1000, exportReports: true, apiAccess: true } },
];

export function getPlan(code: string) {
  return PLANS.find((p) => p.code === code);
}
