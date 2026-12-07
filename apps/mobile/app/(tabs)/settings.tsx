import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api, ApiError } from '../../src/api';
import { useAuth } from '../../src/auth';
import { Button, Field, H1, Notice, Screen, Spinner } from '../../src/ui';
import { t } from '../../src/i18n';
import { c } from '../../src/theme';

/** Notification settings + entry points to privacy/security, help and sign-out. */
export default function Settings() {
  const { user, signOut, lang, setLang } = useAuth();
  const [p, setP] = useState<any>(null); const [msg, setMsg] = useState<{ t: 'info' | 'danger'; s: string } | null>(null);
  useEffect(() => { api('GET', '/me/preferences').then(setP); }, []);
  if (!p) return <Spinner />;
  const row = (k: 'push' | 'email' | 'sms', label: string, off?: boolean) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 }}><Text style={{ fontSize: 16, color: c.midnight }}>{label}</Text>
      <Switch accessibilityLabel={label} disabled={off} value={p.channels[k] && !off} onValueChange={(v) => setP({ ...p, channels: { ...p.channels, [k]: v } })} /></View>);
  return (
    <Screen>
      <H1>{t('settings')}</H1>
      {row('push', t('push'))}{row('email', t('emailCh'), !user?.emailVerified)}{row('sms', t('sms'), !user?.phoneVerified)}
      <Field label={`${t('quiet')} — ${t('from')}`} value={p.quietStart ?? ''} onChangeText={(v) => setP({ ...p, quietStart: v || null })} placeholder="22:00" />
      <Field label={`${t('quiet')} — ${t('to')}`} value={p.quietEnd ?? ''} onChangeText={(v) => setP({ ...p, quietEnd: v || null })} placeholder="07:00" />
      {msg && <Notice tone={msg.t} text={msg.s} />}
      <Button title={t('save')} onPress={async () => { try { await api('PUT', '/me/preferences', { channels: p.channels, quietStart: p.quietStart, quietEnd: p.quietEnd, emergencyEscalation: p.emergencyEscalation, language: lang }); setMsg({ t: 'info', s: t('saved') }); } catch (e) { setMsg({ t: 'danger', s: e instanceof ApiError ? e.message : String(e) }); } }} />
      <Button title={t('language')} variant="secondary" onPress={() => setLang(lang === 'ar' ? 'en' : 'ar')} />
      <Button title={t('profile')} variant="secondary" onPress={() => router.push('/profile')} />
      <Button title={t('privacy')} variant="secondary" onPress={() => router.push('/privacy')} />
      <Button title={t('help')} variant="secondary" onPress={() => router.push('/help')} />
      <Button title={t('signout')} variant="secondary" onPress={async () => { await signOut(); router.replace('/'); }} />
    </Screen>
  );
}
