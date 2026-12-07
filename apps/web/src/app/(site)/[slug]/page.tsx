import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Alert, Container } from '@plateping/ui';
import { SiteHeader } from '@/components/site-chrome';
import { PageHero } from '@/components/page-hero';
import { Reveal, WordsReveal } from '@/components/fx';
import { AR, EN, LEGAL_NOTICE } from '@/lib/content';
import { getT } from '@/lib/locale';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = EN[(await params).slug]; return p ? { title: p.title } : {};
}
export default async function ContentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { locale, t } = await getT();
  const page = (locale === 'ar' ? AR[slug] : undefined) ?? EN[slug];
  if (!page) notFound();
  const fallback = locale === 'ar' && !AR[slug];
  const cta = ['how-it-works', 'drivers', 'features'].includes(slug);
  return (
    <>
      <SiteHeader overlay />
      <PageHero title={page.title} intro={page.intro} eyebrow={slug.replace('-', ' ')} />
      <main id="main" lang={fallback ? 'en' : locale} dir={fallback ? 'ltr' : undefined}>
        <Container className="py-16 sm:py-24">
          {page.legal && <div className="mb-12 max-w-3xl"><Alert tone="warning" title={locale === 'ar' ? 'مسودة قانونية' : 'Legal draft'}>{LEGAL_NOTICE[locale]}</Alert></div>}
          {fallback && <p className="mb-10 text-sm text-slate-500" lang="en" dir="ltr">Arabic version of this page is pending professional legal translation; showing English.</p>}
          <div className="divide-y divide-slate-200">
            {page.sections.map((s) => (
              <section key={s.h} className="grid gap-6 py-10 first:pt-0 lg:grid-cols-[0.55fr_1.45fr] lg:gap-16">
                <WordsReveal as="h2" text={s.h} className="font-display text-h2 font-bold lg:sticky lg:top-24 lg:self-start" />
                <Reveal><div className="max-w-2xl">
                  {s.p?.map((x) => <p key={x} className="mb-4 text-lg leading-relaxed text-slate-700 last:mb-0">{x}</p>)}
                  {s.ul && <ul className="space-y-3">{s.ul.map((x) => <li key={x} className="flex items-start gap-3 leading-relaxed text-slate-700"><span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-gradient"><Check className="h-3 w-3 text-white" aria-hidden /></span>{x}</li>)}</ul>}
                </div></Reveal>
              </section>
            ))}
          </div>
          {slug === 'data-rights' && <Link href="/app/account" className="mt-10 inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-brand-gradient px-6 font-semibold text-white hover:brightness-110">{t('nav.openapp')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link>}
          {cta && <div className="mt-14 flex flex-wrap gap-3"><Link href="/sign-up" className="inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-brand-gradient px-6 font-semibold text-white shadow-glow hover:brightness-110" data-ping>{t('hero.cta.register')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link><Link href="/report" className="inline-flex min-h-[52px] items-center rounded-[12px] border border-slate-300 px-6 font-semibold hover:bg-slate-100">{t('nav.report')}</Link></div>}
        </Container>
      </main>
    </>
  );
}
