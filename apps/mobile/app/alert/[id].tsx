import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { api, ApiError } from '../../src/api';
import { Badge, Button, Card, Chip, Field, H1, Notice, P, PlateBadge, Screen, Spinner, Steps } from '../../src/ui';
import { t } from '../../src/i18n';
import { c } from '../../src/theme';

const ORDER = ['sent', 'delivered', 'acknowledged', 'coming', 'resolved'];
/** Alert details: status stepper, one primary action, quick replies and the private relay conversation. */
export default function AlertScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [v, setV] = useState<any>(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => api('GET', `/inbox/${id}`).then(setV).catch((e) => setErr(e instanceof ApiError ? e.message : String(e))), [id]);
  useFocusEffect(useCallback(() => { load(); const i = setInterval(load, 6000); return () => clearInterval(i); }, [load]));
  if (err && !v) return <Screen><Notice tone="danger" text={err} /></Screen>;
  if (!v) return <Spinner />;
  const closed = ['resolved', 'expired'].includes(v.status);
  const act = (b: object) => api('POST', `/inbox/${id}/respond`, b).then(load).catch((e) => setErr(e.message));
  const done = v.status === 'expired' ? 0 : Math.max(1, ORDER.indexOf(v.status) + 1);
  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Badge text={v.status} tone={v.status === 'resolved' ? 'success' : 'info'} />{v.restricted ? <Badge text="Limited verification" tone="warn" /> : null}</View>
        <H1>{t(`cat.${v.category}`)}</H1>
        <PlateBadge plate={v.plate} />
        {v.message ? <Text style={{ fontSize: 16, color: c.slate800, borderStartWidth: 4, borderStartColor: c.cobalt, paddingStart: 10 }}>{v.message}</Text> : null}
        <Text style={{ fontSize: 12, fontWeight: '700', color: c.slate600 }}>{t('whereStands')}</Text>
        <Steps total={5} done={done} doneColor="#22C55E" labels={ORDER.map((s) => (s === 'coming' && v.etaMinutes ? `≈ ${v.etaMinutes} ${t('min')}` : s))} />
      </Card>
      {v.restricted && <Notice tone="warn" text="Limited verification: free-text messages are hidden. Verify your vehicle to lift limits." />}
      {err && <Notice tone="danger" text={err} />}
      {!closed && <Card>
        <Button title={t('coming')} onPress={() => act({ action: 'predefined', predefined: 'coming_now' })} />
        <Button title={t('ack')} variant="secondary" onPress={() => act({ action: 'acknowledge' })} />
        <Text style={{ fontWeight: '700' }}>{t('etaTitle')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[5, 10, 15, 30].map((m) => <Chip key={m} title={`${m} ${t('min')}`} onPress={() => act({ action: 'coming', etaMinutes: m })} />)}</View>
        <Text style={{ fontWeight: '700' }}>{t('quickReplies')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{['five_minutes', 'cannot_move_now', 'not_my_vehicle', 'sorry_thanks'].map((p) => <Chip key={p} title={p.replace(/_/g, ' ')} onPress={() => act({ action: 'predefined', predefined: p })} />)}</View>
        <Button title={t('resolve')} variant="signal" onPress={() => act({ action: 'resolve' })} />
      </Card>}
      <H1>{t('privateConv')}</H1><P muted>{t('relay')}</P>
      {v.messages.map((m: any) => <Text key={m.id} style={{ alignSelf: m.from === 'recipient' ? 'flex-end' : 'flex-start', backgroundColor: m.from === 'recipient' ? c.cobalt : c.slate200, color: m.from === 'recipient' ? '#fff' : c.midnight, padding: 10, borderRadius: 14, maxWidth: '85%', overflow: 'hidden' }}>{m.kind === 'predefined' ? String(m.code).replace(/_/g, ' ') : m.body}</Text>)}
      {!closed && <><Field label={t('message')} value={msg} onChangeText={setMsg} multiline maxLength={500} /><Button title={t('send')} variant="secondary" disabled={!msg.trim()} onPress={() => api('POST', `/inbox/${id}/messages`, { body: msg }).then(() => { setMsg(''); load(); }).catch((e) => setErr(e.message))} /></>}
      <Button title={t('reportAbuse')} variant="danger" onPress={() => api('POST', `/inbox/${id}/abuse`, { reason: 'harassment', block: true }).then(() => router.back())} />
    </Screen>
  );
}
