import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { api, getToken, setToken } from './api';
import { setLocale, type Locale } from './i18n';

export interface User { id: string; displayName: string; email: string | null; phone: string | null; emailVerified: boolean; phoneVerified: boolean; locale: Locale }
interface Ctx { user: User | null; ready: boolean; signIn: (identifier: string, password: string) => Promise<void>; verify: (identifier: string, code: string) => Promise<void>; signOut: () => Promise<void>; refresh: () => Promise<void>; lang: Locale; setLang: (l: Locale) => void }
const AuthCtx = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(AuthCtx);

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

async function registerForPush() {
  if (!Device.isDevice) return; // push tokens need a physical device
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return;
  const projectId = (Constants.expoConfig?.extra as any)?.eas?.projectId;
  const tok = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  await api('POST', '/me/push', { platform: Platform.OS === 'ios' ? 'ios' : 'android', token: tok.data });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null); const [ready, setReady] = useState(false); const [lang, setLangState] = useState<Locale>('en');
  const setLang = (l: Locale) => { setLocale(l); setLangState(l); };
  const refresh = useCallback(async () => {
    if (!(await getToken())) { setUser(null); return; }
    try { const u = await api<User>('GET', '/me'); setUser(u); setLang(u.locale); } catch { await setToken(null); setUser(null); }
  }, []);
  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);
  useEffect(() => {
    if (!user) return;
    registerForPush().catch(() => {});
    // Notification tap → deep link into the alert screen. The link carries only an incident ID (no personal data).
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const link = String(r.notification.request.content.data?.deepLink ?? '');
      const id = /\/inbox\/([0-9a-f-]{36})/i.exec(link)?.[1];
      if (id) router.push(`/alert/${id}`);
    });
    return () => sub.remove();
  }, [user?.id]);
  const finish = async (token: string) => { await setToken(token); await refresh(); };
  const value: Ctx = {
    user, ready, refresh, lang, setLang,
    signIn: async (identifier, password) => { const r = await api<{ token: string }>('POST', '/auth/sign-in', { identifier, password, client: 'mobile' }); await finish(r.token); },
    verify: async (identifier, code) => { const r = await api<{ token: string }>('POST', '/auth/verify-contact', { identifier, code, client: 'mobile' }); await finish(r.token); },
    signOut: async () => { try { await api('POST', '/auth/sign-out', {}); } catch {} await setToken(null); setUser(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
