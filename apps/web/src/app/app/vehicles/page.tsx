import Link from 'next/link';
import { ChevronRight, Plus } from 'lucide-react';
import { PlateBadge } from '@plateping/ui';
import { VerificationBadge } from '@/components/app-bits';
import { EmptyState, PageHeader } from '@/components/app-ui';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { listVehicles } from '@/server/vehicles';

export const metadata = { title: 'Vehicles' };
export default async function Vehicles() {
  const { db, session } = await requireUserPage('/app/vehicles'); const { t } = await getT();
  const list = await listVehicles(db, session);
  return (
    <>
      <PageHeader title={t('app.nav.vehicles')} sub={t('app.vehicles.sub')} actions={<Link href="/app/vehicles/new" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-gradient px-4 font-semibold text-white hover:brightness-110"><Plus className="h-4 w-4" aria-hidden />{t('app.vehicles.add')}</Link>} />
      {list.length === 0 ? <EmptyState icon={<Plus className="h-6 w-6" aria-hidden />} title={t('app.empty.vehicles.t')} body={t('app.empty.vehicles.d')} /> : (
        <ul className="grid gap-4 sm:grid-cols-2">{list.map((v) => (
          <li key={v.id}><Link href={`/app/vehicles/${v.id}`} className="group flex h-full flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgb(var(--c-ink)/.05)] transition hover:border-cobalt/40 hover:shadow-[0_12px_32px_-16px_rgb(var(--c-cobalt)/.35)]">
            <div className="flex items-start justify-between gap-3"><PlateBadge plate={v.plate} code={v.jurisdiction.split('-')[0]} size="lg" />{v.nickname && <span className="text-sm text-slate-500">{v.nickname}</span>}</div>
            <div className="space-y-2"><VerificationBadge status={v.verificationStatus} t={t} /><p className="flex items-center justify-between text-sm text-slate-600">{t(`app.vehicle.next.${v.verificationStatus}`)}<ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden /></p></div>
          </Link></li>))}
          <li><Link href="/app/vehicles/new" className="grid h-full min-h-[190px] place-items-center rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center text-slate-600 transition hover:border-cobalt hover:text-cobalt"><span><Plus className="mx-auto mb-2 h-6 w-6" aria-hidden />{t('app.vehicles.add')}</span></Link></li>
        </ul>)}
    </>
  );
}
