import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api, ApiError } from '../src/api';
import { Badge, Button, Field, Notice, P, Screen } from '../src/ui';
import { getLocale, t } from '../src/i18n';
import { c } from '../src/theme';
import { Pressable, Text } from 'react-native';

const CATS = ['blocking', 'lights', 'window', 'alarm', 'safety', 'other'];
/** Reporter flow — no account needed. The server returns the same response for every plate. */
export default function Report() {
  const [j, setJ] = useState('ZZ'); const [plate, setPlate] = useState(''); const [cat, setCat] = useState('blocking'); const [msg, setMsg] = useState('');
  const [cats, setCats] = useState<string[]>(['blocking']); const [token, setToken] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [captcha, setCaptcha] = useState(false);
  const [status, setStatus] = useState<any>(null); const key = useRef(Math.random().toString(36).slice(2) + Date.now());
  useEffect(() => { api('GET', '/meta').then((m) => setCats(m.categories.map((x: any) => x.code))).catch(() => {}); }, []);
  useEffect(() => { if (!token) return; const load = () => api('GET', `/reports/${token}`).then(setStatus).catch(() => {}); load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, [token]);

  if (token) return (
    <Screen>
      <Notice text={t('acceptedD')} />
      {status && <><Badge tone={status.status === 'resolved' ? 'success' : 'info'} text={t(status.status === 'pending' ? 'pending' : status.status === 'acknowledged' ? 'acknowledged' : status.status === 'coming' ? 'comingS' : status.status === 'resolved' ? 'resolvedS' : 'expired')} />
        {status.etaMinutes ? <P>≈ {status.etaMinutes} min</P> : null}
        {status.messages.map((m: any) => <P key={m.id} muted>{m.from}: {m.body}</P>)}
        {!['resolved', 'expired'].includes(status.status) && <Button title={t('mark')} variant="signal" onPress={() => api('POST', `/reports/${token}/resolve`, {}).then(() => setStatus({ ...status, status: 'resolved' }))} />}</>}
    </Screen>);
  return (
    <Screen>
      <Field label={t('jurisdiction')} value={j} onChangeText={(v) => setJ(v.toUpperCase())} autoCapitalize="characters" />
      <Field label={t('plate')} value={plate} onChangeText={setPlate} autoCapitalize="characters" autoCorrect={false} />
      <View style={{ gap: 8 }}>{CATS.filter((x) => cats.includes(x)).map((x) => <Pressable key={x} accessibilityRole="radio" accessibilityState={{ selected: cat === x }} onPress={() => setCat(x)} style={{ padding: 14, borderRadius: 10, borderWidth: 2, borderColor: cat === x ? c.electric : c.slate300, backgroundColor: cat === x ? c.electric50 : c.white }}><Text style={{ color: c.midnight, fontSize: 16 }}>{t(`cat.${x}`)}</Text></Pressable>)}</View>
      <Field label={t('message')} value={msg} onChangeText={setMsg} multiline maxLength={240} />
      {captcha && <Notice tone="warn" text="Extra verification is required. Please use the web version at plateping.example/report to continue." />}
      {err && <Notice tone="danger" text={err} />}
      <Button title={t('send')} busy={busy} disabled={!plate.trim()} onPress={async () => { setBusy(true); setErr(null); try { const r = await api('POST', '/reports', { jurisdiction: j, plate, category: cat, message: msg || undefined, locale: getLocale() }, { 'idempotency-key': key.current }); setToken(r.incidentToken); } catch (e) { if (e instanceof ApiError && e.code === 'captcha_required') setCaptcha(true); else setErr(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); } }} />
      <P muted>{t('acceptedD')}</P>
    </Screen>
  );
}
