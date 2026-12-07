import { useEffect, useState } from 'react';
import { api, ApiError } from '../src/api';
import { useAuth } from '../src/auth';
import { Button, Field, H1, Notice, Screen } from '../src/ui';
import { t } from '../src/i18n';

/** Profile, password change, other-device sign-out and a support form. */
export default function Profile() {
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user?.displayName ?? ''); const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [support, setSupport] = useState('');
  const [msg, setMsg] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null); const [sessions, setSessions] = useState(0);
  useEffect(() => { api('GET', '/me/sessions').then((s) => setSessions(s.length)).catch(() => {}); }, []);
  const run = async (fn: () => Promise<void>, ok: string) => { setMsg(null); try { await fn(); setMsg({ tone: 'info', text: ok }); } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : String(e) }); } };
  return (
    <Screen>
      <H1>{t('profile')}</H1>
      {msg && <Notice tone={msg.tone} text={msg.text} />}
      <Field label={t('name')} value={name} onChangeText={setName} />
      <Button title={t('save')} variant="secondary" onPress={() => run(async () => { await api('PATCH', '/me', { displayName: name }); await refresh(); }, t('saved'))} />
      <Field label={t('currentPw')} value={cur} onChangeText={setCur} secureTextEntry />
      <Field label={t('newPassword')} value={next} onChangeText={setNext} secureTextEntry />
      <Button title={t('changePw')} variant="secondary" disabled={!cur || next.length < 10} onPress={() => run(async () => { await api('POST', '/me/password', { currentPassword: cur, newPassword: next }); setCur(''); setNext(''); }, t('saved'))} />
      {sessions > 1 && <Button title={t('sessions')} variant="secondary" onPress={() => run(async () => { await api('POST', '/me/sessions/revoke-others', {}); setSessions(1); }, t('saved'))} />}
      <H1>{t('support')}</H1>
      <Field label={t('supportMsg')} value={support} onChangeText={setSupport} multiline maxLength={2000} />
      <Button title={t('send')} disabled={support.trim().length < 10} onPress={() => run(async () => { await api('POST', '/support', { category: 'help', message: support, locale: 'en' }); setSupport(''); }, t('supportSent'))} />
    </Screen>
  );
}
