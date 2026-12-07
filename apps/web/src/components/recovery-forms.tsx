'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input, Select, Textarea } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';

export function ForgotPasswordForm() {
  const { t } = useT(); const router = useRouter();
  const [id, setId] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState('');
  const [step, setStep] = useState<'ask' | 'reset' | 'done'>('ask'); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e instanceof ApiError ? (e.status === 429 ? t('auth.err.rate') : e.code === 'validation_failed' ? t('auth.password.hint') : e.message) : t('err.network')); } finally { setBusy(false); } };
  if (step === 'done') return <div className="space-y-4"><Alert tone="success" title={t('auth.reset.done')}>{t('auth.reset.done.d')}</Alert><Link className="font-semibold text-electric" href="/sign-in">{t('nav.signin')}</Link></div>;
  if (step === 'reset') return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', '/auth/reset-password', { identifier: id, code, newPassword: pw }); setStep('done'); router.refresh(); }); }}>
      <Alert tone="info" title={t('auth.code.title')}>{t('auth.forgot.sent', { to: id })}</Alert>
      <Field id="rc" label={t('auth.code')}>{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />}</Field>
      <Field id="rp" label={t('auth.reset.newpw')} hint={t('auth.password.hint')}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
      {err && <Alert tone="danger">{err}</Alert>}
      <Button type="submit" size="lg" className="w-full" busy={busy} disabled={code.length !== 6 || pw.length < 10}>{t('auth.reset.submit')}</Button>
    </form>
  );
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', '/auth/forgot-password', { identifier: id }); setStep('reset'); }); }}>
      <Field id="fi" label={t('auth.identifier')}>{(p) => <Input {...p} autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} required />}</Field>
      {err && <Alert tone="danger">{err}</Alert>}
      <Button type="submit" size="lg" className="w-full" busy={busy}>{t('auth.forgot.submit')}</Button>
      <p className="text-center text-sm"><Link className="font-semibold text-electric" href="/sign-in">{t('nav.signin')}</Link></p>
    </form>
  );
}

export function ProfileForm({ initial }: { initial: { displayName: string; locale: string; timezone: string } }) {
  const { t } = useT(); const router = useRouter();
  const [f, setF] = useState(initial); const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC', 'Africa/Cairo', 'Asia/Riyadh', 'Asia/Dubai', 'Europe/London'];
  return (
    <form className="max-w-md space-y-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setMsg(null); try { await api('PATCH', '/me', f); document.cookie = `pp_locale=${f.locale}; Path=/; Max-Age=31536000; SameSite=Lax`; setMsg({ tone: 'success', text: t('settings.saved') }); router.refresh(); } catch (x) { setMsg({ tone: 'danger', text: x instanceof ApiError ? x.message : t('err.network') }); } finally { setBusy(false); } }}>
      <Field id="pn" label={t('auth.name')}>{(p) => <Input {...p} value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} required maxLength={80} />}</Field>
      <Field id="pl" label={t('settings.language')}>{(p) => <Select {...p} value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value })}><option value="en">English</option><option value="ar">العربية</option></Select>}</Field>
      <Field id="pt" label={t('profile.timezone')} hint={t('profile.timezone.hint')}>{(p) => <Select {...p} value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{[...new Set([f.timezone, ...zones])].map((z) => <option key={z} value={z}>{z}</option>)}</Select>}</Field>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Button type="submit" busy={busy}>{t('common.save')}</Button>
    </form>
  );
}

export function SecurityPanel({ sessions }: { sessions: Array<{ id: string; device: string; lastSeenAt: string; current: boolean }> }) {
  const { t } = useT(); const router = useRouter();
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); setMsg(null); try { await fn(); if (ok) setMsg({ tone: 'success', text: ok }); router.refresh(); } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? (e.code === 'validation_failed' ? t('auth.password.hint') : e.message) : t('err.network') }); } finally { setBusy(false); } };
  return (
    <div className="space-y-10">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', '/me/password', { currentPassword: cur, newPassword: next }); setCur(''); setNext(''); }, t('security.changed')); }}>
        <h2 className="font-display text-h2 font-bold">{t('security.password')}</h2>
        <Field id="cp" label={t('security.current')}>{(p) => <Input {...p} type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />}</Field>
        <Field id="np2" label={t('auth.reset.newpw')} hint={t('auth.password.hint')}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}</Field>
        <Button type="submit" busy={busy} disabled={!cur || next.length < 10}>{t('security.change')}</Button>
        <p className="text-sm text-slate-600">{t('security.change.note')}</p>
      </form>
      <section className="space-y-3">
        <h2 className="font-display text-h2 font-bold">{t('security.sessions')}</h2>
        <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">{sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><span><span className="text-sm">{s.device}</span><span className="block text-xs text-slate-500">{t('security.lastSeen')} {new Date(s.lastSeenAt).toLocaleString()}</span></span>
            {s.current ? <span className="text-sm font-semibold text-success">{t('security.current.session')}</span> : <Button size="sm" variant="secondary" onClick={() => run(() => api('DELETE', `/me/sessions/${s.id}`))}>{t('security.revoke')}</Button>}</li>))}</ul>
        {sessions.length > 1 && <Button variant="secondary" onClick={() => run(() => api('POST', '/me/sessions/revoke-others', {}), t('security.revoked'))}>{t('security.revokeOthers')}</Button>}
      </section>
    </div>
  );
}

export function SupportForm({ defaultCategory = 'help', replyTo }: { defaultCategory?: string; replyTo?: string | null }) {
  const { t, locale } = useT();
  const [f, setF] = useState({ category: defaultCategory, message: '', replyTo: replyTo ?? '' }); const [done, setDone] = useState(false); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  if (done) return <Alert tone="success" title={t('support.received')}>{t('support.received.d')}</Alert>;
  return (
    <form className="max-w-xl space-y-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api('POST', '/support', { category: f.category, message: f.message, replyTo: f.replyTo || undefined, locale }); setDone(true); } catch (x) { setErr(x instanceof ApiError ? (x.status === 429 ? t('report.err.rate') : x.code === 'validation_failed' ? t('support.invalid') : x.message) : t('err.network')); } finally { setBusy(false); } }}>
      <Field id="sc" label={t('support.category')}>{(p) => <Select {...p} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{['help', 'verification', 'abuse', 'privacy', 'country', 'other'].map((c) => <option key={c} value={c}>{t(`support.cat.${c}`)}</option>)}</Select>}</Field>
      <Field id="sm" label={t('support.message')} hint={t('support.message.hint')}>{(p) => <Textarea {...p} rows={5} maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} required />}</Field>
      <Field id="sr" label={t('support.reply')} hint={t('support.reply.hint')}>{(p) => <Input {...p} type="email" dir="ltr" value={f.replyTo} onChange={(e) => setF({ ...f, replyTo: e.target.value })} />}</Field>
      {err && <Alert tone="danger">{err}</Alert>}
      <Button type="submit" size="lg" busy={busy} disabled={f.message.trim().length < 10}>{t('support.submit')}</Button>
    </form>
  );
}
