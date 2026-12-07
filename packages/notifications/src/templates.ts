import type { Channel } from './types';

type Locale = 'en' | 'ar';
/**
 * Lock-screen safe: no plate, no reporter details, no location.
 * The deep link opens an authenticated screen where details are shown.
 */
const T = {
  en: {
    title: 'PlatePing — Vehicle alert',
    body: 'Someone has reported that your vehicle may be blocking another car. Open PlatePing to review the request and respond.',
    safetyBody: 'Someone has reported a possible issue with your vehicle. Open PlatePing to review and respond.',
    update: 'There is an update on your PlatePing alert.',
  },
  ar: {
    title: 'PlatePing — تنبيه بشأن مركبتك',
    body: 'أبلغ شخص أن مركبتك قد تعيق سيارة أخرى. افتح PlatePing لمراجعة الطلب والرد عليه.',
    safetyBody: 'أبلغ شخص عن مشكلة محتملة في مركبتك. افتح PlatePing للمراجعة والرد.',
    update: 'يوجد تحديث على تنبيه PlatePing الخاص بك.',
  },
} as const;

export function alertTemplate(locale: Locale, severity: 'routine' | 'safety', channel: Channel, link: string) {
  const t = T[locale] ?? T.en;
  const body = severity === 'safety' ? t.safetyBody : t.body;
  return { title: t.title, body: channel === 'sms' ? `${t.title}: ${body} ${link}` : body };
}
export function otpTemplate(locale: Locale, code: string) {
  return locale === 'ar'
    ? { title: 'رمز التحقق من PlatePing', body: `رمز التحقق الخاص بك هو ${code}. ينتهي خلال 10 دقائق. لا تشاركه مع أحد.` }
    : { title: 'Your PlatePing verification code', body: `Your PlatePing code is ${code}. It expires in 10 minutes. Never share it.` };
}
export function resetTemplate(locale: Locale, code: string) {
  return locale === 'ar'
    ? { title: 'إعادة تعيين كلمة مرور PlatePing', body: `رمز إعادة تعيين كلمة المرور هو ${code}. ينتهي خلال 10 دقائق. إذا لم تطلبه فتجاهل الرسالة ولا تشاركه.` }
    : { title: 'Reset your PlatePing password', body: `Your password reset code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this message and never share the code.` };
}
