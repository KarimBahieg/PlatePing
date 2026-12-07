'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Field, Input, Select } from '@plateping/ui';
import { api, ApiError } from '@/lib/api';
import { useT } from './locale-provider';

export function PrefsForm({ initial, vehicleId, emailOk, phoneOk }: { initial: { channels: { push: boolean; email: boolean; sms: boolean }; quietStart: string | null; quietEnd: string | null; emergencyEscalation: boolean; language: string }; vehicleId?: string; emailOk: boolean; phoneOk: boolean }) {
  const { t } = useT(); const router = useRouter();
  const [ch, setCh] = useState(initial.channels); const [qs, setQs] = useState(initial.quietStart ?? ''); const [qe, setQe] = useState(initial.quietEnd ?? '');
  const [esc, setEsc] = useState(initial.emergencyEscalation); const [lang, setLang] = useState(initial.language);
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const box = (k: 'push' | 'email' | 'sms', disabled = false, note?: string) => (
    <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-electric" disabled={disabled} checked={ch[k] && !disabled} onChange={(e) => setCh({ ...ch, [k]: e.target.checked })} />
      <span><span className="font-medium">{t(`ch.${k}`)}</span>{note && <span className="block text-sm text-slate-500">{note}</span>}</span></label>
  );
  return (
    <form className="max-w-xl space-y-6" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setMsg(null);
      try { await api('PUT', '/me/preferences', { vehicleId: vehicleId ?? null, channels: ch, quietStart: qs || null, quietEnd: qe || null, emergencyEscalation: esc, language: lang }); setMsg({ tone: 'success', text: t('settings.saved') }); router.refresh(); }
      catch (x) { setMsg({ tone: 'danger', text: x instanceof ApiError ? x.message : t('err.network') }); } finally { setBusy(false); }
    }}>
      <fieldset className="space-y-3"><legend className="mb-1 font-display text-lg font-semibold">{t('settings.channels')}</legend>
        {box('push', false, t('ch.push.d'))}{box('email', !emailOk, emailOk ? undefined : t('ch.needVerify'))}{box('sms', !phoneOk, phoneOk ? t('ch.sms.d') : t('ch.needPhone'))}
      </fieldset>
      <fieldset className="space-y-3"><legend className="mb-1 font-display text-lg font-semibold">{t('settings.quiet')}</legend>
        <p className="text-sm text-slate-600">{t('settings.quiet.d')}</p>
        <div className="grid grid-cols-2 gap-3"><Field id="qs" label={t('settings.quiet.from')}>{(p) => <Input {...p} type="time" value={qs} onChange={(e) => setQs(e.target.value)} />}</Field><Field id="qe" label={t('settings.quiet.to')}>{(p) => <Input {...p} type="time" value={qe} onChange={(e) => setQe(e.target.value)} />}</Field></div>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-electric" checked={esc} onChange={(e) => setEsc(e.target.checked)} /><span><span className="font-medium">{t('settings.escalation')}</span><span className="block text-sm text-slate-500">{t('settings.escalation.d')}</span></span></label>
      </fieldset>
      <Field id="lang" label={t('settings.language')}>{(p) => <Select {...p} value={lang} onChange={(e) => setLang(e.target.value)}><option value="en">English</option><option value="ar">العربية</option></Select>}</Field>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Button type="submit" busy={busy}>{t('common.save')}</Button>
    </form>
  );
}
