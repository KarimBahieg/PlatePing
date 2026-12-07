export type VerificationMethod = 'registry' | 'document' | 'manual' | 'authorized_driver';

export interface PlateFormat {
  id: string;
  /** Tested against the NORMALIZED plate (uppercase Latin, ASCII digits, no separators). */
  pattern: string;
  /** Human description for help text. Never used for validation. */
  example: string;
  /** Segments used to build the display string: lengths of letter/digit groups, in order. */
  displayGroups?: Array<'letters' | 'digits'>;
}

export interface Jurisdiction {
  /** Stable composite-key prefix, e.g. "EG", "AE-DU", "US-CA". */
  code: string;
  countryCode: string; // ISO 3166-1 alpha-2 (or ZZ for the simulation-only demo jurisdiction)
  name: string;
  nameAr: string;
  /** Optional sub-regions a driver may select (governorate, emirate, state…). */
  regions?: Array<{ code: string; name: string; nameAr?: string }>;
  /** Map of non-Latin plate letters to the canonical Latin form used as the lookup key. */
  letterMap?: Record<string, string>;
  /** Characters that are removed during normalization in addition to whitespace and dashes. */
  stripExtra?: string;
  plateFormats: PlateFormat[];
  defaultLocale: 'en' | 'ar';
  timezone: string;
  phoneRegion: string; // ISO country code for phone parsing
  currency: string;
  verificationMethods: VerificationMethod[];
  /** Name of the registry provider adapter; null = none legally available / configured. */
  registryProvider: string | null;
  /**
   * Limited-verification mode: when no approved registry source exists, contact-verified vehicles may
   * receive alerts with restrictions. This is disclosed to reporters and recipients.
   */
  limitedVerification: { enabled: boolean; dailyCap: number; allowFreeText: boolean };
  featureFlags: { smsDelivery: boolean; pushDelivery: boolean; emailDelivery: boolean; businessDashboard: boolean };
  /** Evidence retention after a final decision, in days. */
  evidenceRetentionDays: number;
  /** Items that need qualified local legal review before launch in this jurisdiction. */
  legalReview: string[];
  simulationOnly?: boolean;
}

export interface IncidentCategory {
  code: string;
  nameKey: string;
  severity: 'routine' | 'safety';
  enabledByDefault: boolean;
  sortOrder: number;
}

export interface Plan {
  code: string;
  name: string;
  /** Prices are CONFIGURABLE PROPOSALS, not validated market prices. Minor units. */
  priceMonthly: number | null;
  currency: string;
  entitlements: {
    seats: number;
    fleetVehicles: number;
    incidentsPerMonth: number;
    premisesLinks: number;
    exportReports: boolean;
    apiAccess: boolean;
  };
}
