import { Badge, type Tone } from '@plateping/ui';
import type { VerificationStatus } from '@plateping/shared';

const TONE: Record<VerificationStatus, Tone> = { unverified: 'neutral', contact_verified: 'info', evidence_submitted: 'warning', under_review: 'warning', vehicle_verified: 'success', rejected: 'danger', suspended: 'danger', expired: 'warning' };
/** Contact verification and vehicle verification are visibly different states. */
export function VerificationBadge({ status, t }: { status: VerificationStatus; t: (k: string) => string }) {
  return <Badge tone={TONE[status]}>{t(`ver.${status}`)}</Badge>;
}
export const incidentTone = (s: string): Tone => (s === 'resolved' ? 'success' : s === 'expired' || s === 'suppressed' ? 'neutral' : s === 'coming' || s === 'acknowledged' ? 'info' : 'warning');
