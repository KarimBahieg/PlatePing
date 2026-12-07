# External accounts, credentials, approvals and estimated cost

The app runs fully without any of these (simulation mode). **None of the real adapters has been exercised against a live account in this repository** — each needs the smoke test shown.

| Service | Used for | Needed to | Env vars | Smoke test | Indicative cost* |
|---|---|---|---|---|---|
| Managed PostgreSQL (Neon, Supabase, RDS, Cloud SQL, Azure) | primary datastore | go live | `DATABASE_URL`, `DB_SSL` | `DATABASE_URL=… npm run db:migrate && npm test` | $15–150/mo |
| App hosting (Vercel, Fly, Render, ECS, Cloud Run, VPS) + worker | web + `npm run worker` | go live | — | `GET /api/health` | $20–150/mo |
| Private object storage (S3/GCS/R2/Azure Blob) | verification evidence | production verification | implement `EvidenceStorage` (see `server/storage.ts`) | upload + audited read + purge | ≈ $1–10/mo |
| Resend (or other email API) | OTP & alert emails | email channel | `RESEND_API_KEY`, `EMAIL_FROM` (+ SPF/DKIM) | sign up with a real address | free tier → ≈ $20/mo |
| Twilio (or regional SMS: Unifonic, Infobip, Vonage…) | SMS alerts & OTP | SMS channel | `TWILIO_*` | send to your own number | **per-message; country-dependent**; sender-ID registration in KSA/UAE/EG |
| Expo Push + Apple Developer + Google Play | mobile push & store release | mobile | `EXPO_PUSH_ENABLED=true`, `EXPO_ACCESS_TOKEN`, `eas.projectId` | register token on a device → report a test plate | Apple $99/yr, Google $25 once |
| Cloudflare Turnstile (or hCaptcha) | bot defence | production | `TURNSTILE_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | trigger >2 reports/hour | free |
| Registration-data provider / government e-service | automatic vehicle verification | per country, **only where lawful** | adapter + credentials | claim verification on a known test vehicle | contractual |
| Identity/document verification vendor (optional) | claim-based document checks | reduce evidence storage | new method | — | per check |
| Billing (Stripe or regional gateway) | B2B subscriptions | paid plans | not implemented | — | ≈ 2–3% + fixed |
| Error tracking, uptime, log shipping | operations | production | — | — | $0–100/mo |
| Legal review (per jurisdiction), pen-test, trademark search | compliance | launch | — | — | one-off, significant |
\* Orders of magnitude only; see `docs/financial-assumptions.md`.

## Webhooks
`POST /api/v1/webhooks/{provider}` verifies `X-PlatePing-Signature: t=<unix>,v1=<hmac>` with `WEBHOOK_SECRET_<PROVIDER>`. Resend (Svix) and Twilio use their own signature schemes: add a verifier for each (a few lines in `delivery.ts#handleWebhook`) and map the payload to `{eventId, type, messageId}`.

## Adding a provider / a country
- **Notification provider:** implement `NotificationProvider` (`packages/notifications/src/types.ts`), register it in `server/messaging.ts`, add its name to `*_PROVIDERS`.
- **Registry provider:** implement `RegistryProvider`, `registerRegistryProvider()`, set `registryProvider` in the jurisdiction config, add `'registry'` to `verificationMethods`.
- **Jurisdiction:** add an entry to `packages/config/src/jurisdictions.ts` (formats, letter map, limited-mode policy, retention, `legalReview` items). Nothing else in the code changes. A test asserts each example plate validates.
