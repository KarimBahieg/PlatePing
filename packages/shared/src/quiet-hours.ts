export interface QuietHours {
  start: string | null; // "22:00"
  end: string | null; // "07:00"
  timezone: string;
}

function minutesOfDay(date: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}
const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };

/** True when `now` falls inside quiet hours (handles windows that wrap midnight). */
export function inQuietHours(q: QuietHours, now = new Date()): boolean {
  if (!q.start || !q.end || q.start === q.end) return false;
  const cur = minutesOfDay(now, q.timezone);
  const s = toMin(q.start), e = toMin(q.end);
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}

/** Whether an alert should be deferred. Safety-severity alerts bypass quiet hours only if the user enabled escalation. */
export function shouldDefer(q: QuietHours, opts: { severity: 'routine' | 'safety'; emergencyEscalation: boolean }, now = new Date()): boolean {
  if (!inQuietHours(q, now)) return false;
  if (opts.severity === 'safety' && opts.emergencyEscalation) return false;
  return true;
}

/** The next instant quiet hours end (used to schedule deferred delivery). */
export function quietHoursEnd(q: QuietHours, now = new Date()): Date {
  for (let i = 1; i <= 24 * 60; i++) {
    const t = new Date(now.getTime() + i * 60_000);
    if (!inQuietHours(q, t)) return t;
  }
  return now;
}
