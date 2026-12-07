import type { ReactNode } from 'react';
import { cx } from '@plateping/ui';

/** Page title block used at the top of every signed-in screen. */
export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-display font-extrabold text-midnight">{title}</h1>{sub && <p className="mt-1.5 max-w-xl text-[0.95rem] text-slate-600">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgb(var(--c-ink)/.05)]', className)}>{children}</div>
);
export function StatTile({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: string; accent?: boolean }) {
  return (
    <Panel className="p-3.5 sm:p-5"><p className="text-xs font-medium leading-tight text-slate-600 sm:text-[0.8125rem]">{label}</p>
      <p className={cx('mt-2 font-display text-[1.6rem] font-extrabold leading-none sm:text-[2rem]', accent ? 'text-brand-light' : 'text-midnight')}>{value}</p>
      {hint && <p className="mt-2 hidden text-xs text-slate-500 sm:block">{hint}</p>}</Panel>
  );
}
export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow">{icon}</div>
      <p className="font-display text-lg font-bold">{title}</p><p className="mt-1.5 max-w-sm text-sm text-slate-600">{body}</p>{action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function timeAgo(date: string | Date, locale: 'en' | 'ar') {
  const s = Math.round((new Date(date).getTime() - Date.now()) / 1000); const rtf = new Intl.RelativeTimeFormat(locale === 'ar' ? 'ar-EG' : 'en', { numeric: 'auto' });
  const a = Math.abs(s); if (a < 60) return rtf.format(Math.round(s), 'second'); if (a < 3600) return rtf.format(Math.round(s / 60), 'minute'); if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour'); return rtf.format(Math.round(s / 86400), 'day');
}
