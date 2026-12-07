import type { Jurisdiction } from '@plateping/config';

export const VERIFICATION_STATUSES = [
  'unverified',
  'contact_verified',
  'evidence_submitted',
  'under_review',
  'vehicle_verified',
  'rejected',
  'suspended',
  'expired',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/**
 * Allowed transitions. "contact_verified" means the ACCOUNT HOLDER's email/phone is verified.
 * It never means the vehicle association is verified — only "vehicle_verified" means that.
 */
const T: Record<VerificationStatus, VerificationStatus[]> = {
  unverified: ['contact_verified', 'suspended'],
  contact_verified: ['evidence_submitted', 'vehicle_verified', 'suspended', 'unverified'],
  evidence_submitted: ['under_review', 'rejected', 'suspended', 'contact_verified'],
  under_review: ['vehicle_verified', 'rejected', 'evidence_submitted', 'suspended'],
  vehicle_verified: ['expired', 'suspended', 'unverified'],
  rejected: ['evidence_submitted', 'contact_verified', 'suspended'],
  suspended: ['contact_verified', 'vehicle_verified', 'rejected'],
  expired: ['evidence_submitted', 'vehicle_verified', 'contact_verified', 'suspended'],
};

export function canTransition(from: VerificationStatus, to: VerificationStatus): boolean {
  return T[from]?.includes(to) ?? false;
}

export function assertTransition(from: VerificationStatus, to: VerificationStatus): void {
  if (!canTransition(from, to)) throw new Error(`Illegal verification transition ${from} → ${to}`);
}

export interface Eligibility {
  eligible: boolean;
  /** true when the vehicle is not independently verified (limited-verification mode). */
  restricted: boolean;
  reason?: string;
}

/** Whether a vehicle in `status` may receive notifications in `jurisdiction`. */
export function eligibility(status: VerificationStatus, j: Pick<Jurisdiction, 'limitedVerification'>, expiresAt?: Date | null, now = new Date()): Eligibility {
  if (status === 'vehicle_verified') {
    if (expiresAt && expiresAt.getTime() < now.getTime()) return { eligible: false, restricted: false, reason: 'expired' };
    return { eligible: true, restricted: false };
  }
  if (status === 'contact_verified' || status === 'evidence_submitted' || status === 'under_review') {
    if (j.limitedVerification.enabled) return { eligible: true, restricted: true };
    return { eligible: false, restricted: false, reason: 'verification_required' };
  }
  return { eligible: false, restricted: false, reason: status };
}

export const VERIFICATION_LABEL_KEYS: Record<VerificationStatus, string> = {
  unverified: 'ver.unverified',
  contact_verified: 'ver.contact_verified',
  evidence_submitted: 'ver.evidence_submitted',
  under_review: 'ver.under_review',
  vehicle_verified: 'ver.vehicle_verified',
  rejected: 'ver.rejected',
  suspended: 'ver.suspended',
  expired: 'ver.expired',
};
