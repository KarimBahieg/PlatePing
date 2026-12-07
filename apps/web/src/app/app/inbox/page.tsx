import Link from 'next/link';
import { Bell, ChevronRight } from 'lucide-react';
import { Badge, PlateBadge } from '@plateping/ui';
import { incidentTone } from '@/components/app-bits';
import { EmptyState, PageHeader, timeAgo } from '@/components/app-ui';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { inbox } from '@/server/incidents';

export const metadata = { title: 'Alerts' };
export default async function Inbox() {
  const { db, session } = await requireUserPage('/app/inbox'); const { t, locale } = await getT();
  const items = await inbox(db, session);
  return (
    <>
      <PageHeader title={t('app.nav.inbox')} sub={t('app.inbox.sub')} />
      {items.length === 0 ? <EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={t('app.empty.alerts.t')} body={t('app.empty.alerts.d')} /> : (
        <ul className="space-y-3">{items.map((a) => (
          <li key={a.id}><Link href={`/app/inbox/${a.id}`} className="group flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgb(var(--c-ink)/.05)] transition hover:border-cobalt/40 sm:p-5">
            <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full ${a.unread ? 'bg-brand-gradient text-white' : 'bg-slate-100 text-slate-500'}`}><Bell className="h-5 w-5" aria-hidden />{a.unread && <span className="sr-only">unread</span>}</span>
            <span className="min-w-0 flex-1"><span className={`block truncate ${a.unread ? 'font-bold' : 'font-medium'}`}>{t(`cat.${a.category}`)}</span><span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500"><PlateBadge plate={a.plate} code={a.jurisdiction.split('-')[0]} size="sm" />{timeAgo(a.createdAt, locale)}</span></span>
            <span className="flex items-center gap-2"><Badge tone={incidentTone(a.status)}>{t(`istatus.${a.status}`)}</Badge><ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden /></span>
          </Link></li>))}</ul>)}
    </>
  );
}
