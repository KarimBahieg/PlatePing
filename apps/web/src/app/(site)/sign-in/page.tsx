import { AuthShell } from '@/components/auth-shell';
import { SignInForm } from '@/components/auth-forms';
import { getT } from '@/lib/locale';

export const metadata = { title: 'Sign in' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t } = await getT();
  const { next } = await searchParams;
  return <AuthShell title={t('auth.signin.title')} sub={t('auth.signin.title.sub')}><SignInForm next={next} /></AuthShell>;
}
