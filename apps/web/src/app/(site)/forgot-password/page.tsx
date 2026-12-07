import { AuthShell } from '@/components/auth-shell';
import { ForgotPasswordForm } from '@/components/recovery-forms';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Reset your password' };
export default async function Forgot() {
  const { t } = await getT();
  return <AuthShell title={t('auth.forgot.title')} sub={t('auth.forgot.sub')}><ForgotPasswordForm /></AuthShell>;
}
