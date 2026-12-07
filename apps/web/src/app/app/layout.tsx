import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Logo } from '@/components/logo';
import { LocaleSwitch } from '@/components/locale-switch';
import { SignOutButton } from '@/components/account-actions';
import { BottomBar, Sidebar, type NavItem } from '@/components/app-nav';
import { PingRipple } from '@/components/fx';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { isSimulation } from '@/server/env';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, session } = await requireUserPage('/app');
  const { t } = await getT();
  const unread = (await db.one(`SELECT count(*)::int n FROM incident_recipients WHERE user_id = $1 AND read_at IS NULL`, [session.user.id]))!.n;
  const hasOrg = !!(await db.one('SELECT 1 x FROM organization_memberships WHERE user_id = $1 LIMIT 1', [session.user.id]));
  const u = session.user;
  const items: NavItem[] = [
    { href: '/app', key: 'app.nav.home', icon: 'home', group: 'main' }, { href: '/app/inbox', key: 'app.nav.inbox', icon: 'alerts', badge: unread, group: 'main' },
    { href: '/app/vehicles', key: 'app.nav.vehicles', icon: 'vehicles', group: 'main' }, { href: '/app/reports', key: 'app.nav.reports', icon: 'reports', group: 'main' },
    { href: '/app/settings', key: 'app.nav.settings', icon: 'notifications', group: 'account' }, { href: '/app/profile', key: 'app.nav.profile', icon: 'profile', group: 'account' },
    { href: '/app/security', key: 'app.nav.security', icon: 'security', group: 'account' }, { href: '/app/account', key: 'app.nav.account', icon: 'account', group: 'account' },
    { href: '/app/help', key: 'app.nav.help', icon: 'help', group: 'other' },
    ...(u.adminRole ? [{ href: '/admin', key: 'app.nav.admin', icon: 'admin', group: 'other' } as NavItem] : []),
    ...(hasOrg ? [{ href: '/business', key: 'app.nav.business', icon: 'business', group: 'other' } as NavItem] : []),
  ];
  return (
    <div className="min-h-screen bg-cloud">
      <PingRipple />
      <a className="skip-link" href="#main">{t('nav.skip')}</a>
      <aside className="on-dark fixed inset-y-0 start-0 z-30 hidden w-[264px] flex-col border-e border-white/5 bg-midnight lg:flex">
        <div className="px-6 pb-4 pt-6"><Link href="/" aria-label="PlatePing" data-ping><Logo dark /></Link></div>
        <div className="px-3 pb-3"><Link href="/report" className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-gradient text-[0.9rem] font-semibold text-white shadow-glow hover:brightness-110"><Plus className="h-4 w-4" aria-hidden />{t('nav.report')}</Link></div>
        <Sidebar items={items} />
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-gradient font-display font-bold text-white" aria-hidden>{u.displayName.trim().charAt(0).toUpperCase()}</span>
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{u.displayName}</p><p className="truncate text-xs text-slate-400">{u.email ?? u.phone}</p></div></div>
          <div className="mt-3 flex items-center justify-between"><LocaleSwitch className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-300 hover:bg-white/10" /><SignOutButton /></div>
        </div>
      </aside>
      <div className="lg:ps-[264px]">
        {isSimulation() && <div role="note" className="on-dark bg-midnight-700 px-4 py-1.5 text-center text-[0.8125rem] font-medium text-violet-300">{t('sim.banner')}</div>}
        <header className="on-dark sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-midnight px-4 lg:hidden">
          <Link href="/" aria-label="PlatePing" data-ping><Logo dark /></Link>
          <div className="flex items-center gap-1"><LocaleSwitch className="rounded-lg px-2.5 py-2 text-sm font-medium text-slate-300 hover:bg-white/10" /><Link href="/report" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-brand-gradient px-3 text-sm font-semibold text-white"><Plus className="h-4 w-4" aria-hidden />{t('app.report.short')}</Link></div>
        </header>
        <main id="main" className="app-ui mx-auto w-full max-w-[1080px] px-4 pb-28 pt-8 sm:px-8 lg:px-10 lg:pb-14 lg:pt-10">{children}</main>
      </div>
      <BottomBar items={items} />
    </div>
  );
}
