'use client';
import { createContext, useContext, useMemo } from 'react';
import { translate, type Locale } from '@plateping/shared';

const Ctx = createContext<{ locale: Locale; t: (k: string, v?: Record<string, string | number>) => string }>({ locale: 'en', t: (k) => k });
export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: (k: string, v?: Record<string, string | number>) => translate(locale, k, v) }), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useT = () => useContext(Ctx);
