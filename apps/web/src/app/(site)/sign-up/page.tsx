import { AuthShell } from '@/components/auth-shell';
import { SignUpForm } from '@/components/auth-forms';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Create your account' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t } = await getT();
  const { next } = await searchParams;
  return <AuthShell title={t('auth.signup.title')} sub={t('auth.signup.title.sub')}><SignUpForm next={next} /></AuthShell>;
}
