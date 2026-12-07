export const INCIDENT_STATUSES = ['accepted', 'queued', 'sent', 'delivered', 'acknowledged', 'coming', 'resolved', 'expired', 'suppressed'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

const RANK: Record<IncidentStatus, number> = { accepted: 0, queued: 1, sent: 2, delivered: 3, acknowledged: 4, coming: 5, resolved: 6, expired: 6, suppressed: 6 };
export const TERMINAL: IncidentStatus[] = ['resolved', 'expired', 'suppressed'];

/** Progress is monotonic: a late "sent" webhook can never move an acknowledged incident backwards. */
export function advance(current: IncidentStatus, next: IncidentStatus): IncidentStatus {
  if (TERMINAL.includes(current)) return current;
  if (next === 'resolved' || next === 'expired' || next === 'suppressed') return next;
  return RANK[next] > RANK[current] ? next : current;
}

export type PublicIncidentStatus = 'pending' | 'acknowledged' | 'coming' | 'resolved' | 'expired';

/**
 * What a reporter may see. Everything before the recipient acts collapses into "pending" so the reporter cannot
 * tell "no registered vehicle" from "registered but not yet seen" (anti-enumeration). Recipients, admins and
 * analytics see the full ladder.
 */
export function publicStatus(s: IncidentStatus): PublicIncidentStatus {
  switch (s) {
    case 'acknowledged': return 'acknowledged';
    case 'coming': return 'coming';
    case 'resolved': return 'resolved';
    case 'expired': return 'expired';
    default: return 'pending';
  }
}

export const PREDEFINED_RESPONSES = ['coming_now', 'five_minutes', 'cannot_move_now', 'not_my_vehicle', 'sorry_thanks'] as const;
export type PredefinedResponse = (typeof PREDEFINED_RESPONSES)[number];

export const ABUSE_REASONS = ['harassment', 'false_report', 'spam', 'impersonation', 'threat', 'other'] as const;
