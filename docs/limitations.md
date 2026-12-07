# Honest status: what is verified, what is not

## Verified in this repository (run `npm run check`)
- 73 automated tests on a real PostgreSQL engine (PGlite): end-to-end report→alert→respond→resolve; anti-enumeration (identical responses, off-path matching); rate limits, CAPTCHA escalation, duplicate/flood suppression, block + abuse; verification state machine, exclusivity, contested plates, transfer, authorized drivers, review RBAC & MFA, audited evidence reads; cross-user and cross-organization isolation; webhook signature/replay; retry/dead-letter; quiet hours; export & deletion; retention; appeals; CSRF; OpenAPI ⇄ router consistency; translation completeness; RTL source checks and Arabic SSR rendering.
- **Live end-to-end run** (`npm run e2e`, 26 checks, 158 routes crawled with 0 dead links): the full driver → verification → report → alert → respond → message → resolve journey, plus invalid plate, unsupported jurisdiction, unregistered plate (identical response), duplicate/rate limit, abuse + block, CSRF, forgot-password, support form, account deletion — driven over real HTTP against the built server, in simulation mode.
- `next build` succeeds; the built server was exercised over HTTP (pages, Arabic `dir="rtl"`, security headers, report → delivery → outbox).
- Mobile app: `tsc` clean and Metro/Hermes Android bundle succeeds.

## Implemented but NOT proven
- **Real providers** (Resend, Twilio, Expo, Turnstile): coded to documented APIs, never called (no credentials). Vendor webhook signature formats are not implemented (generic HMAC only).
- **Hosted PostgreSQL** (`pg` path), Docker image, CI workflow: written, not executed.
- **Mobile runtime**: not run on a device/simulator; push not tested; Arabic RTL toggle needs an app reload; mobile cannot upload documents (web only).
- **Browser rendering**: no browser was available. Layout, responsiveness, visual polish, colour contrast and keyboard/screen-reader behaviour were **not visually or tool-tested** — only structurally (semantic markup, logical CSS utilities, focus/reduced-motion rules).

## Not built
Incident photo upload · passkeys · reporter push/email updates (status page polls every 5 s) · real registry integrations (none exist; simulated only) · payment collection · malware scanning · S3 storage adapter · key rotation · anonymous call/SMS relay (in-app messaging only) · CSV/report exports for businesses · organization-level evidence verification for fleet vehicles (fleet vehicles use contact-level eligibility, so fleets in jurisdictions without limited mode are not alertable yet) · org-visible delivery reports beyond aggregate counts.

## Known trade-offs
Off-path processing uses `setImmediate` — unreliable on serverless; run the worker/cron. Matching responses are timing-equivalent at the HTTP layer; database-level timing differences are not eliminated. Long legal texts exist in English only (marked as drafts). All sample content and contact addresses are placeholders; seed data is fictional (`ZZ`/`DEMOnnn`, `.test` domains).
