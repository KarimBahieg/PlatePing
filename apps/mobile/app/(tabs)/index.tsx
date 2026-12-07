import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { Badge, Button, Card, Hero, Notice, P, PlateBadge, Screen, Spinner, Stat, Steps } from '../../src/ui';
import { t } from '../../src/i18n';

const tone = (s: string) => (s === 'vehicle_verified' ? 'success' : s === 'rejected' || s === 'suspended' ? 'danger' : s === 'contact_verified' ? 'info' : 'warn') as 'success' | 'danger' | 'info' | 'warn';
const STEP: Record<string, number> = { unverified: 0, contact_verified: 1, evidence_submitted: 2, under_review: 2, vehicle_verified: 3, rejected: 1, suspended: 0, expired: 1 };

export default function Home() {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<any[] | null>(null); const [alerts, setAlerts] = useState<any[]>([]);
  useFocusEffect(useCallback(() => { api('GET', '/vehicles').then(setVehicles); api('GET', '/inbox').then(setAlerts); }, []));
  if (!vehicles) return <Spinner />;
  const unread = alerts.filter((a) => a.unread).length;
  const open = alerts.filter((a) => !['resolved', 'expired', 'suppressed'].includes(a.status)).length;
  const verified = vehicles.filter((v) => v.verificationStatus === 'vehicle_verified').length;
  return (
    <Screen>
      <Hero eyebrow={t('welcomeBack')} title={user?.displayName.split(' ')[0] ?? ''} sub={t('homeSub')}>
        <Button title={t('report')} variant="signal" onPress={() => router.push('/report')} />
        <Button title={t('addVehicle')} variant="secondary" onPress={() => router.push('/vehicle/new')} />
      </Hero>
      {!(user?.emailVerified || user?.phoneVerified) && <Notice tone="warn" text="Verify your email or phone to receive alerts." />}
      <View style={{ flexDirection: 'row', gap: 10 }}><Stat label={t('statUnread')} value={unread} /><Stat label={t('vehicles')} value={`${verified}/${vehicles.length}`} /><Stat label={t('statOpen')} value={open} /></View>
      {unread > 0 && <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/inbox')}><Notice text={`${unread} ${t('inbox')}`} /></Pressable>}
      <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '800' }}>{t('vehicles')}</Text>
      {vehicles.length === 0 && <P muted>{t('noVehicles')}</P>}
      {vehicles.map((v) => (
        <Card key={v.id} label={v.plate} onPress={() => router.push(`/vehicle/${v.id}`)}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><PlateBadge plate={v.plate} code={v.jurisdiction.split('-')[0]} /><Badge tone={tone(v.verificationStatus)} text={t(`ver.${v.verificationStatus}`)} /></View>
          <Steps total={3} done={STEP[v.verificationStatus] ?? 0} doneColor="#22C55E" />
        </Card>
      ))}
    </Screen>
  );
}
