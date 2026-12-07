import Link from 'next/link';
import { Alert, Badge } from '@plateping/ui';
import { requireAdminPage } from '@/lib/session';
import { productMetrics } from '@/server/analytics';
import { health } from '@/server/admin';
import { can } from '@plateping/shared';

const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const dur = (s: number | null) => (s == null ? '—' : s < 90 ? `${s}s` : `${Math.round(s / 60)} min`);
export default async function AdminHome({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { db, session } = await requireAdminPage('analytics:view');
  const m = await productMetrics(db, 30);
  const h = can(session.user.adminRole, 'system:health') ? await health(db) : null;
  const f = m.funnel;
  return (
    <>
      {(await searchParams).denied && <Alert tone="warning">Your role does not include that area.</Alert>}
      <h1 className="font-display text-h1 font-bold">Operations overview <span className="text-base font-normal text-slate-500">(last {m.windowDays} days)</span></h1>
      <section className="rounded-xl bg-white p-6 ring-1 ring-slate-200">
        <p className="text-sm text-slate-600">Principal metric — eligible, legitimate incidents resolved through PlatePing</p>
        {m.principalMetricResolutionRate == null ? <p className="mt-2 text-lg text-slate-400">No data yet — it appears after the first matched incident.</p> : <p className="mt-1 font-display text-5xl font-extrabold text-brand-light">{pct(m.principalMetricResolutionRate)}</p>}
      </section>
      <section aria-label="Funnel"><h2 className="mb-3 font-display text-h3 font-semibold">Notification funnel</h2>
        <ol className="grid gap-px overflow-hidden rounded-xl bg-slate-200 sm:grid-cols-7">{([['Reports', f.reports], ['Matched', f.matched], ['Sent', f.sentOrBeyond], ['Delivered', f.deliveredOrBeyond], ['Opened', f.opened], ['Acknowledged', f.acknowledged], ['Resolved', f.resolved]] as const).map(([l, n]) => <li key={l} className="bg-white p-4"><p className="font-display text-2xl font-bold">{n}</p><p className="text-sm text-slate-600">{l}</p></li>)}</ol>
        <p className="mt-2 text-sm text-slate-500">Sent, delivered, opened, acknowledged and resolved are counted separately.</p></section>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {([['Registration conversion', pct(m.registrationConversion)], ['Vehicle verification completion', pct(m.verificationCompletion)], ['Plate match rate', pct(m.plateMatchRate)], ['Median time to acknowledge', dur(m.medianSecondsToAcknowledge)], ['Median time to resolve', dur(m.medianSecondsToResolve)], ['Abuse-report rate', pct(m.abuseReportRate)], ['False-positive restriction rate', pct(m.falsePositiveRestrictionRate)], ['Cost / delivered notification (assumed)', m.costPerDeliveredNotificationUsd == null ? '—' : `$${m.costPerDeliveredNotificationUsd.toFixed(4)}`], ['Business orgs (paid / total)', `${m.businessAdoption.onPaidPlan} / ${m.businessAdoption.organizations}`]] as const).map(([k, v]) => <div key={k} className="rounded-xl bg-white p-4 ring-1 ring-slate-200"><dt className="text-sm text-slate-600">{k}</dt><dd className="mt-1 font-display text-2xl font-bold">{v}</dd></div>)}
      </dl>
      <section><h2 className="mb-2 font-display text-h3 font-semibold">Delivery by channel</h2><ul className="text-sm">{m.deliveryRateByChannel.map((d) => <li key={d.channel}>{d.channel}: {d.sent} sent, {d.delivered} confirmed delivered ({pct(d.deliveredRate)}), {d.dead} failed permanently</li>)}{m.deliveryRateByChannel.length === 0 && <li className="text-slate-500">No deliveries yet.</li>}</ul></section>
      <section><h2 className="mb-2 font-display text-h3 font-semibold">Active vehicles by jurisdiction</h2><p className="text-sm">{m.activeVehiclesByJurisdiction.map((j) => `${j.jurisdiction}: ${j.vehicles}`).join(' · ') || '—'}</p></section>
      {h && <section aria-label="System health"><h2 className="mb-2 font-display text-h3 font-semibold">System health</h2>
        <ul className="space-y-1 text-sm"><li>Database: <Badge tone="success">ok</Badge> {h.database.latencyMs} ms</li><li>Deliveries due now: {h.queue.due} · dead (24h): {h.queue.dead24} · unprocessed incidents: {h.queue.unprocessed} · review backlog: {h.queue.review_backlog}</li>
          <li>Providers: {h.providers.map((p) => <Badge key={p.name} tone={p.usable ? 'success' : 'neutral'} className="me-1">{p.name}{p.simulated ? ' (sim)' : ''}: {p.usable ? 'usable' : p.configured ? 'disabled' : 'not configured'}</Badge>)}</li>
          <li>Mode: {h.simulationMode ? <Badge tone="warning">SIMULATION</Badge> : <Badge tone="success">production</Badge>}</li></ul></section>}
      <p className="text-sm text-slate-500">Cost figures use configurable assumptions, not contract prices. See <Link className="underline" href="/admin/deliveries">delivery monitor</Link>.</p>
    </>
  );
}
