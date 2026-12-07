'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input, Select } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';
import { safeNext } from '@/lib/safe-next';

function CodeStep({ identifier, onDone, resend }: { identifier: string; onDone: () => void; resend?: () => Promise<void> }) {
  const { t } = useT();
  const [code, setCode] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await api('POST', '/auth/verify-contact', { identifier, code }); onDone(); } catch (x) { setErr(x instanceof ApiError ? x.message : t('err.network')); setBusy(false); } }}>
      <Alert tone="info" title={t('auth.code.title')}>{t('auth.code.body', { to: identifier })}</Alert>
      <Field id="otp" label={t('auth.code')} error={err}>{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-center text-2xl tracking-[0.5em]" autoFocus />}</Field>
      <Button type="submit" size="lg" className="w-full" busy={busy} disabled={code.length !== 6}>{t('auth.verify')}</Button>
      {resend && <Button type="button" variant="ghost" onClick={resend}>{t('auth.resend')}</Button>}
    </form>
  );
}

export function SignUpForm({ next }: { next?: string }) {
  const { t, locale } = useT(); const router = useRouter();
  const [via, setVia] = useState<'email' | 'phone'>('email');
  const [f, setF] = useState({ displayName: '', email: '', phone: '', password: '', terms: false, sms: false });
  const [err, setErr] = useState<Record<string, string>>({}); const [top, setTop] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  const identifier = via === 'email' ? f.email : f.phone;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  if (sent) return <CodeStep identifier={identifier} onDone={() => { router.push(safeNext(next, '/app/vehicles/new')); router.refresh(); }} />;
  return (
    <form className="space-y-5" noValidate onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr({}); setTop(null);
      try {
        await api('POST', '/auth/sign-up', { displayName: f.displayName, ...(via === 'email' ? { email: f.email } : { phone: f.phone }), password: f.password, acceptTerms: f.terms || undefined, smsConsent: via === 'phone' && f.sms, locale });
        setSent(true);
      } catch (x) {
        if (x instanceof ApiError && x.code === 'validation_failed') setErr(Object.fromEntries((x.details as any[]).map((d) => [d.path.split('.')[0] || 'form', d.message])));
        else setTop(x instanceof ApiError ? x.message : t('err.network'));
      } finally { setBusy(false); }
    }}>
      <Field id="su-name" label={t('auth.name')} error={err.displayName}>{(p) => <Input {...p} autoComplete="name" value={f.displayName} onChange={set('displayName')} required />}</Field>
      <div role="radiogroup" aria-label={t('auth.via')} className="flex gap-2">
        {(['email', 'phone'] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={via === v} onClick={() => setVia(v)} className={`min-h-[44px] flex-1 rounded-[10px] text-sm font-semibold ring-1 ring-inset ${via === v ? 'bg-electric text-white ring-electric' : 'bg-white text-slate-700 ring-slate-300'}`}>{t(`auth.via.${v}`)}</button>)}
      </div>
      {via === 'email'
        ? <Field id="su-email" label={t('auth.email')} error={err.email}>{(p) => <Input {...p} type="email" autoComplete="email" value={f.email} onChange={set('email')} required />}</Field>
        : <Field id="su-phone" label={t('auth.phone')} hint={t('auth.phone.hint')} error={err.phone}>{(p) => <Input {...p} type="tel" dir="ltr" autoComplete="tel" placeholder="+20 100 000 0000" value={f.phone} onChange={set('phone')} required />}</Field>}
      <Field id="su-pw" label={t('auth.password')} hint={t('auth.password.hint')} error={err.password}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required />}</Field>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-electric" checked={f.terms} onChange={set('terms')} /><span>{t('auth.terms.a')} <Link href="/terms" className="text-electric underline">{t('footer.terms')}</Link> {t('auth.terms.b')} <Link href="/privacy" className="text-electric underline">{t('footer.privacy')}</Link>.</span></label>
      {err.acceptTerms && <p role="alert" className="text-sm font-medium text-danger">{t('auth.terms.required')}</p>}
      {via === 'phone' && <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-electric" checked={f.sms} onChange={set('sms')} /><span>{t('auth.sms.consent')}</span></label>}
      {top && <Alert tone="danger">{top}</Alert>}
      <Button type="submit" size="lg" className="w-full" busy={busy}>{t('auth.signup.submit')}</Button>
      <p className="text-center text-sm text-slate-600">{t('auth.have')} <Link href="/sign-in" className="font-semibold text-electric">{t('nav.signin')}</Link></p>
    </form>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const { t } = useT(); const router = useRouter();
  const [id, setId] = useState(''); const [pw, setPw] = useState(''); const [totp, setTotp] = useState('');
  const [needMfa, setNeedMfa] = useState(false); const [needCode, setNeedCode] = useState(false); const [suspended, setSuspended] = useState(false);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [appeal, setAppeal] = useState(''); const [appealed, setAppealed] = useState(false);
  const done = () => { router.push(safeNext(next)); router.refresh(); };

  if (needCode) return <CodeStep identifier={id} onDone={done} />;
  return (
    <div className="space-y-5">
      <form className="space-y-5" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(null);
        try { await api('POST', '/auth/sign-in', { identifier: id, password: pw, ...(needMfa ? { totp } : {}) }); done(); }
        catch (x) {
          if (x instanceof ApiError) {
            if (x.code === 'mfa_required') { setNeedMfa(true); setErr(needMfa ? x.message : null); }
            else if (x.code === 'verification_required') setNeedCode(true);
            else if (x.code === 'account_suspended') setSuspended(true);
            else setErr(x.status === 429 ? t('auth.err.rate') : x.message);
          } else setErr(t('err.network'));
          setBusy(false);
        }
      }}>
        <Field id="si-id" label={t('auth.identifier')}>{(p) => <Input {...p} autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} required />}</Field>
        <Field id="si-pw" label={t('auth.password')}>{(p) => <Input {...p} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />}</Field>
        {needMfa && <Field id="si-totp" label={t('auth.totp')} hint={t('auth.totp.hint')}>{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totp} onChange={(e) => setTotp(e.target.value.replace(/\D/g, ''))} autoFocus />}</Field>}
        {err && <Alert tone="danger">{err}</Alert>}
        <Button type="submit" size="lg" className="w-full" busy={busy}>{t('nav.signin')}</Button>
        <p className="text-center text-sm"><Link href="/forgot-password" className="font-semibold text-electric">{t('auth.forgot.link')}</Link></p>
        <p className="text-center text-sm text-slate-600">{t('auth.new')} <Link href="/sign-up" className="font-semibold text-electric">{t('nav.signup')}</Link></p>
      </form>
      {suspended && (
        <div className="space-y-3 border-t border-slate-200 pt-5">
          <Alert tone="warning" title={t('appeal.title')}>{t('appeal.body')}</Alert>
          {appealed ? <Alert tone="success">{t('appeal.sent')}</Alert> : (
            <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { await api('POST', '/appeals', { identifier: id, password: pw, kind: 'account', message: appeal }); setAppealed(true); } catch (x) { setErr(x instanceof ApiError ? x.message : t('err.network')); } }}>
              <Field id="ap" label={t('appeal.message')}>{(p) => <textarea {...p} rows={4} minLength={10} className="block w-full rounded-[10px] bg-white p-3 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-electric" value={appeal} onChange={(e) => setAppeal(e.target.value)} />}</Field>
              <Button type="submit" variant="secondary" disabled={appeal.trim().length < 10}>{t('appeal.submit')}</Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
