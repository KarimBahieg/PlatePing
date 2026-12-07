import Link from 'next/link';
import { Send } from 'lucide-react';
import { Badge } from '@plateping/ui';
import { EmptyState, PageHeader, Panel, timeAgo } from '@/components/app-ui';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { reporterHistory } from '@/server/incidents';

export const metadata = { title: 'Reports you sent' };
export default async function Reports() {
  const { db, session } = await requireUserPage('/app/reports'); const { t, locale } = await getT();
  const rows = await reporterHistory(db, session);
  return (
    <>
      <PageHeader title={t('app.nav.reports')} sub={t('app.reports.sub')} actions={<Link href="/report" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-gradient px-4 font-semibold text-white hover:brightness-110"><Send className="h-4 w-4" aria-hidden />{t('nav.report')}</Link>} />
      {rows.length === 0 ? <EmptyState icon={<Send className="h-6 w-6" aria-hidden />} title={t('reports.empty')} body={t('reports.d')} /> : (
        <Panel className="divide-y divide-slate-100">{rows.map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"><span><span className="block font-medium">{t(`cat.${r.category}`)}</span><span className="text-sm text-slate-500">{timeAgo(r.createdAt, locale)}</span></span><Badge tone={r.status === 'resolved' ? 'success' : r.status === 'pending' ? 'neutral' : 'info'}>{t(`status.${r.status}`)}</Badge></div>)}</Panel>)}
    </>
  );
}
