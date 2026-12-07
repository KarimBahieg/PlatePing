import { useCallback, useState } from 'react';
import { Alert as RNAlert } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { api, ApiError } from '../../src/api';
import { Badge, Button, Field, H1, Notice, P, PlateBadge, Screen, Spinner } from '../../src/ui';
import { t } from '../../src/i18n';

/** Vehicle management + verification. Contact verification and vehicle verification are shown separately. */
export default function Vehicle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [v, setV] = useState<any>(null); const [meta, setMeta] = useState<any>(null); const [claim, setClaim] = useState<any>(null); const [stmt, setStmt] = useState(''); const [open, setOpen] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => { const [vs, m, c] = await Promise.all([api('GET', '/vehicles'), api('GET', '/meta'), api('GET', `/vehicles/${id}/verification`)]); setV(vs.find((x: any) => x.id === id)); setMeta(m); setClaim(c); }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!v) return <Spinner />;
  const j = meta.jurisdictions.find((x: any) => x.code === v.jurisdiction);
  const canStart = ['contact_verified', 'rejected', 'expired'].includes(v.verificationStatus);
  const fail = (e: unknown) => setMsg(e instanceof ApiError ? e.message : String(e));
  return (
    <Screen>
      <PlateBadge plate={v.plate} code={v.jurisdiction.split('-')[0]} />
      <Badge text={t(`ver.${v.verificationStatus}`)} tone={v.verificationStatus === 'vehicle_verified' ? 'success' : 'info'} />
      {claim?.note ? <Notice text={claim.note} /> : null}
      {msg && <Notice text={msg} />}
      {canStart && !open && <><H1>{t('verifyHow')}</H1>{(j?.verificationMethods ?? []).filter((m: string) => m !== 'authorized_driver' || v.relationship !== 'owner').map((m: string) => (
        <Button key={m} variant="secondary" title={t(`method_${m}`)} onPress={async () => { try { if (m === 'registry') { const r = await api('POST', `/vehicles/${id}/verification`, { method: m }); setMsg(r.verified ? 'Verified.' : 'Not confirmed.'); await load(); } else if (m === 'document') setMsg('Document upload is available on the web app.'); else { await api('POST', `/vehicles/${id}/verification`, { method: m }); setOpen(true); } } catch (e) { fail(e); } }} />))}</>}
      {(open || claim?.status === 'open' || claim?.status === 'needs_info') && v.verificationStatus !== 'evidence_submitted' && <><Field label={t('evidence')} value={stmt} onChangeText={setStmt} multiline maxLength={2000} /><Button title={t('submit')} disabled={!stmt.trim()} onPress={async () => { try { await api('POST', `/vehicles/${id}/evidence`, { statement: stmt, kind: 'other' }); setOpen(false); await load(); } catch (e) { fail(e); } }} /></>}
      <Button title="Remove vehicle" variant="danger" onPress={() => RNAlert.alert('Remove vehicle?', 'Alerts stop immediately.', [{ text: t('cancel') }, { text: 'Remove', style: 'destructive', onPress: async () => { await api('DELETE', `/vehicles/${id}`); router.back(); } }])} />
      <P muted>{t('relay')}</P>
    </Screen>
  );
}
