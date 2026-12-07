import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../src/auth';
import { Button, H1, P, Spinner } from '../src/ui';
import { Mark } from '../src/mark';
import { t } from '../src/i18n';
import { c, gradient } from '../src/theme';

/** Welcome / onboarding. Anyone can report without an account; drivers register. */
export default function Welcome() {
  const { user, ready, lang, setLang } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.midnight }}><Spinner /></View>;
  if (user) return <Redirect href="/(tabs)" />;
  return (
    <LinearGradient colors={gradient.ground} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 20 }}>
      <Mark size={84} />
      <View><H1White>{t('welcome')}</H1White></View>
      <P style={{ color: '#CBD5E1' }}>{t('tagline')}</P>
      <View style={{ gap: 12, marginTop: 12 }}>
        <Button title={t('report')} variant="signal" onPress={() => router.push('/report')} />
        <Button title={t('register')} onPress={() => router.push('/sign-up')} />
        <Button title={t('signin')} variant="secondary" onPress={() => router.push('/sign-in')} />
        <Button title={t('language')} variant="secondary" onPress={() => setLang(lang === 'ar' ? 'en' : 'ar')} />
      </View>
    </LinearGradient>
  );
}
import { Text } from 'react-native';
const H1White = ({ children }: { children: React.ReactNode }) => <Text accessibilityRole="header" style={{ color: '#fff', fontSize: 32, fontWeight: '800', lineHeight: 38 }}>{children}</Text>;
