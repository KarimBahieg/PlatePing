import { AccountActions } from '@/components/account-actions';
import { requireUserPage } from '@/lib/session';
import { getT } from '@/lib/locale';
import { Badge } from '@plateping/ui';

export const metadata = { title: 'Account & security' };
export default async function Account() {
  const { session } = await requireUserPage('/app/account'); const { t } = await getT(); const u = session.user;
  return (
    <div className="space-y-8"><h1 className="font-display text-h1 font-bold">{t('app.nav.account')}</h1>
      <dl className="grid max-w-xl gap-3 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-slate-500">{t('auth.name')}</dt><dd>{u.displayName}</dd>
        <dt className="text-slate-500">{t('auth.email')}</dt><dd>{u.email ?? '—'} {u.email && <Badge tone={u.emailVerified ? 'success' : 'warning'}>{t(u.emailVerified ? 'account.verified' : 'account.unverified')}</Badge>}</dd>
        <dt className="text-slate-500">{t('auth.phone')}</dt><dd dir="ltr" className="text-start">{u.phone ? u.phone.replace(/\d(?=\d{3})/g, '•') : '—'} {u.phone && <Badge tone={u.phoneVerified ? 'success' : 'warning'}>{t(u.phoneVerified ? 'account.verified' : 'account.unverified')}</Badge>}</dd>
      </dl>
      <p className="max-w-xl rounded-lg bg-electric-50 p-3 text-sm text-slate-700">{t('account.contactNote')}</p>
      <AccountActions emailPending={!!u.email && !u.emailVerified} phone={u.phone} phonePending={!!u.phone && !u.phoneVerified} mfa={{ adminRole: u.adminRole, enabled: u.mfaEnabled }} />
    </div>
  );
}
