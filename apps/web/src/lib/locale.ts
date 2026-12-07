import { cookies } from 'next/headers';
import { dirFor, isLocale, translate, type Locale } from '@plateping/shared';

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get('pp_locale')?.value;
  return isLocale(v) ? v : 'en';
}
export async function getT() {
  const locale = await getLocale();
  return { locale, dir: dirFor(locale), t: (k: string, v?: Record<string, string | number>) => translate(locale, k, v) };
}
