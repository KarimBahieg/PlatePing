import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '../../src/api';
import { Badge, P, PlateBadge, Screen, Spinner } from '../../src/ui';
import { t } from '../../src/i18n';
import { c } from '../../src/theme';

export default function Inbox() {
  const [rows, setRows] = useState<any[] | null>(null);
  useFocusEffect(useCallback(() => { api('GET', '/inbox').then(setRows); }, []));
  if (!rows) return <Spinner />;
  return (
    <Screen>
      {rows.length === 0 && <P muted>{t('noAlerts')}</P>}
      {rows.map((a) => (
        <Pressable key={a.id} accessibilityRole="button" onPress={() => router.push(`/alert/${a.id}`)} style={{ padding: 14, borderRadius: 12, backgroundColor: c.white, gap: 8, borderWidth: 1, borderColor: c.slate200 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: a.unread ? '800' : '500', fontSize: 16, color: c.midnight, flexShrink: 1 }}>{t(`cat.${a.category}`)}</Text><Badge text={a.status} tone={a.status === 'resolved' ? 'success' : 'info'} /></View>
          <PlateBadge plate={a.plate} code={a.jurisdiction.split('-')[0]} />
        </Pressable>
      ))}
    </Screen>
  );
}
