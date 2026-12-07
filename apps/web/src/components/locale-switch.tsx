'use client';
import { useRouter } from 'next/navigation';
import { useT } from './locale-provider';

export function LocaleSwitch({ className }: { className?: string }) {
  const { locale, t } = useT();
  const router = useRouter();
  const next = locale === 'ar' ? 'en' : 'ar';
  return (
    <button type="button" lang={next} className={className ?? 'rounded-lg px-3 py-2 text-sm font-medium hover:bg-white/10'}
      onClick={() => { document.cookie = `pp_locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax`; router.refresh(); }}>
      {t('nav.language')}
    </button>
  );
}
