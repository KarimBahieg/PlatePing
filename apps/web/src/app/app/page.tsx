import Link from 'next/link';
import { ArrowRight, Bell, CheckCircle2, ChevronRight, Plus, Send } from 'lucide-react';
import { Badge, PlateBadge } from '@plateping/ui';
import { VerificationBadge, incidentTone } from '@/components/app-bits';
import { EmptyState, Panel, StatTile, timeAgo } from '@/components/app-ui';
import { InviteActions } from '@/components/account-actions';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { listVehicles, myInvites } from '@/server/vehicles';
import { inbox } from '@/server/incidents';

export const metadata = { title: 'Your dashboard' };
const STEP: Record<string, number> = { unverified: 0, contact_verified: 1, evidence_submitted: 2, under_review: 2, vehicle_verified: 3, rejected: 1, suspended: 0, expired: 1 };

export default async function AppHome() {
  const { db, session } = await requireUserPage('/app');
  const { t, locale } = await getT();
  const [vehicles, alerts, invites] = await Promise.all([listVehicles(db, session), inbox(db, session), myInvites(db, session)]);
  const u = session.user;
  const unread = alerts.filter((a) => a.unread).length;
  const open = alerts.filter((a) => !['resolved', 'expired', 'suppressed'].includes(a.status)).length;
  const verified = vehicles.filter((v) => v.verificationStatus === 'vehicle_verified').length;
  const tasks: Array<{ key: string; text: string; href: string }> = [];
  if (!(u.emailVerified || u.phoneVerified)) tasks.push({ key: 'contact', text: t('app.attention.contact'), href: '/app/account' });
  if (unread) tasks.push({ key: 'unread', text: t('app.attention.unread', { n: unread }), href: '/app/inbox' });
  for (const v of vehicles) if (!['vehicle_verified', 'evidence_submitted', 'under_review'].includes(v.verificationStatus) && v.verificationStatus !== 'unverified') tasks.push({ key: v.id, text: t('app.attention.vehicle', { plate: v.plate }), href: `/app/vehicles/${v.id}` });

  return (
    <div className="space-y-8">
      <section className="on-dark hero-glow relative isolate overflow-hidden rounded-3xl p-7 sm:p-10">
        <p className="text-sm font-medium text-violet-300">{t('app.home.welcome')}</p>
        <h1 className="mt-1 !text-[clamp(1.75rem,3.4vw,2.5rem)] font-display font-extrabold text-white">{t('app.home.hello', { name: u.displayName.split(' ')[0] })}</h1>
        <p className="mt-2 max-w-md text-slate-300">{t('app.home.sub')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/report" data-ping className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brand-gradient px-5 font-semibold text-white shadow-glow hover:brightness-110"><Send className="h-4 w-4" aria-hidden />{t('nav.report')}</Link>
          <Link href="/app/vehicles/new" className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/20 px-5 font-semibold text-white hover:bg-white/10"><Plus className="h-4 w-4" aria-hidden />{t('app.vehicles.add')}</Link>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatTile label={t('app.stat.unread')} value={unread} hint={t('app.stat.unread.hint')} accent={unread > 0} />
        <StatTile label={t('app.stat.vehicles')} value={vehicles.length} hint={t('app.stat.vehicles.hint', { n: verified })} />
        <StatTile label={t('app.stat.open')} value={open} hint={t('app.stat.open.hint')} />
      </div>

      {invites.map((i) => <Panel key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="font-medium">{t('app.invite.title', { plate: i.plate })}</p><InviteActions id={i.id} /></Panel>)}

      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <section aria-labelledby="v-h" className="space-y-4">
          <div className="flex items-center justify-between"><h2 id="v-h">{t('app.nav.vehicles')}</h2><Link href="/app/vehicles" className="text-sm font-semibold text-cobalt">{t('app.home.viewall')}</Link></div>
          {vehicles.length === 0 ? <EmptyState icon={<Plus className="h-6 w-6" aria-hidden />} title={t('app.empty.vehicles.t')} body={t('app.empty.vehicles.d')} action={<Link href="/app/vehicles/new" className="inline-flex min-h-[44px] items-center rounded-xl bg-brand-gradient px-5 font-semibold text-white">{t('app.vehicles.add')}</Link>} /> : (
            <ul className="space-y-3">{vehicles.map((v) => (
              <li key={v.id}><Link href={`/app/vehicles/${v.id}`} className="group block rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(var(--c-ink)/.05)] transition hover:border-cobalt/40 hover:shadow-[0_12px_32px_-16px_rgb(var(--c-cobalt)/.35)]">
                <div className="flex flex-wrap items-center justify-between gap-3"><PlateBadge plate={v.plate} code={v.jurisdiction.split('-')[0]} /><VerificationBadge status={v.verificationStatus} t={t} /></div>
                <div className="mt-4 flex items-center gap-1.5" aria-hidden>{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${STEP[v.verificationStatus] >= n ? (n === 3 ? 'bg-signal' : 'bg-brand-gradient') : 'bg-slate-200'}`} />)}</div>
                <p className="mt-2.5 flex items-center justify-between text-sm text-slate-600">{t(`app.vehicle.next.${v.verificationStatus}`)}<ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden /></p>
              </Link></li>))}</ul>)}
        </section>

        <div className="space-y-8">
          <section aria-labelledby="n-h" className="space-y-3"><h2 id="n-h">{t('app.attention.title')}</h2>
            <Panel className="divide-y divide-slate-100">{tasks.length === 0
              ? <p className="flex items-center gap-3 p-4 text-sm text-slate-600"><CheckCircle2 className="h-5 w-5 shrink-0 text-signal" aria-hidden />{t('app.attention.none')}</p>
              : tasks.map((x) => <Link key={x.key} href={x.href} className="flex items-center justify-between gap-3 p-4 text-sm font-medium hover:bg-slate-50">{x.text}<ArrowRight className="h-4 w-4 shrink-0 text-cobalt rtl:rotate-180" aria-hidden /></Link>)}</Panel></section>
          <section aria-labelledby="a-h" className="space-y-3">
            <div className="flex items-center justify-between"><h2 id="a-h">{t('app.home.recent')}</h2><Link href="/app/inbox" className="text-sm font-semibold text-cobalt">{t('app.home.all')}</Link></div>
            {alerts.length === 0 ? <EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={t('app.empty.alerts.t')} body={t('app.empty.alerts.d')} /> : (
              <Panel className="divide-y divide-slate-100">{alerts.slice(0, 4).map((a) => (
                <Link key={a.id} href={`/app/inbox/${a.id}`} className="flex items-center gap-3 p-4 hover:bg-slate-50">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${a.unread ? 'bg-brand-gradient text-white' : 'bg-slate-100 text-slate-500'}`}><Bell className="h-4 w-4" aria-hidden /></span>
                  <span className="min-w-0 flex-1"><span className={`block truncate text-sm ${a.unread ? 'font-semibold' : 'font-medium'}`}>{t(`cat.${a.category}`)}</span><span className="block text-xs text-slate-500">{timeAgo(a.createdAt, locale)}</span></span>
                  <Badge tone={incidentTone(a.status)}>{t(`istatus.${a.status}`)}</Badge></Link>))}</Panel>)}
          </section>
        </div>
      </div>
    </div>
  );
}
