export interface Section { h: string; p?: string[]; ul?: string[] }
export interface Page { title: string; intro: string; sections: Section[]; legal?: boolean }
type Pages = Record<string, Page>;

export const LEGAL_NOTICE = {
  en: 'Draft for qualified legal review. This text is a product description, not legal advice, and has not been reviewed by counsel in any jurisdiction. Do not publish without local review (see docs/security.md, “Legal review checklist”).',
  ar: 'مسودة بانتظار مراجعة قانونية مؤهلة. هذا النص وصف للمنتج وليس استشارة قانونية ولم يراجعه محامٍ في أي ولاية قضائية. لا تنشره قبل المراجعة المحلية. النسخة العربية الكاملة للنصوص القانونية بانتظار ترجمة قانونية معتمدة؛ والنسخة الإنجليزية هي المرجع.',
};

export const EN: Pages = {
  features: { title: 'Features', intro: 'Everything in PlatePing, grouped by who it is for. Nothing here depends on stickers or QR codes.', sections: [
    { h: 'For anyone who needs to reach a driver', ul: ['Report by plate in about ten seconds — no account, no app.', 'Country and registration-region aware plate entry with clear format help.', 'Reasons: blocking, lights, window, alarm, safety concern, other (administrators choose which are enabled).', 'A status page that updates when the driver responds, with follow-up messages and a resolve button.', 'One-tap misuse reporting.'] },
    { h: 'For drivers', ul: ['Multiple vehicles with separate verification and notification settings.', 'Push, email and SMS, with quiet hours and per-vehicle overrides.', 'Respond with “I’m coming”, an arrival estimate or a ready-made reply; chat through a private relay.', 'Authorized drivers for leased, company and family vehicles.', 'Block and report abusers; appeal if you are restricted.', 'Export or permanently delete your data in one step.'] },
    { h: 'For businesses', ul: ['Premises report link per site, with your own accepted reasons and per-plate limits.', 'Fleet vehicles that alert your operators.', 'Team roles, audit trail, resolution metrics, strict tenant isolation.', 'Configurable subscription plans.'] },
    { h: 'For trust and safety', ul: ['Verification queue with audited evidence access and ownership-transfer handling.', 'Abuse, appeal and support queues; masked user data; time-boxed support grants.', 'Delivery monitoring, provider status, jurisdiction switches, privacy-request log, append-only audit.'] },
    { h: 'Built for everywhere', ul: ['English and Arabic with right-to-left layouts.', 'Jurisdiction rules are configuration: plate formats, verification methods, retention, legal-review notes.', 'Provider adapters for email, SMS and push with failover.'] },
  ] },
  'how-it-works': { title: 'How PlatePing works', intro: 'Four steps from “someone has blocked me in” to “sorted”, without anyone sharing a phone number.', sections: [
    { h: '1. Enter the plate', p: ['Open PlatePing on any phone. No app and no account are needed for a legitimate alert. Choose the country or registration region, type the plate, and pick the reason.'] },
    { h: '2. We process the request privately', p: ['PlatePing normalizes the plate for that jurisdiction and checks whether an eligible registered vehicle exists. You always receive the same neutral confirmation, whatever the result. That is deliberate: it stops the service being used to find out who is registered.'] },
    { h: '3. The driver is alerted', p: ['If the vehicle is registered and eligible, its driver gets a push notification, email or SMS — whichever they chose. The message contains no plate, name or location, only a link that opens the alert after they sign in.'] },
    { h: '4. They respond, you see the outcome', p: ['The driver can acknowledge, say they are coming with an estimate, send a short reply through the private relay or mark it resolved. You see the status on your request page and can mark it resolved yourself.'] },
    { h: 'What PlatePing will not do', ul: ['Reveal who owns a plate, or whether a plate is registered.', 'Share any phone number, email address or account detail between the two people.', 'Track vehicles or collect continuous location.', 'Guarantee delivery: it depends on the channels the driver enabled and on the notification providers.'] },
  ] },
  drivers: { title: 'For drivers', intro: 'Register once and be reachable when it matters — on your terms.', sections: [
    { h: 'No stickers, no QR codes', p: ['Your vehicle is identified by its plate. Nothing to print, stick or install, and nothing a thief can peel off.'] },
    { h: 'You control the noise', ul: ['Choose push, email and/or SMS per vehicle.', 'Set quiet hours; only alerts you have allowed to escalate break through.', 'Duplicate and repeat alerts are suppressed automatically.', 'Block anyone who misuses the service and report them with one tap.'] },
    { h: 'Several vehicles, shared cars', p: ['Add more than one vehicle. Driving a leased, company, rental or family car? Add it with your relationship to the vehicle, and owners can invite authorized drivers.'] },
    { h: 'Honest verification', p: ['Confirming your phone or email is not the same as proving you keep the vehicle. PlatePing shows both separately. Where an authorized registry or document review exists you can verify the vehicle; elsewhere your vehicle works in a clearly labelled limited mode with stricter limits.'] },
    { h: 'Free for drivers', p: ['Receiving a safety-related alert is never behind a paywall.'] },
  ] },
  businesses: { title: 'For businesses', intro: 'Residential compounds, car parks, malls, offices and fleets — resolve blocked-vehicle incidents without radio calls.', sections: [
    { h: 'A premises link for your site', p: ['Each organization gets a report link and printable sign. Reports made through it are attributed to your site, with your own policy on accepted reasons and per-plate caps.'] },
    { h: 'See outcomes, not owners', p: ['Your dashboard shows incident counts, response and resolution times and delivery reports for your fleet. You never see an owner’s name, contact details or whether a reported plate is registered.'] },
    { h: 'Fleet alerts', p: ['Onboard your own vehicles so your operators are alerted when someone needs one moved. Parking on your premises never makes you the owner of a vehicle.'] },
    { h: 'Teams and audit', ul: ['Owner, admin, operator and viewer roles.', 'Strict tenant isolation: one organization can never read another’s data.', 'Audit trail of administrative changes.'] },
    { h: 'Pricing', p: ['Plans, seats and quotas are configuration. See the pricing page for the current proposal.'] },
  ] },
  trust: { title: 'Trust & safety', intro: 'PlatePing exists to make contact easier, not to make people easier to find.', sections: [
    { h: 'What we never expose', p: ['No name, phone number, email address, home address, account ID or vehicle details are ever shown to a reporter. There is no owner directory and no reverse lookup.'] },
    { h: 'No plate-registration oracle', p: ['Every request receives the same response and the same timing profile whether or not the plate is registered. Rate limits count attempts, not matches, and many different plates from one source trigger extra friction.'] },
    { h: 'What “verified” means', ul: ['Contact verified: the person controls the phone or email. It is not proof of vehicle ownership.', 'Vehicle verified: an authorized registry or a human reviewer confirmed the association.', 'Limited mode: where no approved source exists, alerts are allowed with lower daily caps and no free text, and everyone is told so.'] },
    { h: 'Abuse protection', ul: ['Per-device, per-network, per-plate and per-pair limits enforced on the server.', 'CAPTCHA when behaviour looks automated.', 'Links are blocked in messages; messages are short and relayed in-app.', 'Recipients can report and block reporters; trust-and-safety reviews reports; restricted users can appeal.'] },
    { h: 'Your data', p: ['Verification documents are encrypted, viewable only by authorized reviewers (every view is audit-logged) and deleted after a retention period. Plates and messages are erased from closed incidents after a few days. You can export or delete your account at any time.'] },
    { h: 'Emergencies', p: ['PlatePing is not an emergency service. If someone is in danger or a vehicle is on fire, call your local emergency number.'] },
  ] },
  about: { title: 'About PlatePing', intro: 'A working name for a simple idea: reaching the person behind a vehicle should take seconds and cost nobody their privacy.', sections: [
    { h: 'Mission', p: ['Make contacting the person responsible for a vehicle simple, fast, private and globally accessible.'] },
    { h: 'Where we are', p: ['PlatePing is an early-stage product foundation. Coverage grows only as drivers register. The name is provisional until trademark and domain checks are complete.'] },
    { h: 'Principles', ul: ['Privacy by design, not by policy.', 'Say only what we know: sent is not delivered, delivered is not acknowledged.', 'Global from day one: jurisdictions, languages and providers are configuration.', 'Never claim an integration works until it has been tested.'] },
  ] },
  faq: { title: 'Frequently asked questions', intro: 'Straight answers about privacy, coverage and how alerts work.', sections: [
    { h: 'Do I need an account to send an alert?', p: ['No. Legitimate alerts can be sent without registering; extra checks appear if usage looks automated. An optional account keeps your incident history.'] },
    { h: 'Will the driver see my phone number?', p: ['Never. They see the reason, your optional short message and the time. Replies travel through PlatePing.'] },
    { h: 'Why does it say “if this vehicle is registered”?', p: ['Because PlatePing deliberately never confirms whether a plate is registered. That protects drivers from being mapped or targeted.'] },
    { h: 'How do I know the driver got it?', p: ['You will see “accepted” until the driver responds. Drivers and administrators can see the finer stages (sent, delivered, opened). As a reporter you learn the outcome that matters: acknowledged, on the way, resolved.'] },
    { h: 'Is every vehicle covered?', p: ['No. Only registered vehicles can receive alerts. Coverage depends on how many drivers and organizations in your area have joined.'] },
    { h: 'Is vehicle ownership verified?', p: ['Where an authorized registry or document review is available, yes. Elsewhere PlatePing runs a disclosed limited mode. We never present an email or phone check as proof of ownership.'] },
    { h: 'How do I stop getting alerts?', p: ['Change channels or quiet hours in settings, turn alerts off per vehicle, remove the vehicle, or delete your account.'] },
    { h: 'What if someone abuses it?', p: ['Report and block them from the alert. Trust & safety reviews reports and can restrict accounts; restricted users can appeal.'] },
  ] },
  contact: { title: 'Contact', intro: 'Support, safety reports and privacy requests.', sections: [
    { h: 'Support', p: ['support@plateping.example — placeholder address. Replace with your real support mailbox before launch (docs/deployment.md).'] },
    { h: 'Safety & abuse', p: ['Use “Report misuse” on any request or alert so it reaches trust & safety with the right context. For emergencies call your local emergency number.'] },
    { h: 'Privacy', p: ['privacy@plateping.example — placeholder. Account export and deletion are self-service under Account → Your data.'] },
  ] },
  privacy: { title: 'Privacy policy', legal: true, intro: 'How PlatePing handles personal data. Draft for legal review.', sections: [
    { h: 'What we collect', ul: ['Account data: name, verified email and/or phone, password hash, language and time zone.', 'Vehicle data: plate, jurisdiction, nickname, relationship, verification status.', 'Verification evidence you upload (encrypted, access-logged, deleted after the retention period).', 'Incident data: reason, optional short message, status history, keyed hashes of device, network and plate for abuse limits.', 'Push tokens and notification preferences.'] },
    { h: 'What we do not collect', ul: ['Precise or continuous location.', 'The name, number or email of a reporter who does not create an account.', 'Any data from a public plate query beyond the request itself.'] },
    { h: 'Why we use it', p: ['To deliver the alert you asked us to deliver or that a driver asked to receive, to keep the service safe and to meet legal obligations. Legal bases per jurisdiction are to be confirmed by counsel.'] },
    { h: 'Retention', ul: ['Plates and message text are removed from closed incidents after 7 days; messages after 30 days.', 'Verification evidence is deleted after the jurisdiction’s retention period following a decision (default 30 days).', 'Rate-limit counters after 2 days; audit logs are retained for security purposes.'] },
    { h: 'Your rights', p: ['Access and export, correction, deletion, restriction and objection, subject to applicable law. Use Account → Your data, or contact privacy@plateping.example.'] },
    { h: 'Processors and transfers', p: ['Notification, hosting and identity-verification providers act as processors. Cross-border transfer mechanisms depend on the deployment region and are to be completed by counsel.'] },
  ] },
  terms: { title: 'Terms of service', legal: true, intro: 'Rules for using PlatePing. Draft for legal review.', sections: [
    { h: 'Acceptable use', ul: ['Use alerts only for a genuine, vehicle-related reason.', 'No harassment, repeated contact after a block, impersonation or false reports.', 'No attempts to discover who owns or where a vehicle is, or to enumerate plates.'] },
    { h: 'Registering a vehicle', p: ['You may register a vehicle only if you are its registered keeper or are authorized to drive it. False claims can lead to suspension.'] },
    { h: 'No guarantee of delivery', p: ['Alerts depend on third-party networks and your settings. PlatePing is not an emergency or security service.'] },
    { h: 'Suspension and appeals', p: ['We may restrict accounts that breach these terms. You can appeal from the sign-in screen.'] },
    { h: 'Liability, governing law', p: ['To be completed by counsel for each launch jurisdiction.'] },
  ] },
  cookies: { title: 'Cookie preferences', legal: true, intro: 'PlatePing uses only strictly necessary storage.', sections: [
    { h: 'What we set', ul: ['pp_session — keeps you signed in (HttpOnly, SameSite=Lax, Secure in production).', 'pp_device — a random identifier used for abuse limits on anonymous reports (HttpOnly).', 'pp_locale — remembers your language.'] },
    { h: 'What we do not set', p: ['No advertising or cross-site tracking cookies. Product analytics are aggregate, server-side and do not use third-party scripts, so no consent banner is required for them. If you add analytics or marketing tools, add a consent layer first.'] },
  ] },
  'data-rights': { title: 'Data rights & account deletion', legal: true, intro: 'Download everything we hold about you, or erase it.', sections: [
    { h: 'Export your data', p: ['Sign in and open Account → Your data → Export. You receive a machine-readable JSON file.'] },
    { h: 'Delete your account', p: ['Account → Delete account removes your profile, vehicles, preferences, push tokens and verification evidence immediately. Incidents you were part of remain only as anonymous statistics with no link to you. Audit entries keep a pseudonymous ID for security accountability.'] },
    { h: 'Other requests', p: ['For correction, restriction or objection, contact privacy@plateping.example (placeholder).'] },
  ] },
};

export const AR: Pages = {
  features: { title: 'المزايا', intro: 'كل ما في PlatePing مجمّعًا حسب من يستفيد منه. لا شيء هنا يعتمد على ملصقات أو رموز QR.', sections: [
    { h: 'لكل من يحتاج إلى الوصول إلى سائق', ul: ['أبلغ برقم اللوحة في نحو عشر ثوانٍ — بلا حساب ولا تطبيق.', 'إدخال اللوحة يراعي الدولة ومنطقة التسجيل مع إرشاد واضح للصيغة.', 'الأسباب: إعاقة الطريق، الأضواء، النافذة، الإنذار، مخاوف السلامة، أخرى (يحدد المشرفون المفعّل منها).', 'صفحة حالة تتحدث عند رد السائق، مع رسائل متابعة وزر لإنهاء الطلب.', 'الإبلاغ عن إساءة الاستخدام بنقرة.'] },
    { h: 'للسائقين', ul: ['عدة مركبات بتوثيق وإعدادات إشعار مستقلة لكل منها.', 'إشعارات فورية وبريد ورسائل نصية مع ساعات هدوء وإعدادات خاصة بكل مركبة.', 'رد بـ«أنا قادم» أو تقدير وصول أو ردود جاهزة؛ ومحادثة عبر وسيط خاص.', 'سائقون مخوّلون للمركبات المؤجَّرة وتلك التابعة للشركات والعائلات.', 'احظر المسيئين وأبلغ عنهم؛ ولك الاستئناف إذا قُيّدت.', 'صدّر بياناتك أو احذفها نهائيًا بخطوة واحدة.'] },
    { h: 'للأعمال', ul: ['رابط إبلاغ لكل موقع مع أسبابك المقبولة وحدودك لكل لوحة.', 'مركبات أسطول تنبّه مشغّليك.', 'أدوار فريق وسجل تدقيق ومقاييس حل وعزل صارم بين المنشآت.', 'خطط اشتراك قابلة للضبط.'] },
    { h: 'للثقة والأمان', ul: ['قائمة مراجعة التوثيق مع اطلاع مُدقَّق على المستندات ومعالجة نقل الملكية.', 'قوائم البلاغات والاستئنافات والدعم؛ بيانات مستخدمين مقنَّعة؛ وصول دعم محدود بوقت.', 'مراقبة التسليم وحالة المزوّدين ومفاتيح الدول وسجل طلبات الخصوصية وتدقيق لا يُعدَّل.'] },
    { h: 'مصمَّم لكل مكان', ul: ['الإنجليزية والعربية مع تخطيط من اليمين إلى اليسار.', 'قواعد الدول إعدادات: صيغ اللوحات وطرق التوثيق والاحتفاظ بالبيانات وملاحظات المراجعة القانونية.', 'مهايئات للبريد والرسائل والإشعارات مع تبديل تلقائي عند الفشل.'] },
  ] },
  'how-it-works': { title: 'كيف يعمل PlatePing', intro: 'أربع خطوات من «أحدهم أغلق عليّ الطريق» إلى «انتهى الأمر» دون أن يشارك أحد رقم هاتفه.', sections: [
    { h: '١. أدخل رقم اللوحة', p: ['افتح PlatePing من أي هاتف. لا حاجة لتطبيق أو حساب لإرسال تنبيه مشروع. اختر الدولة أو منطقة التسجيل واكتب اللوحة واختر السبب.'] },
    { h: '٢. نعالج الطلب بخصوصية', p: ['يوحّد PlatePing صيغة اللوحة وفق قواعد الدولة ويتحقق من وجود مركبة مسجّلة ومؤهلة. تتلقى دائمًا التأكيد المحايد نفسه مهما كانت النتيجة، وهذا مقصود لمنع استخدام الخدمة لمعرفة من هو المسجّل.'] },
    { h: '٣. يصل التنبيه إلى السائق', p: ['إذا كانت المركبة مسجّلة ومؤهلة يصل إلى سائقها إشعار أو بريد أو رسالة نصية حسب اختياره. لا تحتوي الرسالة على اللوحة أو اسم أو موقع، بل رابط يفتح التنبيه بعد تسجيل الدخول.'] },
    { h: '٤. يرد السائق وترى النتيجة', p: ['يمكن للسائق تأكيد الاطلاع أو إخبارك بأنه قادم مع تقدير للوقت أو إرسال رد قصير عبر وسيط خاص أو إغلاق الطلب. ترى الحالة في صفحة طلبك ويمكنك إغلاقه بنفسك.'] },
    { h: 'ما لن يفعله PlatePing', ul: ['كشف مالك اللوحة أو ما إذا كانت مسجّلة.', 'مشاركة أي رقم هاتف أو بريد أو بيانات حساب بين الطرفين.', 'تتبع المركبات أو جمع موقع مستمر.', 'ضمان التسليم، فهو يعتمد على القنوات التي فعّلها السائق ومزوّدي الإشعارات.'] },
  ] },
  drivers: { title: 'للسائقين', intro: 'سجّل مرة واحدة وكن قابلًا للوصول عند الحاجة — بشروطك.', sections: [
    { h: 'بلا ملصقات ولا رموز QR', p: ['تُعرَّف مركبتك برقم لوحتها. لا شيء يُطبع أو يُلصق أو يُركَّب، ولا شيء يستطيع لص نزعه.'] },
    { h: 'أنت تتحكم في الإزعاج', ul: ['اختر الإشعارات أو البريد أو الرسائل لكل مركبة.', 'حدّد ساعات هدوء؛ لا يخترقها إلا ما سمحت له بالتصعيد.', 'تُمنع التنبيهات المكررة تلقائيًا.', 'احظر من يسيء الاستخدام وأبلغ عنه بنقرة.'] },
    { h: 'عدة مركبات وسيارات مشتركة', p: ['أضف أكثر من مركبة. هل تقود سيارة مؤجرة أو تابعة للشركة أو للعائلة؟ أضفها مع بيان علاقتك بها، ويمكن للمالك دعوة سائقين مخوّلين.'] },
    { h: 'توثيق صادق', p: ['تأكيد هاتفك أو بريدك ليس إثباتًا لملكية المركبة، ويعرضهما PlatePing منفصلين. حيث تتوفر جهة تسجيل مخوّلة أو مراجعة مستندات يمكنك توثيق المركبة، وفي غير ذلك تعمل مركبتك بوضع محدود معلن وبحدود أصرم.'] },
    { h: 'مجاني للسائقين', p: ['لا يُحجب أي تنبيه متعلق بالسلامة وراء اشتراك.'] },
  ] },
  businesses: { title: 'للأعمال', intro: 'المجمعات السكنية والمواقف والمراكز التجارية والمكاتب والأساطيل — حُلّ حوادث المركبات المعيقة دون اتصالات لاسلكية.', sections: [
    { h: 'رابط خاص بموقعك', p: ['تحصل كل منشأة على رابط إبلاغ ولافتة قابلة للطباعة. تُنسب البلاغات المقدمة عبره إلى موقعك وفق سياستك في الأسباب المقبولة والحد اليومي لكل لوحة.'] },
    { h: 'تُرى النتائج لا الملّاك', p: ['تعرض لوحتك عدد الحوادث وأزمنة الاستجابة والحل وتقارير التسليم لأسطولك. لا ترى أبدًا اسم مالك أو بيانات اتصاله أو ما إذا كانت اللوحة المبلَّغ عنها مسجّلة.'] },
    { h: 'تنبيهات الأسطول', p: ['سجّل مركباتك ليتلقى مشغّلوك التنبيه عند الحاجة لتحريك إحداها. ركن المركبات في موقعك لا يجعلك مالكًا لها.'] },
    { h: 'الفرق والتدقيق', ul: ['أدوار: مالك ومدير ومشغّل ومشاهد.', 'عزل صارم بين المنشآت: لا تقرأ منشأة بيانات أخرى أبدًا.', 'سجل تدقيق للتغييرات الإدارية.'] },
    { h: 'الأسعار', p: ['الخطط والمقاعد والحصص إعدادات قابلة للتغيير. راجع صفحة الأسعار للمقترح الحالي.'] },
  ] },
  trust: { title: 'الثقة والأمان', intro: 'وُجد PlatePing لتسهيل التواصل لا لتسهيل الوصول إلى الأشخاص.', sections: [
    { h: 'ما لا نكشفه أبدًا', p: ['لا يُعرض للمُبلِّغ اسم أو هاتف أو بريد أو عنوان أو معرّف حساب أو تفاصيل مركبة. لا يوجد دليل ملّاك ولا بحث عكسي.'] },
    { h: 'لا مؤشر على تسجيل اللوحة', p: ['يتلقى كل طلب الاستجابة نفسها وبالنمط الزمني نفسه سواء كانت اللوحة مسجّلة أم لا. تحسب حدود الاستخدام المحاولات لا المطابقات، ويؤدي إدخال لوحات كثيرة مختلفة من مصدر واحد إلى تشديد القيود.'] },
    { h: 'معنى «موثَّق»', ul: ['وسيلة الاتصال موثَّقة: يتحكم الشخص بالهاتف أو البريد، وليس هذا إثبات ملكية.', 'المركبة موثَّقة: أكدت جهة تسجيل مخوّلة أو مراجع بشري الصلة بالمركبة.', 'الوضع المحدود: حيث لا مصدر معتمد، تُسمح التنبيهات بحد يومي أقل ودون نص حر، ويُعلَم الجميع بذلك.'] },
    { h: 'الحماية من إساءة الاستخدام', ul: ['حدود لكل جهاز وشبكة ولوحة وزوج، تُطبَّق من الخادم.', 'اختبار CAPTCHA عند ظهور سلوك آلي.', 'تُحظر الروابط في الرسائل وتكون قصيرة وعبر وسيط داخل التطبيق.', 'يمكن للمستلم الإبلاغ عن المُبلِّغ وحظره، وتراجع فرقة الثقة والأمان البلاغات، وللمقيَّدين حق الاستئناف.'] },
    { h: 'بياناتك', p: ['تُشفَّر مستندات التحقق ولا يطّلع عليها إلا مراجعون مخوّلون (كل اطلاع مسجَّل) وتُحذف بعد مدة الاحتفاظ. تُمسح اللوحات والرسائل من الحوادث المغلقة بعد أيام. يمكنك تصدير حسابك أو حذفه في أي وقت.'] },
    { h: 'الطوارئ', p: ['PlatePing ليس خدمة طوارئ. إذا كان أحد في خطر أو اشتعلت مركبة فاتصل برقم الطوارئ المحلي.'] },
  ] },
  about: { title: 'عن PlatePing', intro: 'اسم عمل لفكرة بسيطة: يجب أن يستغرق الوصول إلى صاحب المركبة ثوانٍ ولا يكلّف أحدًا خصوصيته.', sections: [
    { h: 'المهمة', p: ['جعل التواصل مع المسؤول عن مركبة بسيطًا وسريعًا وخاصًا ومتاحًا عالميًا.'] },
    { h: 'أين نحن', p: ['PlatePing أساس منتج في مرحلة مبكرة. تنمو التغطية بتسجيل السائقين فقط. الاسم مؤقت حتى اكتمال فحوص العلامة التجارية والنطاق.'] },
    { h: 'مبادئنا', ul: ['الخصوصية في التصميم لا في السياسات.', 'نقول ما نعرفه فقط: أُرسل لا يعني سُلِّم، وسُلِّم لا يعني تم الاطلاع.', 'عالمي من اليوم الأول: الدول واللغات والمزوّدون إعدادات.', 'لا ندّعي أن تكاملًا يعمل قبل اختباره.'] },
  ] },
  faq: { title: 'الأسئلة الشائعة', intro: 'إجابات مباشرة عن الخصوصية والتغطية وآلية التنبيه.', sections: [
    { h: 'هل أحتاج إلى حساب لإرسال تنبيه؟', p: ['لا. يمكن إرسال التنبيهات المشروعة دون تسجيل، وتظهر فحوص إضافية إذا بدا الاستخدام آليًا. الحساب الاختياري يحفظ سجل بلاغاتك.'] },
    { h: 'هل سيرى السائق رقم هاتفي؟', p: ['أبدًا. يرى السبب ورسالتك القصيرة الاختيارية والوقت. وتمر الردود عبر PlatePing.'] },
    { h: 'لماذا يقول «إذا كانت هذه المركبة مسجّلة»؟', p: ['لأن PlatePing لا يؤكد عمدًا ما إذا كانت اللوحة مسجّلة، وهذا يحمي السائقين من الرصد والاستهداف.'] },
    { h: 'كيف أعرف أن السائق استلم؟', p: ['سترى «تم القبول» إلى أن يستجيب السائق. أما المراحل الأدق (أُرسل، سُلِّم، فُتح) فيراها السائقون والمشرفون. وبصفتك مُبلِّغًا تعرف النتيجة المهمة: تم الاطلاع، في الطريق، تم الحل.'] },
    { h: 'هل كل المركبات مشمولة؟', p: ['لا. لا تستقبل التنبيهات إلا المركبات المسجّلة، وتعتمد التغطية على عدد السائقين والمنشآت المنضمين في منطقتك.'] },
    { h: 'هل ملكية المركبة موثَّقة؟', p: ['حيث تتوفر جهة تسجيل مخوّلة أو مراجعة مستندات نعم. وفي غير ذلك نعمل بوضع محدود معلن. لا نعرض فحص البريد أو الهاتف دليلًا على الملكية.'] },
    { h: 'كيف أوقف التنبيهات؟', p: ['غيّر القنوات أو ساعات الهدوء في الإعدادات، أو أوقف التنبيهات لكل مركبة، أو احذف المركبة، أو احذف حسابك.'] },
    { h: 'ماذا لو أساء أحدهم الاستخدام؟', p: ['أبلغ عنه واحظره من التنبيه. تراجع فرقة الثقة والأمان البلاغات ويمكنها تقييد الحسابات، وللمقيَّدين حق الاستئناف.'] },
  ] },
  contact: { title: 'اتصل بنا', intro: 'الدعم وبلاغات السلامة وطلبات الخصوصية.', sections: [
    { h: 'الدعم', p: ['support@plateping.example — عنوان مؤقت. استبدله ببريد الدعم الحقيقي قبل الإطلاق.'] },
    { h: 'السلامة وإساءة الاستخدام', p: ['استخدم «الإبلاغ عن إساءة» في أي طلب أو تنبيه ليصل إلى فريق الثقة والأمان بالسياق الصحيح. وللطوارئ اتصل برقم الطوارئ المحلي.'] },
    { h: 'الخصوصية', p: ['privacy@plateping.example — عنوان مؤقت. تصدير الحساب وحذفه ذاتيان من الحساب ← بياناتك.'] },
  ] },
};
