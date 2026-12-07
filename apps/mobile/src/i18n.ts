import { I18nManager } from 'react-native';

export type Locale = 'en' | 'ar';
const en: Record<string, string> = {
  tagline: 'Your car. Connected.', welcome: 'Enter a license plate. Send a notification. Resolve the issue.', report: 'Report a blocking vehicle', signin: 'Sign in', signup: 'Create account', register: 'Register your vehicle',
  email: 'Email or phone', password: 'Password', name: 'Your name', code: '6-digit code', verify: 'Verify', send: 'Send', cancel: 'Cancel', save: 'Save', back: 'Back', loading: 'Loading…',
  home: 'Home', inbox: 'Alerts', history: 'Reports', settings: 'Settings', vehicles: 'Vehicles', addVehicle: 'Add a vehicle', noVehicles: 'No vehicles yet.', noAlerts: 'No alerts.', plate: 'License plate', jurisdiction: 'Jurisdiction (e.g. EG, SA, GB)',
  reason: 'Reason', message: 'Short message (optional)', accepted: 'Request accepted', acceptedD: 'If this vehicle is registered and eligible for notifications, your request will be processed.',
  ack: 'Acknowledge', coming: "I'm coming", resolve: 'Mark resolved', reportAbuse: 'Report & block', privateConv: 'Private conversation', relay: 'Messages pass through PlatePing. Contact details stay private.',
  'ver.unverified': 'Not verified', 'ver.contact_verified': 'Contact verified (not vehicle verified)', 'ver.evidence_submitted': 'Evidence submitted', 'ver.under_review': 'Under review', 'ver.vehicle_verified': 'Vehicle verified', 'ver.rejected': 'Verification rejected', 'ver.suspended': 'Suspended', 'ver.expired': 'Verification expired',
  'cat.blocking': 'Your vehicle is blocking my vehicle', 'cat.lights': "Your vehicle's lights appear to be on", 'cat.window': 'Your vehicle window may be open', 'cat.alarm': 'Your vehicle alarm is sounding', 'cat.safety': 'Possible damage or safety concern', 'cat.other': 'Other vehicle-related issue',
  quiet: 'Quiet hours (HH:MM)', from: 'From', to: 'Until', channels: 'Channels', push: 'Push', emailCh: 'Email', sms: 'SMS', saved: 'Saved', privacy: 'Privacy & security', exportData: 'Export my data', deleteAccount: 'Delete account', deleteConfirm: 'Enter your password to permanently delete your account and data.', signout: 'Sign out', help: 'Help & safety',
  emergency: 'In an emergency call your local emergency number. PlatePing is not an emergency service.', pending: 'Accepted', acknowledged: 'Seen', comingS: 'On the way', resolvedS: 'Resolved', expired: 'No response', mark: 'Mark resolved', language: 'العربية',
  welcomeBack: 'Welcome back', homeSub: 'Your vehicles, alerts and security at a glance.', statUnread: 'Unread', statOpen: 'Open', etaTitle: 'Estimated arrival', quickReplies: 'Quick replies', whereStands: 'Where this stands', min: 'min',
  forgot: 'Forgot your password?', resetSend: 'Send reset code', resetSet: 'Set new password', newPassword: 'New password', resetDone: 'Password updated. Sign in with your new password.', profile: 'Profile & security', changePw: 'Change password', currentPw: 'Current password', sessions: 'Sign out other devices', support: 'Contact support', supportMsg: 'How can we help? (min. 10 characters)', supportSent: 'Message received. Thank you.',
  verifyHow: 'Verify this vehicle', evidence: 'Statement for the reviewer', submit: 'Submit', method_manual: 'Manual review', method_document: 'Document review (upload on web)', method_registry: 'Registry provider', method_authorized_driver: 'Authorized driver',
};
const ar: Record<string, string> = {
  tagline: 'سيارتك. متصلة.', welcome: 'أدخل رقم اللوحة. أرسل إشعارًا. حُلّ المشكلة.', report: 'أبلغ عن مركبة تعيق الطريق', signin: 'تسجيل الدخول', signup: 'أنشئ حسابًا', register: 'سجّل مركبتك',
  email: 'البريد أو الهاتف', password: 'كلمة المرور', name: 'اسمك', code: 'الرمز المكوّن من 6 أرقام', verify: 'تحقق', send: 'إرسال', cancel: 'إلغاء', save: 'حفظ', back: 'رجوع', loading: 'جارٍ التحميل…',
  home: 'الرئيسية', inbox: 'التنبيهات', history: 'البلاغات', settings: 'الإعدادات', vehicles: 'المركبات', addVehicle: 'أضف مركبة', noVehicles: 'لا مركبات بعد.', noAlerts: 'لا تنبيهات.', plate: 'رقم اللوحة', jurisdiction: 'جهة التسجيل (مثل EG أو SA أو GB)',
  reason: 'السبب', message: 'رسالة قصيرة (اختياري)', accepted: 'تم قبول الطلب', acceptedD: 'إذا كانت هذه المركبة مسجّلة ومؤهلة لاستقبال الإشعارات فسيتم معالجة طلبك.',
  ack: 'تأكيد الاطلاع', coming: 'أنا قادم', resolve: 'تم الحل', reportAbuse: 'إبلاغ وحظر', privateConv: 'محادثة خاصة', relay: 'تمر الرسائل عبر PlatePing وتبقى بيانات الاتصال خاصة.',
  'ver.unverified': 'غير موثَّقة', 'ver.contact_verified': 'وسيلة الاتصال موثَّقة (والمركبة غير موثَّقة)', 'ver.evidence_submitted': 'أُرسلت المستندات', 'ver.under_review': 'قيد المراجعة', 'ver.vehicle_verified': 'المركبة موثَّقة', 'ver.rejected': 'رُفض التوثيق', 'ver.suspended': 'موقوفة', 'ver.expired': 'انتهى التوثيق',
  'cat.blocking': 'مركبتك تعيق مركبتي', 'cat.lights': 'يبدو أن أضواء مركبتك مضاءة', 'cat.window': 'قد تكون نافذة مركبتك مفتوحة', 'cat.alarm': 'إنذار مركبتك يعمل', 'cat.safety': 'احتمال ضرر أو مشكلة سلامة', 'cat.other': 'مشكلة أخرى تخص المركبة',
  quiet: 'ساعات الهدوء (HH:MM)', from: 'من', to: 'حتى', channels: 'القنوات', push: 'إشعار فوري', emailCh: 'البريد', sms: 'رسالة نصية', saved: 'تم الحفظ', privacy: 'الخصوصية والأمان', exportData: 'صدّر بياناتي', deleteAccount: 'حذف الحساب', deleteConfirm: 'أدخل كلمة المرور لحذف حسابك وبياناتك نهائيًا.', signout: 'تسجيل الخروج', help: 'المساعدة والسلامة',
  emergency: 'في الطوارئ اتصل برقم الطوارئ المحلي. PlatePing ليس خدمة طوارئ.', pending: 'تم القبول', acknowledged: 'تم الاطلاع', comingS: 'في الطريق', resolvedS: 'تم الحل', expired: 'لا رد', mark: 'تم الحل', language: 'English',
  welcomeBack: 'أهلًا بعودتك', homeSub: 'مركباتك وتنبيهاتك وأمانك في نظرة واحدة.', statUnread: 'غير مقروء', statOpen: 'مفتوح', etaTitle: 'وقت الوصول المتوقع', quickReplies: 'ردود سريعة', whereStands: 'أين وصل الطلب', min: 'دقيقة',
  forgot: 'نسيت كلمة المرور؟', resetSend: 'أرسل رمز الإعادة', resetSet: 'عيّن كلمة المرور الجديدة', newPassword: 'كلمة المرور الجديدة', resetDone: 'تم تحديث كلمة المرور. سجّل الدخول بها.', profile: 'الملف الشخصي والأمان', changePw: 'تغيير كلمة المرور', currentPw: 'كلمة المرور الحالية', sessions: 'سجّل الخروج من الأجهزة الأخرى', support: 'تواصل مع الدعم', supportMsg: 'كيف نساعدك؟ (10 أحرف على الأقل)', supportSent: 'تم استلام رسالتك. شكرًا لك.',
  verifyHow: 'وثّق هذه المركبة', evidence: 'إفادة للمراجع', submit: 'إرسال', method_manual: 'مراجعة يدوية', method_document: 'مراجعة مستند (الرفع من الويب)', method_registry: 'مزوّد بيانات التسجيل', method_authorized_driver: 'سائق مخوّل',
};
let current: Locale = 'en';
export const getLocale = () => current;
export function setLocale(l: Locale) {
  current = l;
  const rtl = l === 'ar';
  if (I18nManager.isRTL !== rtl) { I18nManager.allowRTL(rtl); I18nManager.forceRTL(rtl); } // takes full effect after an app reload
}
export const t = (k: string) => (current === 'ar' ? ar[k] : undefined) ?? en[k] ?? k;
