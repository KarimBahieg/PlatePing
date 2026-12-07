import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../src/auth';
import { t } from '../src/i18n';
import { c } from '../src/theme';

function Shell() {
  const { lang } = useAuth(); void lang; // re-render on language change
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: c.midnight }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: '700' }, contentStyle: { backgroundColor: c.cloud } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ title: t('signin') }} />
        <Stack.Screen name="sign-up" options={{ title: t('signup') }} />
        <Stack.Screen name="forgot-password" options={{ title: t('forgot') }} />
        <Stack.Screen name="profile" options={{ title: t('profile') }} />
        <Stack.Screen name="report" options={{ title: t('report') }} />
        <Stack.Screen name="vehicle/new" options={{ title: t('addVehicle') }} />
        <Stack.Screen name="vehicle/[id]" options={{ title: t('vehicles') }} />
        <Stack.Screen name="alert/[id]" options={{ title: t('inbox') }} />
        <Stack.Screen name="privacy" options={{ title: t('privacy') }} />
        <Stack.Screen name="help" options={{ title: t('help') }} />
      </Stack>
    </>
  );
}
export default function Root() { return <AuthProvider><Shell /></AuthProvider>; }
