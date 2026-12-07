import type { Db } from './db';

/** Cost assumptions per delivered notification, USD. ASSUMPTIONS — override with real contract prices. */
export const COST_ASSUMPTIONS_USD = { push: Number(process.env.COST_PUSH_USD ?? 0), email: Number(process.env.COST_EMAIL_USD ?? 0.0004), sms: Number(process.env.COST_SMS_USD ?? 0.045) };

/**
 * Privacy-conscious product metrics: all aggregates, no plate or person is read, and nothing is sent to third parties.
 * "Sent", "delivered", "opened", "acknowledged" and "resolved" are distinct counters.
 */
export async function productMetrics(db: Db, days = 30) {
  const w = `now() - make_interval(days => ${Math.max(1, Math.min(365, Math.floor(days)))})`;
  const one = async (sql: string) => (await db.one(sql)) as any;
  const users = await one(`SELECT count(*)::int total, count(*) FILTER (WHERE email_verified_at IS NOT NULL OR phone_verified_at IS NOT NULL)::int contact_verified FROM users WHERE created_at > ${w}`);
  const vehicles = await one(`SELECT count(*)::int total, count(*) FILTER (WHERE verification_status <> 'unverified')::int contact_verified_or_better, count(*) FILTER (WHERE verification_status = 'vehicle_verified')::int verified FROM vehicles WHERE created_at > ${w} AND deleted_at IS NULL`);
  const inc = await one(`
    SELECT count(*)::int total,
      count(*) FILTER (WHERE target_vehicle_id IS NOT NULL)::int matched,
      count(*) FILTER (WHERE target_vehicle_id IS NOT NULL AND suppress_reason IS NULL)::int eligible_delivered_path,
      count(*) FILTER (WHERE status IN ('sent','delivered','acknowledged','coming','resolved') OR acknowledged_at IS NOT NULL)::int sent_or_beyond,
      count(*) FILTER (WHERE status IN ('delivered','acknowledged','coming','resolved'))::int delivered_or_beyond,
      count(*) FILTER (WHERE acknowledged_at IS NOT NULL)::int acknowledged,
      count(*) FILTER (WHERE status = 'resolved')::int resolved,
      round(percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (acknowledged_at - created_at))) FILTER (WHERE acknowledged_at IS NOT NULL))::int AS median_ack_seconds,
      round(percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (resolved_at - created_at))) FILTER (WHERE resolved_at IS NOT NULL))::int AS median_resolve_seconds
    FROM incidents WHERE created_at > ${w}`);
  const opened = await one(`SELECT count(DISTINCT r.incident_id)::int n FROM incident_recipients r JOIN incidents i ON i.id = r.incident_id WHERE r.read_at IS NOT NULL AND i.created_at > ${w}`);
  const legit = await one(`SELECT count(*)::int n FROM incidents i WHERE i.created_at > ${w} AND i.target_vehicle_id IS NOT NULL AND i.suppress_reason IS NULL AND NOT EXISTS (SELECT 1 FROM abuse_reports a WHERE a.incident_id = i.id AND a.reason IN ('false_report','harassment','spam'))`);
  const legitResolved = await one(`SELECT count(*)::int n FROM incidents i WHERE i.created_at > ${w} AND i.status = 'resolved' AND i.target_vehicle_id IS NOT NULL AND i.suppress_reason IS NULL AND NOT EXISTS (SELECT 1 FROM abuse_reports a WHERE a.incident_id = i.id AND a.reason IN ('false_report','harassment','spam'))`);
  const abuse = await one(`SELECT count(*)::int n FROM abuse_reports WHERE created_at > ${w}`);
  const appeals = await one(`SELECT count(*) FILTER (WHERE status = 'overturned')::int overturned, count(*) FILTER (WHERE status <> 'open')::int decided FROM appeals WHERE created_at > ${w}`);
  const deliveries = await db.query(`SELECT channel, count(*) FILTER (WHERE status IN ('sent','delivered'))::int sent, count(*) FILTER (WHERE status = 'delivered')::int delivered, count(*) FILTER (WHERE status IN ('dead'))::int dead FROM notification_deliveries WHERE created_at > ${w} GROUP BY channel`);
  const byJ = await db.query(`SELECT jurisdiction_code j, count(*)::int n FROM vehicles WHERE deleted_at IS NULL AND notify_enabled AND verification_status IN ('vehicle_verified','contact_verified') GROUP BY 1 ORDER BY 2 DESC`);
  const orgs = await one(`SELECT count(*)::int total, count(*) FILTER (WHERE s.plan_code <> 'free')::int paid FROM organizations o LEFT JOIN organization_subscriptions s ON s.organization_id = o.id`);
  const ratio = (a: number, b: number) => (b > 0 ? a / b : null);
  const cost = deliveries.reduce((sum: number, d: any) => sum + d.sent * (COST_ASSUMPTIONS_USD as any)[d.channel], 0);
  const sentTotal = deliveries.reduce((s: number, d: any) => s + d.sent, 0);
  return {
    windowDays: days,
    registrationConversion: ratio(users.contact_verified, users.total),
    vehicleRegistrationCompletion: ratio(vehicles.contact_verified_or_better, vehicles.total),
    verificationCompletion: ratio(vehicles.verified, vehicles.total),
    plateMatchRate: ratio(inc.matched, inc.total),
    notificationAcceptanceRate: ratio(inc.eligible_delivered_path, inc.matched),
    funnel: { reports: inc.total, matched: inc.matched, sentOrBeyond: inc.sent_or_beyond, deliveredOrBeyond: inc.delivered_or_beyond, opened: opened.n, acknowledged: inc.acknowledged, resolved: inc.resolved },
    deliveryRateByChannel: deliveries.map((d: any) => ({ channel: d.channel, sent: d.sent, delivered: d.delivered, dead: d.dead, deliveredRate: ratio(d.delivered, d.sent) })),
    medianSecondsToAcknowledge: inc.median_ack_seconds,
    medianSecondsToResolve: inc.median_resolve_seconds,
    /** PRINCIPAL METRIC: share of eligible, legitimate incidents resolved through PlatePing. */
    principalMetricResolutionRate: ratio(legitResolved.n, legit.n),
    abuseReportRate: ratio(abuse.n, inc.total),
    falsePositiveRestrictionRate: ratio(appeals.overturned, appeals.decided),
    costPerDeliveredNotificationUsd: sentTotal ? cost / sentTotal : null,
    costAssumptions: COST_ASSUMPTIONS_USD,
    activeVehiclesByJurisdiction: byJ.map((r: any) => ({ jurisdiction: r.j, vehicles: r.n })),
    businessAdoption: { organizations: orgs.total, onPaidPlan: orgs.paid },
  };
}
