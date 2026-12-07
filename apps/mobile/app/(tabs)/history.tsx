import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../../src/api';
import { Badge, P, Screen, Spinner } from '../../src/ui';
import { t } from '../../src/i18n';

export default function History() {
  const [rows, setRows] = useState<any[] | null>(null);
  useFocusEffect(useCallback(() => { api('GET', '/me/reports').then(setRows); }, []));
  if (!rows) return <Spinner />;
  return <Screen>{rows.length === 0 && <P muted>{t('noAlerts')}</P>}{rows.map((r) => <P key={r.id}>{t(`cat.${r.category}`)} · {new Date(r.createdAt).toLocaleString()} <Badge text={r.status} tone={r.status === 'resolved' ? 'success' : 'info'} /></P>)}</Screen>;
}
