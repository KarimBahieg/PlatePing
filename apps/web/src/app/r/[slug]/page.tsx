import { notFound } from 'next/navigation';
import { AuthShell } from '@/components/auth-shell';
import { SiteFooter } from '@/components/site-chrome';
import { ReportForm } from '@/components/report-form';
import { getMeta } from '@/lib/meta';
import { getT } from '@/lib/locale';
import { getDb } from '@/server/db';

export const dynamic = 'force-dynamic';
/** Premises link: a business shares this URL (poster/sign) so visitors report from a page tied to the site. */
export default async function PremisesReport({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = await (await getDb()).one(`SELECT name, settings FROM organizations WHERE slug = $1 AND status = 'active'`, [slug]);
  if (!org) notFound();
  const { t } = await getT();
  const meta = await getMeta();
  meta.categories = meta.categories.filter((c) => org.settings.allowedCategories.includes(c.code));
  return <><AuthShell panel="report" title={t('report.title')} sub={t('report.sub')}><ReportForm meta={meta} premises={slug} premisesName={org.name} /></AuthShell><SiteFooter /></>;
}
