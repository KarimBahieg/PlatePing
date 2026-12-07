import { useState } from 'react';
import { Share } from 'react-native';
import { router } from 'expo-router';
import { api, ApiError, setToken } from '../src/api';
import { Button, Field, H1, Notice, P, Screen } from '../src/ui';
import { t } from '../src/i18n';

/** Privacy & security settings, data export and account deletion. */
export default function Privacy() {
  const [pw, setPw] = useState(''); const [confirm, setConfirm] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (
    <Screen>
      <H1>{t('privacy')}</H1>
      <P muted>PlatePing never shows your phone number or email to people who contact you, and never shows you theirs.</P>
      <Button title={t('exportData')} variant="secondary" onPress={async () => { const d = await api('GET', '/me/export'); await Share.share({ message: JSON.stringify(d, null, 2), title: 'plateping-data-export.json' }); }} />
      {err && <Notice tone="danger" text={err} />}
      {!confirm ? <Button title={t('deleteAccount')} variant="danger" onPress={() => setConfirm(true)} /> : <>
        <Notice tone="warn" text={t('deleteConfirm')} />
        <Field label={t('password')} value={pw} onChangeText={setPw} secureTextEntry />
        <Button title={t('deleteAccount')} variant="danger" disabled={!pw} onPress={async () => { try { await api('POST', '/me/delete', { password: pw }); await setToken(null); router.replace('/'); } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); } }} /></>}
    </Screen>
  );
}
