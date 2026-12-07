import Link from 'next/link';
import { Container } from '@plateping/ui';
import { SiteHeader } from '@/components/site-chrome';
import { PageHero } from '@/components/page-hero';
import { SupportForm } from '@/components/recovery-forms';
import { Reveal } from '@/components/fx';
import { pageSession } from '@/lib/session';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Contact' };
export default async function Contact() {
  const { t } = await getT();
  const { session } = await pageSession();
  return (
    <>
      <SiteHeader overlay />
      <PageHero title={t('support.title')} intro={t('support.sub')} />
      <main id="main"><Container className="grid gap-14 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal><SupportForm replyTo={session?.user.email} /></Reveal>
        <aside className="space-y-8 text-slate-700">
          {([['support.emergency', 'help.emergency.d'], ['support.abuse', 'support.abuse.d']] as const).map(([h, d]) => <Reveal key={h}><div className="border-t-2 border-midnight pt-4"><h2 className="font-display text-h3 font-bold">{t(h)}</h2><p className="mt-2 leading-relaxed">{t(d)}</p></div></Reveal>)}
          <Reveal><div className="border-t-2 border-midnight pt-4"><h2 className="font-display text-h3 font-bold">{t('footer.datarights')}</h2><p className="mt-2 leading-relaxed">{t('support.privacy.d')} <Link className="font-semibold text-cobalt underline-offset-4 hover:underline" href="/data-rights">{t('footer.datarights')}</Link></p></div></Reveal>
        </aside>
      </Container></main>
    </>
  );
}
