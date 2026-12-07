'use client';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Field, Textarea, cx } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';

interface View { status: 'pending' | 'acknowledged' | 'coming' | 'resolved' | 'expired'; statusText: string; etaMinutes: number | null; createdAt: string; messages: Array<{ id: string; from: string; kind: string; code: string | null; body: string; at: string }>; canFollowUp: boolean; category: string }
const ORDER = ['pending', 'acknowledged', 'coming', 'resolved'] as const;

export function StatusView({ token }: { token: string }) {
  const { t, locale } = useT();
  const [v, setV] = useState<View | null>(null);
  const [missing, setMissing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [abuse, setAbuse] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setV(await api<View>('GET', `/reports/${token}`)); } catch (e) { if (e instanceof ApiError && e.status === 404) setMissing(true); }
  }, [token]);
  useEffect(() => { load(); const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 5000); return () => clearInterval(id); }, [load]);

  if (missing) return <Alert tone="warning" title={t('status.gone.title')}>{t('status.gone')}</Alert>;
  if (!v) return <p className="text-slate-600" role="status">{t('common.loading')}</p>;

  const idx = v.status === 'expired' ? 0 : ORDER.indexOf(v.status as any);
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); await load(); } catch (e) { setErr(e instanceof ApiError ? e.message : t('err.network')); } finally { setBusy(false); } };

  return (
    <div className="space-y-8">
      <div aria-live="polite">
        <Badge tone={v.status === 'resolved' ? 'success' : v.status === 'expired' ? 'warning' : v.status === 'pending' ? 'neutral' : 'info'}>{t(`status.${v.status}`)}</Badge>
        <p className="mt-3 font-display text-h2 font-bold">{v.status === 'coming' && v.etaMinutes ? t('status.coming.eta', { n: v.etaMinutes }) : t(`status.${v.status}.t`)}</p>
        <p className="mt-2 max-w-lg text-slate-600">{t(`status.${v.status}.d`)}</p>
      </div>

      <ol className="grid grid-cols-4 gap-2" aria-label="Progress">
        {ORDER.map((s, i) => (
          <li key={s} className="space-y-2">
            <span className={cx('block h-1.5 rounded-full', i <= idx && v.status !== 'expired' ? (s === 'resolved' ? 'bg-signal' : 'bg-electric') : 'bg-slate-200')} />
            <span className={cx('block text-[0.8125rem]', i <= idx ? 'font-medium text-midnight' : 'text-slate-500')}>{t(`status.step.${s}`)}</span>
          </li>
        ))}
      </ol>

      {v.messages.length > 0 && (
        <section aria-label={t('status.messages')} className="space-y-2">
          <h2 className="font-display text-lg font-semibold">{t('status.messages')}</h2>
          {v.messages.map((m) => (
            <p key={m.id} dir="auto" className={cx('max-w-md rounded-2xl px-4 py-2.5 text-[0.95rem]', m.from === 'reporter' ? 'ms-auto bg-electric text-white' : 'bg-slate-100')}>
              {m.kind === 'predefined' && m.code ? t(`reply.${m.code}`) : m.body}
            </p>
          ))}
        </section>
      )}

      {v.canFollowUp && (
        <form onSubmit={(e) => { e.preventDefault(); act(async () => { await api('POST', `/reports/${token}/messages`, { body: msg }); setMsg(''); }); }} className="space-y-3">
          <Field id="fu" label={t('status.followup')} hint={t('status.followup.hint')}>{(p) => <Textarea {...p} rows={2} maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} />}</Field>
          <Button type="submit" variant="secondary" disabled={!msg.trim()} busy={busy}>{t('status.followup.send')}</Button>
        </form>
      )}
      {err && <Alert tone="danger">{err}</Alert>}

      <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-6">
        {!['resolved', 'expired'].includes(v.status) && <Button variant="signal" onClick={() => act(() => api('POST', `/reports/${token}/resolve`, {}))} busy={busy}>{t('status.resolve')}</Button>}
        <Button variant="ghost" onClick={() => setAbuse(true)}>{t('status.misuse')}</Button>
      </div>
      {abuse && (
        <Alert tone="info" title={t('status.misuse.title')}>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['harassment', 'false_report', 'spam', 'other'] as const).map((r) => <Button key={r} size="sm" variant="secondary" onClick={() => act(async () => { await api('POST', `/reports/${token}/abuse`, { reason: r, block: false }); setAbuse(false); })}>{t(`abuse.${r}`)}</Button>)}
          </div>
        </Alert>
      )}
      <p className="text-[0.8125rem] text-slate-500">{t('status.privacy')}</p>
    </div>
  );
}
