import { Container } from '@plateping/ui';
import { SiteHeader, SiteFooter } from '@/components/site-chrome';
import { StatusView } from '@/components/status-view';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Request status', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function StatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getT();
  return (
    <>
      <SiteHeader />
      <main id="main"><Container className="max-w-xl py-10 sm:py-14">
        <h1 className="mb-8 font-display text-h1 font-bold">{t('status.title')}</h1>
        <StatusView token={token} />
      </Container></main>
      <SiteFooter />
    </>
  );
}
