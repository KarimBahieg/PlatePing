import { MfaEnroll } from '@/components/admin-bits';
import { pageSession } from '@/lib/session';
export default async function Mfa() {
  const { session } = await pageSession();
  return <><h1 className="font-display text-h1 font-bold">Multi-factor authentication</h1><p className="max-w-xl text-slate-600">Privileged accounts must use an authenticator app (TOTP). Access to administrative tools stays locked until this is enabled and the session is re-authenticated with a code.</p>
    <MfaEnroll enabled={!!session?.user.mfaEnabled} labels={{ enabled: 'MFA is enabled. Sign out and sign in again with your code to unlock admin tools.', start: 'Set up authenticator app', scan: 'Add this secret to an authenticator app (manual entry), then enter the 6-digit code.', code: 'Authentication code', confirm: 'Enable MFA' }} /></>;
}
