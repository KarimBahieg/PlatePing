# Security, privacy & operations

## Controls implemented (see docs/threat-model.md for mapping to tests)
Server-side limits (device, IP, plate hash, pair, distinct plates, user, OTP, sign-in) · CAPTCHA escalation (Turnstile adapter, fails closed) · scrypt password hashing · opaque, hashed, revocable sessions (14 days; admin 8 hours) · TOTP MFA required for admin roles · lockout · CSRF origin checks · zod validation on every body · parameterized SQL only · security headers (CSP, HSTS, frame-deny, nosniff, referrer, permissions-policy, COOP) · evidence encrypted (AES-256-GCM) in private storage with audited access · append-only audit log · least-privilege RBAC · tenant isolation choke point · signed, replay-protected webhooks · keyed hashes for device/IP/plate in limits and analytics · self-service export & hard delete · retention job · production refuses to boot without `APP_SECRET`/`DATABASE_URL` (unless simulation is explicitly on).

## Secrets & keys
Environment variables only (`.env.example`). `APP_SECRET` peppers hashes and derives encryption keys: **rotating it invalidates sessions and makes existing encrypted evidence/MFA secrets unreadable** — implement key versioning (envelope encryption with a KMS data key) before the first real launch; until then treat the value as permanent and back it up in a secrets manager.

## Encryption
In transit: terminate TLS at the edge (HSTS is set). At rest: use managed PostgreSQL encryption + encrypted object storage (SSE-KMS); evidence files are additionally application-encrypted.

## Backup & recovery (to configure in the hosting platform)
Point-in-time recovery on PostgreSQL (≥ 7 days), daily snapshot retained 30 days, quarterly restore drill, evidence bucket versioning with lifecycle matching retention. Target RPO ≤ 15 min, RTO ≤ 4 h (proposal). Note deletion requests: restored backups must re-apply `deletion_requests` — keep the keyed hash list and replay it after a restore.

## Monitoring & incident response (runbook outline)
- Dashboards: `/admin` health (queue backlog, dead deliveries, unprocessed incidents, review backlog), provider status. Wire an error tracker (Sentry or equivalent) and uptime checks on `/api/health`.
- Alert on: dead-letter growth, `unprocessed > 0` for 5 min, SMS spend, 5xx rate, auth failure spikes, evidence-read volume per reviewer.
- Severity 1 (suspected data exposure): contain (revoke sessions, rotate `APP_SECRET`/provider keys, disable jurisdiction/providers from admin) → preserve audit logs → assess scope with `audit_events` → notify regulators/users within legal windows (72 h GDPR) → post-mortem.
- Abuse campaign: raise limits via config, suspend accounts (revokes sessions), disable category/jurisdiction.

## Dependency scanning
CI runs `npm audit --omit=dev --audit-level=high`. Current state: 2 advisories through Next 15's bundled PostCSS (build-time only). **Upgrade to Next 16 before production.** Enable Dependabot/Renovate.

## Legal review checklist (not legal advice — needs qualified counsel per jurisdiction)
- Lawful basis, notices and records of processing for plate data (plates are personal data in many regimes) and for reporters' device/IP hashes.
- GDPR/UK GDPR (DPIA likely required), Egypt PDPL (Law 151/2020), Saudi PDPL, UAE PDPL, Morocco 09-08, CCPA/CPRA; cross-border transfer mechanisms; DPO/representative duties.
- Electronic-marketing/SMS rules: PECR, TCPA, NTRA/CST/TDRA sender registration and templates; consent wording.
- Access to registration data: DPPA (US), DVLA/KBA restrictions, national registries — **no scraping or unofficial lookups**.
- Terms of service, liability, acceptable use, law-enforcement request policy, minimum age (service assumes adults; collecting ages was avoided).
- Cookie/consent obligations if analytics or marketing tools are added.
- Trademark/domain clearance for "PlatePing".

## Privacy engineering notes
No analytics SDKs; metrics are aggregate server-side queries. Reporter IP/device appear only as keyed hashes in rate-limit rows (deleted after 2 days) and the device hash on incidents (used for blocks; plates and text are minimised after 7 days). Lock-screen notifications carry no plate, name or location.
