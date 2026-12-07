'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Ban, Check, Lock, Send } from 'lucide-react';
import { Alert, Badge, Button, PlateBadge, Textarea, cx } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';
import { incidentTone } from './app-bits';

interface V { id: string; category: string; severity: string; status: string; createdAt: string; plate: string; message: string | null; messageHidden: boolean; restricted: boolean; etaMinutes: number | null; reporter: string; messages: Array<{ id: string; from: string; kind: string; code: string | null; body: string; at: string }> }
const STEPS = ['sent', 'delivered', 'acknowledged', 'coming', 'resolved'] as const;
const stepIndex = (s: string) => (s === 'expired' ? -1 : Math.max(0, STEPS.indexOf(s as (typeof STEPS)[number])));

export function IncidentDetail({ initial }: { initial: V }) {
  const { t, locale } = useT(); const router = useRouter();
  const [v, setV] = useState(initial); const [eta, setEta] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [abuse, setAbuse] = useState(false);
  const reload = useCallback(async () => setV(await api<V>('GET', `/inbox/${v.id}`)), [v.id]);
  useEffect(() => { const i = setInterval(() => { if (document.visibilityState === 'visible') reload().catch(() => {}); }, 6000); return () => clearInterval(i); }, [reload]);
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); await reload(); router.refresh(); } catch (e) { setErr(e instanceof ApiError ? e.message : t('err.network')); } finally { setBusy(false); } };
  const closed = ['resolved', 'expired'].includes(v.status);
  const respond = (body: object) => act(() => api('POST', `/inbox/${v.id}/respond`, body));
  const idx = stepIndex(v.status);
  const chip = 'inline-flex min-h-[40px] items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition hover:border-cobalt hover:text-cobalt disabled:opacity-50';

  return (
    <div className="space-y-6">
      <Link href="/app/inbox" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-midnight"><ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />{t('app.nav.inbox')}</Link>
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgb(var(--c-ink)/.05)] sm:p-7">
            <div className="flex flex-wrap items-center gap-2"><Badge tone={incidentTone(v.status)}>{t(`istatus.${v.status}`)}</Badge>{v.restricted && <Badge tone="warning">{t('inc.restricted')}</Badge>}<span className="text-sm text-slate-500">{new Date(v.createdAt).toLocaleString(locale === 'ar' ? 'ar-EG' : undefined)}</span></div>
            <h1 className="mt-4 font-display font-extrabold">{t(`cat.${v.category}`)}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-3"><PlateBadge plate={v.plate} /><span className="text-sm text-slate-600">{t(`inc.reporter.${v.reporter}`)}</span></div>
            {v.message && <blockquote dir="auto" className="mt-5 rounded-xl border-s-4 border-cobalt bg-slate-50 px-4 py-3 text-[1.05rem]">{v.message}</blockquote>}
            {v.messageHidden && <p className="mt-4 text-sm text-slate-500">{t('inc.messageHidden')}</p>}
            {v.restricted && <div className="mt-5"><Alert tone="warning" title={t('inc.restricted')}>{t('inc.restricted.d')}</Alert></div>}
            <div className="mt-7"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 rtl:tracking-normal">{t('inc.status.title')}</p>
              <ol className="grid grid-cols-5 gap-1.5" aria-label={t('inc.status.title')}>{STEPS.map((s, i) => (
                <li key={s} className="space-y-1.5"><span className={cx('block h-1.5 rounded-full transition-colors', i <= idx ? (s === 'resolved' ? 'bg-signal' : 'bg-brand-gradient') : 'bg-slate-200')} /><span className={cx('block text-[0.6875rem] leading-tight sm:text-xs', i === idx ? 'font-semibold text-midnight' : 'max-sm:sr-only', i < idx ? 'text-slate-600' : i > idx ? 'text-slate-400' : '')}>{t(`istatus.${s}`)}</span></li>))}</ol>
              {v.status === 'coming' && v.etaMinutes && <p className="mt-3 text-sm font-medium text-cobalt">{t('status.coming.eta', { n: v.etaMinutes })}</p>}</div>
          </section>

          {!closed && (
            <section aria-labelledby="resp" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgb(var(--c-ink)/.05)] sm:p-7">
              <h2 id="resp">{t('inc.respond')}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button type="button" disabled={busy} onClick={() => respond({ action: 'predefined', predefined: 'coming_now' })} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-brand-gradient px-5 font-semibold text-white shadow-glow hover:brightness-110 disabled:opacity-60"><Check className="h-4 w-4" aria-hidden />{t('inc.coming')}</button>
                <button type="button" disabled={busy} onClick={() => respond({ action: 'acknowledge' })} className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 font-semibold hover:bg-slate-50 disabled:opacity-60">{t('inc.ack')}</button>
              </div>
              <p className="mb-2 mt-6 text-sm font-medium text-slate-700">{t('inc.eta.title')}</p>
              <div className="flex flex-wrap items-center gap-2">{[5, 10, 15, 30].map((m) => <button key={m} type="button" disabled={busy} className={chip} onClick={() => respond({ action: 'coming', etaMinutes: m })}>{m} {t('inc.min')}</button>)}
                <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (eta) respond({ action: 'coming', etaMinutes: Number(eta) }); }}><label className="sr-only" htmlFor="eta">{t('inc.eta')}</label>
                  <input id="eta" type="number" min={1} max={240} inputMode="numeric" value={eta} onChange={(e) => setEta(e.target.value)} placeholder="…" className="min-h-[40px] w-20 rounded-full border border-slate-300 bg-white px-3 text-center text-sm" /><button type="submit" disabled={!eta || busy} className={chip}>{t('inc.eta.send')}</button></form></div>
              <p className="mb-2 mt-6 text-sm font-medium text-slate-700">{t('inc.reply.title')}</p>
              <div className="flex flex-wrap gap-2">{(['five_minutes', 'cannot_move_now', 'not_my_vehicle', 'sorry_thanks'] as const).map((p) => <button key={p} type="button" disabled={busy} className={chip} onClick={() => respond({ action: 'predefined', predefined: p })}>{t(`reply.${p}`)}</button>)}</div>
              <div className="mt-7 border-t border-slate-100 pt-5"><button type="button" disabled={busy} onClick={() => respond({ action: 'resolve' })} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-signal px-5 font-semibold text-midnight hover:brightness-95 disabled:opacity-60"><Check className="h-4 w-4" aria-hidden />{t('inc.resolve')}</button></div>
            </section>
          )}
          {closed && <Alert tone={v.status === 'resolved' ? 'success' : 'info'} title={t(`istatus.${v.status}`)}>{t(`status.${v.status}.d`)}</Alert>}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-8">
          <section aria-labelledby="conv" className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgb(var(--c-ink)/.05)]">
            <div className="border-b border-slate-100 p-5"><h2 id="conv">{t('inc.conversation')}</h2><p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{t('inc.relay')}</p></div>
            <div className="min-h-[180px] flex-1 space-y-2 p-5" aria-live="polite">
              {v.messages.length === 0 && <p className="py-6 text-center text-sm text-slate-500">{t('inc.noMessages')}</p>}
              {v.messages.map((m) => <p key={m.id} dir="auto" className={cx('max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.95rem]', m.from === 'recipient' ? 'ms-auto bg-brand-gradient text-white' : 'bg-slate-100')}>{m.kind === 'predefined' && m.code ? t(`reply.${m.code}`) : m.body}</p>)}
            </div>
            {!closed && <form className="flex items-end gap-2 border-t border-slate-100 p-4" onSubmit={(e) => { e.preventDefault(); act(async () => { await api('POST', `/inbox/${v.id}/messages`, { body: msg }); setMsg(''); }); }}>
              <label className="sr-only" htmlFor="m">{t('inc.message')}</label><Textarea id="m" rows={2} maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={t('inc.message')} className="!min-h-[44px] resize-none" />
              <Button type="submit" disabled={!msg.trim()} busy={busy} aria-label={t('status.followup.send')} className="!px-3"><Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden /></Button></form>}
          </section>
          {err && <Alert tone="danger">{err}</Alert>}
          <button type="button" onClick={() => setAbuse(true)} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-danger"><Ban className="h-4 w-4" aria-hidden />{t('inc.abuse')}</button>
          {abuse && <Alert tone="info" title={t('inc.abuse.title')}><div className="mt-2 flex flex-wrap gap-2">{(['harassment', 'false_report', 'spam', 'threat'] as const).map((r) => <Button key={r} size="sm" variant="secondary" onClick={() => act(async () => { await api('POST', `/inbox/${v.id}/abuse`, { reason: r, block: true }); setAbuse(false); })}>{t(`abuse.${r}`)} · {t('inc.block')}</Button>)}</div></Alert>}
        </aside>
      </div>
    </div>
  );
}
