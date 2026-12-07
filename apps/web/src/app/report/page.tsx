import { AuthShell } from '@/components/auth-shell';
import { SiteFooter } from '@/components/site-chrome';
import { ReportForm } from '@/components/report-form';
import { getMeta } from '@/lib/meta';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Report a vehicle' };
export const dynamic = 'force-dynamic';
export default async function ReportPage() {
  const { t } = await getT();
  const meta = await getMeta();
  return <><AuthShell panel="report" title={t('report.title')} sub={t('report.sub')}><ReportForm meta={meta} /></AuthShell><SiteFooter /></>;
}
