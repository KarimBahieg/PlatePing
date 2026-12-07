import { useState } from 'react';
import { router } from 'expo-router';
import { api, ApiError } from '../src/api';
import { useAuth } from '../src/auth';
import { Button, Field, Notice, P, Screen } from '../src/ui';
import { getLocale, t } from '../src/i18n';

export default function SignUp() {
  const { verify } = useAuth();
  const [f, setF] = useState({ name: '', id: '', pw: '' }); const [sent, setSent] = useState(false); const [code, setCode] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); } };
  if (sent) return (
    <Screen><Notice text={`We sent a 6-digit code to ${f.id} if it can receive messages.`} /><Field label={t('code')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" error={err} />
      <Button title={t('verify')} busy={busy} disabled={code.length !== 6} onPress={() => run(async () => { await verify(f.id, code); router.replace('/vehicle/new'); })} /></Screen>);
  const isMail = f.id.includes('@');
  return (
    <Screen>
      <Field label={t('name')} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} autoComplete="name" />
      <Field label={t('email')} value={f.id} onChangeText={(v) => setF({ ...f, id: v })} autoCapitalize="none" keyboardType="email-address" autoComplete="username" />
      <Field label={t('password')} value={f.pw} onChangeText={(v) => setF({ ...f, pw: v })} secureTextEntry autoComplete="new-password" />
      <P muted>By continuing you accept the Terms and Privacy Policy (plateping web). Phone numbers must include the country code.</P>
      {err && <Notice tone="danger" text={err} />}
      <Button title={t('signup')} busy={busy} onPress={() => run(async () => { await api('POST', '/auth/sign-up', { displayName: f.name, ...(isMail ? { email: f.id } : { phone: f.id }), password: f.pw, acceptTerms: true, locale: getLocale() }); setSent(true); })} />
    </Screen>
  );
}
