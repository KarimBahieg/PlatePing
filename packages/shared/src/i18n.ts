import { en } from './i18n/en';
import { ar } from './i18n/ar';

export type Locale = 'en' | 'ar';
export const LOCALES: Locale[] = ['en', 'ar'];
export const RTL_LOCALES: Locale[] = ['ar'];
export const dirFor = (l: Locale): 'ltr' | 'rtl' => (RTL_LOCALES.includes(l) ? 'rtl' : 'ltr');
export const DICTIONARIES: Record<Locale, Record<string, string>> = { en, ar };

export function isLocale(v: unknown): v is Locale { return v === 'en' || v === 'ar'; }

/** Lookup with English fallback, then the key itself. {name}-style variables are interpolated. */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const raw = DICTIONARIES[locale]?.[key] ?? en[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : raw;
}

export function formatDateTime(date: Date | string, locale: Locale, timeZone: string = 'UTC'): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(date));
}
export function formatNumber(n: number, locale: Locale): string { return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US').format(n); }
export function formatCurrency(minor: number, currency: string, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { style: 'currency', currency }).format(minor / 100);
}
