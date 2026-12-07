import { SecurityPanel } from '@/components/recovery-forms';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { listSessions } from '@/server/auth';

export const metadata = { title: 'Security' };
export default async function Security() {
  const { db, session } = await requireUserPage('/app/security'); const { t } = await getT();
  const sessions = JSON.parse(JSON.stringify(await listSessions(db, session)));
  return <div className="space-y-6"><h1 className="font-display text-h1 font-bold">{t('app.nav.security')}</h1><SecurityPanel sessions={sessions} /></div>;
}
