import { useState } from 'react';
import { router, Link } from 'expo-router';
import { ApiError } from '../src/api';
import { useAuth } from '../src/auth';
import { Button, Field, Notice, Screen } from '../src/ui';
import { t } from '../src/i18n';

export default function SignIn() {
  const { signIn, verify } = useAuth();
  const [id, setId] = useState(''); const [pw, setPw] = useState(''); const [needCode, setNeedCode] = useState(false); const [code, setCode] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); router.replace('/(tabs)'); } catch (e) { if (e instanceof ApiError && e.code === 'verification_required') setNeedCode(true); else setErr(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); } };
  return (
    <Screen>
      {!needCode ? <>
        <Field label={t('email')} value={id} onChangeText={setId} autoCapitalize="none" autoComplete="username" />
        <Field label={t('password')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" />
        {err && <Notice tone="danger" text={err} />}
        <Button title={t('signin')} busy={busy} onPress={() => run(() => signIn(id, pw))} />
        <Link href="/forgot-password" style={{ color: '#2563EB', fontWeight: '600', textAlign: 'center', paddingVertical: 8 }}>{t('forgot')}</Link>
      </> : <>
        <Notice text="Enter the code we sent to verify your contact details." />
        <Field label={t('code')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
        {err && <Notice tone="danger" text={err} />}
        <Button title={t('verify')} busy={busy} disabled={code.length !== 6} onPress={() => run(() => verify(id, code))} />
      </>}
    </Screen>
  );
}
