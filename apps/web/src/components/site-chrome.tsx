import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Container } from '@plateping/ui';
import { Logo } from './logo';
import { LocaleSwitch } from './locale-switch';
import { Aurora, HeaderScroll, PingRipple } from './fx';
import { getT } from '@/lib/locale';
import { pageSession } from '@/lib/session';
import { isSimulation } from '@/server/env';

/** Always-dark header. `overlay` floats it transparently over a hero; otherwise it is a solid sticky bar. */
export async function SiteHeader({ overlay = false }: { overlay?: boolean; dark?: boolean }) {
  const { t } = await getT();
  const { session } = await pageSession();
  const links: Array<[string, string]> = [['/how-it-works', 'nav.how'], ['/features', 'nav.features'], ['/drivers', 'nav.drivers'], ['/businesses', 'nav.business'], ['/trust', 'nav.trust'], ['/pricing', 'nav.pricing']];
  return (
    <>
      <a className="skip-link" href="#main">{t('nav.skip')}</a>
      <div className={`z-40 ${overlay ? 'absolute inset-x-0 top-0' : 'sticky top-0'}`}>
        {isSimulation() && <div className="on-dark bg-midnight-700 px-4 py-1.5 text-center text-[0.8125rem] font-medium text-violet-300" role="note">{t('sim.banner')}</div>}
        <header id="site-header" className={`pp-header on-dark ${overlay ? '' : 'bg-midnight'}`}>
          <Container className="flex h-[72px] items-center justify-between gap-6">
            <Link href="/" aria-label="PlatePing" data-ping><Logo dark /></Link>
            <nav aria-label="Primary" className="hidden items-center xl:flex">
              {links.map(([href, k]) => <Link key={href} href={href} className="pp-link whitespace-nowrap rounded-lg px-3 py-2 text-[0.875rem] font-medium text-slate-300 hover:text-white">{t(k)}</Link>)}
            </nav>
            <div className="flex items-center gap-1.5">
              <LocaleSwitch className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white" />
              {session ? (
                <Link href="/app" className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] bg-brand-gradient px-4 text-[0.95rem] font-semibold text-white hover:brightness-110">{t('nav.openapp')}</Link>
              ) : (
                <>
                  <Link href="/sign-in" className="hidden whitespace-nowrap rounded-lg px-3 py-2 text-[0.9rem] font-medium text-slate-200 hover:text-white sm:block">{t('nav.signin')}</Link>
                  <Link href="/sign-up" className="hidden min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[10px] bg-brand-gradient px-4 text-[0.9rem] font-semibold text-white hover:brightness-110 sm:inline-flex">{t('nav.start')}</Link>
                </>
              )}
              <details className="relative xl:hidden">
                <summary className="flex h-11 cursor-pointer list-none items-center rounded-lg px-3 text-sm font-medium text-white ring-1 ring-white/25">{t('nav.menu')}</summary>
                <div className="absolute end-0 z-50 mt-2 w-64 rounded-2xl border border-white/10 bg-midnight-800 p-2 shadow-glow">
                  {[...links, ['/report', 'nav.report'], ['/sign-in', 'nav.signin'], ['/sign-up', 'nav.signup']].map(([href, k]) => <Link key={href} href={href} className="flex min-h-[44px] items-center rounded-lg px-3 text-slate-100 hover:bg-white/10">{t(k)}</Link>)}
                </div>
              </details>
            </div>
          </Container>
        </header>
      </div>
      <HeaderScroll /><PingRipple />
    </>
  );
}

export async function SiteFooter() {
  const { t } = await getT();
  const col = (title: string, items: Array<[string, string]>) => (
    <div>
      <h2 className="font-display text-sm font-semibold text-white">{title}</h2>
      <ul className="mt-4 space-y-2.5 text-sm">{items.map(([h, k]) => <li key={h}><Link className="text-slate-300 transition-colors hover:text-white" href={h}>{t(k)}</Link></li>)}</ul>
    </div>
  );
  return (
    <footer className="on-dark relative isolate mt-0 overflow-hidden bg-midnight text-slate-300">
      <Aurora className="opacity-70" />
      <Container className="relative py-16">
        <div className="flex flex-col items-start justify-between gap-8 border-b border-white/10 pb-12 md:flex-row md:items-end">
          <p className="max-w-xl font-display text-h1 font-bold text-white">{t('footer.cta')}</p>
          <Link href="/sign-up" className="inline-flex min-h-[52px] items-center gap-2 rounded-[12px] bg-brand-gradient px-6 font-semibold text-white shadow-glow hover:brightness-110" data-ping>{t('cta.button')}<ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden /></Link>
        </div>
        <div className="grid gap-10 pt-12 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div><Logo dark /><p className="mt-4 max-w-xs text-sm leading-relaxed">{t('footer.blurb')}</p><p className="mt-5 text-[0.8125rem] text-slate-400">{t('brand.tagline')}</p></div>
          {col(t('footer.product'), [['/how-it-works', 'nav.how'], ['/features', 'nav.features'], ['/drivers', 'nav.drivers'], ['/businesses', 'nav.business'], ['/pricing', 'nav.pricing'], ['/report', 'nav.report']])}
          {col(t('footer.company'), [['/about', 'footer.about'], ['/trust', 'nav.trust'], ['/faq', 'nav.faq'], ['/contact', 'footer.contact']])}
          {col(t('footer.legal'), [['/privacy', 'footer.privacy'], ['/terms', 'footer.terms'], ['/cookies', 'footer.cookies'], ['/data-rights', 'footer.datarights']])}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[0.8125rem] text-slate-400 sm:flex-row sm:justify-between">
          <p className="inline-flex items-center gap-3"><span className="pp-ping-dot" aria-hidden />{t('home.bottom')}</p>
          <p>{t('footer.rights')}</p>
        </div>
      </Container>
    </footer>
  );
}
