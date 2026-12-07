import Link from 'next/link';
import { Check } from 'lucide-react';
import { Container } from '@plateping/ui';
import { Aurora } from './fx';
import { Logo } from './logo';
import { LocaleSwitch } from './locale-switch';
import { PingRipple } from './fx';
import { getT } from '@/lib/locale';
import { isSimulation } from '@/server/env';

/** Split screen for sign-in / sign-up / reset / report: brand panel (aurora) + form. Keys: `${panel}.panel.title|1|2|3`. */
export async function AuthShell({ title, sub, panel = 'auth', children }: { title: string; sub?: string; panel?: 'auth' | 'report'; children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <>
      <PingRipple />
      <a className="skip-link" href="#main">{t('nav.skip')}</a>
      {isSimulation() && <div className="on-dark bg-midnight-700 px-4 py-1.5 text-center text-[0.8125rem] font-medium text-violet-300" role="note">{t('sim.banner')}</div>}
      <div className="grid min-h-[calc(100vh-30px)] lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="on-dark relative isolate hidden overflow-hidden bg-midnight lg:block">
          <Aurora />
          <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
            <Link href="/" aria-label="PlatePing" data-ping><Logo dark /></Link>
            <div>
              <p className="font-display text-[clamp(1.9rem,3vw,2.75rem)] font-extrabold leading-[1.08] tracking-tight text-white">{t(`${panel}.panel.title`)}</p>
              <ul className="mt-8 space-y-4">{[1, 2, 3].map((n) => <li key={n} className="flex items-start gap-3 text-slate-200"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-gradient"><Check className="h-3.5 w-3.5 text-white" aria-hidden /></span>{t(`${panel}.panel.${n}`)}</li>)}</ul>
            </div>
            <p className="text-sm text-slate-400">{t('brand.tagline')}</p>
          </div>
        </aside>
        <main id="main" className="flex flex-col">
          <Container className="flex items-center justify-between py-5 lg:justify-end"><Link href="/" className="lg:hidden" aria-label="PlatePing" data-ping><Logo /></Link><LocaleSwitch className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100" /></Container>
          <div className="mx-auto w-full max-w-lg flex-1 px-5 pb-16 pt-4 sm:px-8 sm:pt-10">
            <h1 className="font-display text-h1 font-extrabold">{title}</h1>
            {sub && <p className="mb-8 mt-3 text-slate-600">{sub}</p>}
            {children}
          </div>
        </main>
      </div>
    </>
  );
}
