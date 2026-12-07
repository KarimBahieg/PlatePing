import { useState } from 'react';
import { router } from 'expo-router';
import { api, ApiError } from '../src/api';
import { Button, Field, Notice, Screen } from '../src/ui';
import { t } from '../src/i18n';

/** Account recovery: request a code, then set a new password. The server answers identically for unknown accounts. */
export default function ForgotPassword() {
  const [id, setId] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState('');
  const [step, setStep] = useState<'ask' | 'reset' | 'done'>('ask'); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); } };
  if (step === 'done') return <Screen><Notice text={t('resetDone')} /><Button title={t('signin')} onPress={() => router.replace('/sign-in')} /></Screen>;
  return (
    <Screen>
      <Field label={t('email')} value={id} onChangeText={setId} autoCapitalize="none" autoComplete="username" editable={step === 'ask'} />
      {step === 'reset' && <>
        <Notice text="If that matches an account, we sent a 6-digit code." />
        <Field label={t('code')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" />
        <Field label={t('newPassword')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" />
      </>}
      {err && <Notice tone="danger" text={err} />}
      {step === 'ask'
        ? <Button title={t('resetSend')} busy={busy} disabled={id.length < 3} onPress={() => run(async () => { await api('POST', '/auth/forgot-password', { identifier: id }); setStep('reset'); })} />
        : <Button title={t('resetSet')} busy={busy} disabled={code.length !== 6 || pw.length < 10} onPress={() => run(async () => { await api('POST', '/auth/reset-password', { identifier: id, code, newPassword: pw }); setStep('done'); })} />}
    </Screen>
  );
}
