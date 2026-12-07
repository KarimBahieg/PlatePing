import { PrefsForm } from '@/components/prefs-form';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { getPreferences } from '@/server/prefs';

export const metadata = { title: 'Notification settings' };
export default async function Settings() {
  const { db, session } = await requireUserPage('/app/settings'); const { t } = await getT();
  const prefs = await getPreferences(db, session, null);
  return <div className="space-y-6"><h1 className="font-display text-h1 font-bold">{t('app.nav.settings')}</h1><p className="max-w-xl text-slate-600">{t('settings.d')}</p><PrefsForm initial={prefs} emailOk={session.user.emailVerified} phoneOk={session.user.phoneVerified} /></div>;
}
