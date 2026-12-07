import Link from 'next/link';
import { Logo } from './logo';
import { Sidebar, type NavItem } from './app-nav';
import { isSimulation } from '@/server/env';

/** Shell shared by the admin and business consoles: same dark sidebar as the driver app, English-only, LTR. */
export function ConsoleShell({ badge, role, items, backHref, backLabel, children }: { badge: string; role: string; items: NavItem[]; backHref: string; backLabel: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-cloud" lang="en" dir="ltr">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="on-dark fixed inset-y-0 start-0 z-30 hidden w-[264px] flex-col border-e border-white/5 bg-midnight lg:flex">
        <div className="px-6 pb-3 pt-6"><Link href="/" aria-label="PlatePing"><Logo dark /></Link></div>
        <div className="px-6 pb-4"><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-violet-300">{badge}</span><p className="mt-2 text-xs capitalize text-slate-400">{role}</p></div>
        <Sidebar items={items} />
        <div className="border-t border-white/10 p-4"><Link href={backHref} className="flex min-h-[40px] items-center rounded-lg px-3 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white">← {backLabel}</Link></div>
      </aside>
      <div className="lg:ps-[264px]">
        {isSimulation() && <div role="note" className="on-dark bg-midnight-700 px-4 py-1.5 text-center text-[0.8125rem] font-medium text-violet-300">Simulation mode — fictional data</div>}
        <header className="on-dark sticky top-0 z-20 flex h-14 items-center justify-between bg-midnight px-4 lg:hidden">
          <Link href="/" aria-label="PlatePing"><Logo dark /></Link>
          <details className="relative"><summary className="flex h-10 cursor-pointer list-none items-center rounded-lg px-3 text-sm font-medium text-white ring-1 ring-white/25">{badge} ▾</summary>
            <div className="absolute end-0 z-50 mt-2 max-h-[70vh] w-64 overflow-y-auto rounded-2xl border border-white/10 bg-midnight-800 p-2 shadow-glow">
              {items.map((i) => <Link key={i.href} href={i.href} className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-slate-100 hover:bg-white/10">{i.label}</Link>)}
              <Link href={backHref} className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-slate-300 hover:bg-white/10">← {backLabel}</Link>
            </div></details>
        </header>
        <main id="main" className="app-ui mx-auto w-full max-w-[1180px] space-y-6 px-4 pb-14 pt-8 sm:px-8 lg:px-10 lg:pt-10">{children}</main>
      </div>
    </div>
  );
}
