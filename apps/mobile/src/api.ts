import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

export const API = (process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra as any)?.apiUrl ?? 'http://localhost:3000') + '/api/v1';
const TOKEN_KEY = 'pp_token', DEVICE_KEY = 'pp_device';
export class ApiError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }

export const getToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? SecureStore.setItemAsync(TOKEN_KEY, t) : SecureStore.deleteItemAsync(TOKEN_KEY));
/** Random per-install identifier used for server-side abuse limits on anonymous reports. */
export async function deviceId() {
  let d = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!d) { d = Array.from({ length: 32 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join(''); await SecureStore.setItemAsync(DEVICE_KEY, d); }
  return d;
}

export async function api<T = any>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<T> {
  const token = await getToken();
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-device-id': await deviceId(), ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? 'error', json?.error?.message ?? 'Request failed');
  return json?.data as T;
}
