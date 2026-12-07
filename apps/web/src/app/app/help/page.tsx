import Link from 'next/link';
import { getT } from '@/lib/locale';
import { SupportForm } from '@/components/recovery-forms';
import { requireUserPage } from '@/lib/session';

export const metadata = { title: 'Help & safety' };
export default async function Help() {
  const { t } = await getT();
  const { session } = await requireUserPage('/app/help');
  return (
    <div className="max-w-2xl space-y-6"><h1 className="font-display text-h1 font-bold">{t('app.nav.help')}</h1>
      <div className="rounded-xl bg-red-50 p-5 text-red-900"><p className="font-display text-lg font-semibold">{t('help.emergency')}</p><p className="mt-1 text-sm">{t('help.emergency.d')}</p></div>
      {[1, 2, 3].map((n) => <section key={n}><h2 className="font-display text-h3 font-semibold">{t(`help.${n}.t`)}</h2><p className="mt-1 text-slate-600">{t(`help.${n}.d`)}</p></section>)}
      <p><Link href="/contact" className="font-semibold text-electric">{t('footer.contact')}</Link> · <Link href="/trust" className="font-semibold text-electric">{t('nav.trust')}</Link> · <Link href="/data-rights" className="font-semibold text-electric">{t('footer.datarights')}</Link></p>
      <section className="space-y-3 border-t border-slate-200 pt-8"><h2 className="font-display text-h2 font-bold">{t('support.title')}</h2><SupportForm replyTo={session.user.email} /></section>
    </div>
  );
}
