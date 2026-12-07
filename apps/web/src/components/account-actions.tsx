'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';

export function SignOutButton() {
  const { t } = useT(); const router = useRouter();
  return <button type="button" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10" onClick={async () => { await api('POST', '/auth/sign-out', {}); router.push('/'); router.refresh(); }}>{t('app.signout')}</button>;
}
export function InviteActions({ id }: { id: string }) {
  const { t } = useT(); const router = useRouter();
  const go = (accept: boolean) => async () => { await api('POST', `/me/invites/${id}`, { accept }); router.refresh(); };
  return <div className="mt-2 flex gap-2"><Button size="sm" onClick={go(true)}>{t('app.invite.accept')}</Button><Button size="sm" variant="secondary" onClick={go(false)}>{t('app.invite.decline')}</Button></div>;
}

export function AccountActions({ emailPending, phone, phonePending, mfa }: { emailPending: boolean; phone: string | null; phonePending: boolean; mfa: { adminRole: string | null; enabled: boolean } }) {
  const { t } = useT(); const router = useRouter();
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(null);
  const [code, setCode] = useState({ email: '', phone: '' }); const [newPhone, setNewPhone] = useState(''); const [pw, setPw] = useState(''); const [confirmDel, setConfirmDel] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setMsg(null); try { await fn(); if (ok) setMsg({ tone: 'success', text: ok }); router.refresh(); } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : t('err.network') }); } };
  const verify = (ch: 'email' | 'phone') => (
    <form className="flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(() => api('POST', '/me/contact/verify', { channel: ch, code: code[ch] }), t('account.verified')); }}>
      <Field id={`c-${ch}`} label={t('auth.code')}>{(p) => <Input {...p} inputMode="numeric" maxLength={6} value={code[ch]} onChange={(e) => setCode({ ...code, [ch]: e.target.value.replace(/\D/g, '') })} />}</Field>
      <Button type="submit" variant="secondary" disabled={code[ch].length !== 6}>{t('auth.verify')}</Button>
      <Button type="button" variant="ghost" onClick={() => run(() => api('POST', '/me/contact/resend', { channel: ch }), t('account.codeSent'))}>{t('auth.resend')}</Button>
    </form>
  );
  return (
    <div className="space-y-10">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {emailPending && <section className="space-y-2"><h3 className="font-display text-lg font-semibold">{t('account.verifyEmail')}</h3>{verify('email')}</section>}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-semibold">{t('account.phone')}</h3>
        {phone && !phonePending && <p className="text-sm text-slate-600">{t('account.phone.verified')}</p>}
        {phonePending && verify('phone')}
        <form className="flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(() => api('POST', '/me/phone', { phone: newPhone }), t('account.codeSent')); }}>
          <Field id="np" label={phone ? t('account.phone.change') : t('account.phone.add')}>{(p) => <Input {...p} type="tel" dir="ltr" placeholder="+20 100 000 0000" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />}</Field><Button type="submit" variant="secondary" disabled={newPhone.length < 6}>{t('account.send')}</Button>
        </form>
      </section>
      {mfa.adminRole && <section className="space-y-2"><h3 className="font-display text-lg font-semibold">{t('account.mfa')}</h3><p className="text-sm text-slate-600">{mfa.enabled ? t('account.mfa.on') : t('account.mfa.required')}</p>{!mfa.enabled && <a className="font-semibold text-electric" href="/admin/mfa">{t('account.mfa.setup')}</a>}</section>}
      <section className="space-y-3 border-t border-slate-200 pt-8">
        <h3 className="font-display text-lg font-semibold">{t('account.data')}</h3>
        <p className="max-w-xl text-sm text-slate-600">{t('account.data.d')}</p>
        <a className="inline-flex min-h-[44px] items-center rounded-[10px] bg-white px-4 font-semibold ring-1 ring-inset ring-slate-300 hover:bg-slate-50" href="/api/v1/me/export" download>{t('account.export')}</a>
      </section>
      <section className="space-y-3 rounded-xl bg-red-50 p-5">
        <h3 className="font-display text-lg font-semibold text-red-900">{t('account.delete')}</h3>
        <p className="max-w-xl text-sm text-red-900">{t('account.delete.d')}</p>
        {!confirmDel ? <Button variant="danger" onClick={() => setConfirmDel(true)}>{t('account.delete')}</Button> : (
          <form className="flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('POST', '/me/delete', { password: pw }); router.push('/'); router.refresh(); }); }}>
            <Field id="dpw" label={t('account.delete.confirm')}>{(p) => <Input {...p} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field><Button type="submit" variant="danger" disabled={!pw}>{t('account.delete.final')}</Button>
          </form>
        )}
      </section>
    </div>
  );
}
