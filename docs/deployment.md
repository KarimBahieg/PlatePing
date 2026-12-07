# Deployment & production readiness

## Local development
```bash
npm install
cp .env.example .env.local        # SIMULATION_MODE=true, embedded PostgreSQL (PGlite)
npm run db:migrate && npm run db:seed
npm run dev                       # http://localhost:3000   (open /dev/outbox to see simulated messages)
npm run worker                    # optional: reliable matching/delivery loop (dev also processes after each report)
npm test                          # 73 tests; npm run typecheck; npm run build
npm run db:reset                  # wipe local data
```
Seeded fictional accounts (password `PlatePing!Demo2026`): `sara@plateping.test` (verified driver, plate `DEMO 100`), `omar@…` (limited mode, `DEMO 200`), `lina@…`/`youssef@…` (pending review: `DEMO 300`/`DEMO 400`), `reem@…` (reporter), `owner@palmcourt.test` (org owner; premises link `/r/palm-court-demo`), `owner@harbormall.test`; admins `admin@`, `reviewer@`, `safety@`, `support@`, `analyst@plateping.test` with TOTP secret `JBSWY3DPEHPK3PXP` (dev only — add it to any authenticator app).
Demo walk-through: `/report` → plate `DEMO 100` → status page → `/dev/outbox` (alert) → sign in as Sara → `/app/inbox` → respond → the status page updates.

## Mobile
```bash
cd apps/mobile && npm install
EXPO_PUBLIC_API_URL=http://<your-LAN-ip>:3000 npx expo start   # Expo Go / simulator
```
Push requires a physical device, an EAS project ID in `app.json`, and `EXPO_PUSH_ENABLED=true` on the server. Production builds: EAS Build + store accounts.

## Production
1. Provision PostgreSQL; set `DATABASE_URL`; run `npm run db:migrate` as a release step (migrations are forward-only).
2. Set `NODE_ENV=production`, `SIMULATION_MODE=false` (or unset), a 48+ char `APP_SECRET`, `BASE_URL`, `CRON_SECRET`, provider credentials, `ENABLED_CATEGORIES` (default: `blocking` only).
3. Deploy web (`npm run build && npm start`, or the Dockerfile — untested) **and** at least one worker (`npm run worker`) — or call `POST /api/internal/cron` every minute (`Authorization: Bearer $CRON_SECRET`, `?retention=1` hourly).
4. `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run admin:create`, sign in, enrol MFA. Never run `db:seed` in production (it refuses unless simulation is on).
5. Disable jurisdictions you have not cleared legally (admin → Jurisdictions); `ZZ` is unavailable outside simulation.
6. Put a CDN/WAF in front; forward the client IP in `X-Forwarded-For` from a trusted proxy only (rate limits trust the first value).

## Production-readiness checklist
- [ ] Upgrade Next.js to 16.x (clears `npm audit`) and re-run tests/build
- [ ] Hosted PostgreSQL: run full suite against it; configure PITR backups and a restore drill
- [ ] S3/KMS `EvidenceStorage` adapter + malware scanning on upload
- [ ] APP_SECRET key versioning / KMS envelope encryption
- [ ] Real provider smoke tests (email, SMS per country, push) + vendor webhook verifiers
- [ ] CAPTCHA keys; WAF; per-country SMS allow-list and spend alarms
- [ ] CSP nonces (remove `'unsafe-inline'`)
- [ ] Real support/privacy mailboxes (placeholders in content); legal review of privacy/terms/cookies per jurisdiction
- [ ] Accessibility audit (axe + screen readers + RTL review by native speakers); real-device responsive QA
- [ ] Mobile: device/simulator QA, push end-to-end, store assets & privacy labels
- [ ] Penetration test; load test of report endpoint and worker
- [ ] Observability: error tracking, uptime, alerts listed in docs/security.md
- [ ] Trademark/domain clearance for the name
