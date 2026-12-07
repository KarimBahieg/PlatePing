import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '../../src/auth';
import { t } from '../../src/i18n';
import { c } from '../../src/theme';

export default function TabsLayout() {
  const { user, ready, lang } = useAuth(); void lang;
  if (ready && !user) return <Redirect href="/" />;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: c.electric, headerStyle: { backgroundColor: c.midnight }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: '700' } }}>
      <Tabs.Screen name="index" options={{ title: t('home') }} />
      <Tabs.Screen name="inbox" options={{ title: t('inbox') }} />
      <Tabs.Screen name="history" options={{ title: t('history') }} />
      <Tabs.Screen name="settings" options={{ title: t('settings') }} />
    </Tabs>
  );
}
