import { notFound } from 'next/navigation';
import { Badge } from '@plateping/ui';
import { orgCan } from '@plateping/shared';
import { listJurisdictions, enabledCategories } from '@plateping/config';
import { DataTable } from '@/components/data-table';
import { FleetPanel, PlanPanel, PolicyPanel, TeamPanel } from '@/components/business-panels';
import { requireUserPage } from '@/lib/session';
import * as orgs from '@/server/orgs';
import { HttpError } from '@/server/errors';
import { enabledCategoriesEnv, isSimulation } from '@/server/env';
import { translate } from '@plateping/shared';

export default async function OrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, session } = await requireUserPage(`/business/${id}`);
  try {
    const { org, role } = await orgs.orgAccess(db, session, id);
    const [sub, metrics, incidents, fleet] = await Promise.all([orgs.subscription(db, session, id), orgs.orgMetrics(db, session, id), orgs.orgIncidents(db, session, id), orgs.listFleet(db, session, id)]);
    const members = orgCan(role, 'members:manage') ? await orgs.listMembers(db, session, id) : null;
    const audit = orgCan(role, 'audit:view') ? await orgs.orgAudit(db, session, id) : null;
    const cats = enabledCategories(enabledCategoriesEnv()).map((c) => ({ code: c.code, label: translate('en', c.nameKey) }));
    const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
    return (
      <>
        <div><h1 className="font-display text-h1 font-bold">{org.name}</h1><p className="text-slate-600">{org.type.replace('_', ' ')} · your role: <strong>{role}</strong> · plan: <strong>{sub.plan.name}</strong></p></div>
        <section className="rounded-xl bg-white p-5 ring-1 ring-slate-200"><h2 className="font-display text-h3 font-semibold">Premises report link</h2><p className="mt-1 text-sm text-slate-600">Print it, put it on a sign or share it with residents. Reports made here are attributed to your site.</p><a className="mt-2 inline-block break-all font-semibold text-electric underline" href={`/r/${org.slug}`}>{process.env.BASE_URL ?? 'http://localhost:3000'}/r/{org.slug}</a></section>
        <dl className="grid gap-4 sm:grid-cols-4">{([['Incidents (30 days)', metrics.total], ['Resolved', `${metrics.resolved} (${pct(metrics.resolutionRate)})`], ['Median time to resolve', metrics.medianResolveMinutes == null ? '—' : `${metrics.medianResolveMinutes} min`], ['Plan usage', `${sub.usage.incidents}/${sub.plan.entitlements.incidentsPerMonth} incidents`]] as const).map(([k, v]) => <div key={k} className="rounded-xl bg-white p-4 ring-1 ring-slate-200"><dt className="text-sm text-slate-600">{k}</dt><dd className="font-display text-2xl font-bold">{v}</dd></div>)}</dl>
        <section><h2 className="mb-3 font-display text-h2 font-bold">Incidents</h2><p className="mb-3 text-sm text-slate-500">Premises reports show only the reporter-visible status — an operator cannot learn whether a reported vehicle is registered. Plates are partially masked.</p>
          <DataTable rows={incidents} empty="No incidents yet." cols={[{ h: 'Source', c: (r) => r.source }, { h: 'Reason', c: (r) => translate('en', `cat.${r.category}`) }, { h: 'Plate', c: (r) => <span className="plate-text">{r.plate ?? '—'}</span> }, { h: 'Status', c: (r) => <Badge tone={r.status === 'resolved' ? 'success' : 'neutral'}>{r.status}</Badge> }, { h: 'Created', c: (r) => new Date(r.createdAt).toLocaleString() }, { h: 'Resolved', c: (r) => (r.resolvedAt ? new Date(r.resolvedAt).toLocaleString() : '—') }]} /></section>
        <section><h2 className="mb-3 font-display text-h2 font-bold">Fleet vehicles</h2><FleetPanel orgId={id} fleet={fleet} jurisdictions={listJurisdictions({ simulation: isSimulation() }).map((j) => ({ code: j.code, name: j.name }))} canManage={orgCan(role, 'fleet:manage')} />
          {Object.keys(metrics.fleetDeliveries).length > 0 && <p className="mt-3 text-sm text-slate-600">Fleet notification deliveries: {Object.entries(metrics.fleetDeliveries).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>}</section>
        {members && <section><h2 className="mb-3 font-display text-h2 font-bold">Team</h2><TeamPanel orgId={id} members={members} /></section>}
        {orgCan(role, 'policy:manage') && <section><h2 className="mb-3 font-display text-h2 font-bold">Notification policy</h2><PolicyPanel orgId={id} policy={org.settings} categories={cats} /></section>}
        {orgCan(role, 'billing:manage') && <section><h2 className="mb-3 font-display text-h2 font-bold">Subscription</h2><PlanPanel orgId={id} current={sub.plan.code} plans={sub.plans as any} simulation={isSimulation()} /></section>}
        {audit && <section><h2 className="mb-3 font-display text-h2 font-bold">Audit trail</h2><DataTable rows={audit} empty="No events." cols={[{ h: 'When', c: (r) => new Date(r.at).toLocaleString() }, { h: 'Who', c: (r) => r.actor ?? '—' }, { h: 'Action', c: (r) => <code>{r.action}</code> }]} /></section>}
      </>
    );
  } catch (e) { if (e instanceof HttpError) notFound(); throw e; }
}
