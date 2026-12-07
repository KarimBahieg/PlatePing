import { ProfileForm } from '@/components/recovery-forms';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Profile' };
export default async function Profile() {
  const { session } = await requireUserPage('/app/profile'); const { t } = await getT(); const u = session.user;
  return <div className="space-y-6"><h1 className="font-display text-h1 font-bold">{t('app.nav.profile')}</h1><ProfileForm initial={{ displayName: u.displayName, locale: u.locale, timezone: u.timezone }} /></div>;
}
