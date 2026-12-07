import { useState } from 'react';
import { router } from 'expo-router';
import { api, ApiError } from '../../src/api';
import { Button, Field, Notice, Screen } from '../../src/ui';
import { t } from '../../src/i18n';

export default function NewVehicle() {
  const [j, setJ] = useState('ZZ'); const [plate, setPlate] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Field label={t('jurisdiction')} value={j} onChangeText={(v) => setJ(v.toUpperCase())} autoCapitalize="characters" />
      <Field label={t('plate')} value={plate} onChangeText={setPlate} autoCapitalize="characters" autoCorrect={false} />
      {err && <Notice tone="danger" text={err} />}
      <Button title={t('addVehicle')} busy={busy} disabled={!plate.trim()} onPress={async () => { setBusy(true); setErr(null); try { const v = await api('POST', '/vehicles', { jurisdiction: j, plate }); router.replace(`/vehicle/${v.id}`); } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); setBusy(false); } }} />
    </Screen>
  );
}
