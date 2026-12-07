'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Bell, Building2, Car, FileLock2, Flag, Gauge, Globe, House, LifeBuoy, MoreHorizontal, Scale, ScrollText, Send, ShieldCheck, SlidersHorizontal, UserCog, UserRound, Users } from 'lucide-react';
import { useT } from './locale-provider';

const ICONS = { home: House, alerts: Bell, vehicles: Car, reports: Send, notifications: SlidersHorizontal, profile: UserRound, security: ShieldCheck, account: UserCog, help: LifeBuoy, admin: Gauge, business: Building2, more: MoreHorizontal, verification: ShieldCheck, abuse: Flag, appeals: Scale, incidents: Activity, deliveries: Send, users: Users, jurisdictions: Globe, audit: ScrollText, privacy: FileLock2, support: LifeBuoy } as const;
export type NavItem = { href: string; key: string; label?: string; icon: keyof typeof ICONS; badge?: number; group: 'main' | 'account' | 'other' };

const isActive = (path: string, href: string) => (href === '/app' || href === '/admin' || href === '/business' ? path === href : path === href || path.startsWith(href + '/'));

export function Sidebar({ items }: { items: NavItem[] }) {
  const { t } = useT(); const path = usePathname();
  const groups: Array<[NavItem['group'], string | null]> = [['main', null], ['account', t('app.group.account')], ['other', t('app.group.more')]];
  return (
    <nav aria-label="App" className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
      {groups.map(([g, label]) => { const list = items.filter((i) => i.group === g); if (!list.length) return null; return (
        <div key={g}>
          {label && <p className="mb-2 px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-slate-500 rtl:tracking-normal">{label}</p>}
          <ul className="space-y-0.5">{list.map((i) => { const Icon = ICONS[i.icon]; const on = isActive(path, i.href); return (
            <li key={i.href}><Link href={i.href} aria-current={on ? 'page' : undefined} className={`group flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[0.9rem] font-medium transition-colors ${on ? 'bg-white/10 text-white shadow-[inset_0_0_0_1px_rgb(var(--c-white)/.08)]' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
              <Icon className={`h-[18px] w-[18px] shrink-0 ${on ? 'text-violet-300' : 'text-slate-400 group-hover:text-slate-200'}`} aria-hidden />
              <span className="flex-1 truncate">{i.label ?? t(i.key)}</span>
              {!!i.badge && <span className="rounded-full bg-brand-gradient px-2 py-0.5 text-xs font-semibold text-white" aria-label={`${i.badge} unread`}>{i.badge}</span>}
            </Link></li>); })}</ul>
        </div>); })}
    </nav>
  );
}

/** Phone tab bar: four primary destinations + a "More" sheet (native <details>, no JS needed). */
export function BottomBar({ items }: { items: NavItem[] }) {
  const { t } = useT(); const path = usePathname();
  const primary = items.filter((i) => ['/app', '/app/inbox', '/app/vehicles', '/app/reports'].includes(i.href));
  const rest = items.filter((i) => !primary.includes(i));
  const tab = 'relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium';
  return (
    <nav aria-label="App" className="on-dark fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-midnight/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-[12px] lg:hidden">
      <ul className="mx-auto flex max-w-xl items-stretch">
        {primary.map((i) => { const Icon = ICONS[i.icon]; const on = isActive(path, i.href); return (
          <li key={i.href} className="flex flex-1"><Link href={i.href} aria-current={on ? 'page' : undefined} className={`${tab} ${on ? 'text-white' : 'text-slate-400'}`}>
            <span className="relative"><Icon className={`h-5 w-5 ${on ? 'text-violet-300' : ''}`} aria-hidden />{!!i.badge && <span className="absolute -end-2 -top-1.5 grid min-w-[1.1rem] place-items-center rounded-full bg-brand-gradient px-1 text-[0.625rem] font-bold text-white">{i.badge}</span>}</span>{t(i.key)}
            {on && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand-gradient" aria-hidden />}</Link></li>); })}
        <li className="relative flex flex-1">
          <details className="group flex flex-1 flex-col">
            <summary className={`${tab} cursor-pointer list-none text-slate-400 group-open:text-white`}><MoreHorizontal className="h-5 w-5" aria-hidden />{t('app.menu.more')}</summary>
            <div className="absolute bottom-[calc(100%+8px)] end-2 w-60 rounded-2xl border border-white/10 bg-midnight-800 p-2 shadow-glow">
              {rest.map((i) => { const Icon = ICONS[i.icon]; return <Link key={i.href} href={i.href} className="flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm text-slate-100 hover:bg-white/10"><Icon className="h-4 w-4 text-slate-400" aria-hidden />{t(i.key)}</Link>; })}
            </div>
          </details>
        </li>
      </ul>
    </nav>
  );
}
