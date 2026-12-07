# Threat model (STRIDE-oriented, MVP)

**Assets:** owner identity & contact data · plate↔person association · verification evidence · session tokens · admin capabilities · delivery budget (SMS) · reputation.
**Actors:** anonymous attacker/stalker, malicious reporter, malicious registrant (squatter/impersonator), curious/compromised insider, compromised provider, bot operator.

| # | Threat | Control (implemented unless noted) | Test |
|---|---|---|---|
| T1 | **Plate enumeration** — learn which plates are registered | Identical 202 body/headers; matching off request path; reporter-visible status collapsed; limits count attempts not matches; distinct-plates-per-IP limit; CAPTCHA escalation; no lookup endpoint | `privacy-lookup`, `abuse` |
| T2 | **Owner identification / stalking** (name, address, movements) | No owner data in any public or reporter response; relay messaging; no location collection; org views masked & public-status-only | `privacy-lookup`, `isolation` |
| T3 | **Harassment / flooding one driver** | Per-pair 15-min limit, 10-min duplicate suppression, per-target daily cap, recipient block (device + account), abuse reports, suspension + appeal | `abuse` |
| T4 | **Plate squatting / false ownership claim** | Contact ≠ vehicle verification everywhere; unique verified registration; contested plates receive nothing; verified claim supersedes; explicit audited transfer; limited mode hides free text and lowers caps | `verification` |
| T5 | **Account takeover** | scrypt, per-IP & per-identifier limits, lockout, OTP with attempt cap, constant-work sign-in, identical errors, session revocation on role change/suspension; MFA mandatory for admins. *Passkeys and new-device alerts: not built* | `account`, `verification` |
| T6 | **Account enumeration** (sign-up, invites, member add) | Identical responses; existing holders are notified out-of-band | `privacy-lookup`, `verification` |
| T7 | **CSRF** | SameSite=Lax HttpOnly cookies + Origin check on every state-changing cookie request; bearer tokens exempt | `isolation` |
| T8 | **XSS / injection** | React escaping, zod validation, parameterized SQL only, CSP + `nosniff` + frame denial, link-free messages, evidence served with `sandbox` CSP and `no-store` | build/CSP; code review |
| T9 | **Broken access control / IDOR** | Ownership/membership checked in SQL on every resource; 404 (not 403) for foreign resources; org access via a single choke point; RBAC matrix + MFA gate | `isolation`, `verification` |
| T10 | **Malicious upload** | 5 MB cap, MIME allow-list + magic-byte sniffing, encrypted at rest, never rendered inline to users, admin-only audited read. *No malware scanning — add ClamAV/provider before launch* | `verification` |
| T11 | **Webhook forgery / replay** | HMAC-SHA256 over `t.body`, 5-min window, event-ID dedupe, status only moves forward | `delivery` |
| T12 | **Insider misuse** | Least-privilege roles, masked contact data, time-boxed audited support grants, reviewer cannot review own claim, append-only audit (DB trigger), every evidence read logged | `isolation`, `db` |
| T13 | **Cross-tenant leak** | Tenant choke point + tests for every org endpoint | `isolation` |
| T14 | **SMS toll fraud / cost exhaustion** | SMS off by default, needs verified phone + consent, per-target caps, retry cap, per-user OTP limits. *Add per-country SMS allow-lists and spend alarms* | `delivery` |
| T15 | **Secrets leakage** | Env-only secrets, no `NEXT_PUBLIC_` secrets, prod refuses missing `APP_SECRET`; simulation endpoints 404 in production mode | `delivery` |
| T16 | **Data retention creep** | Retention job (plates/messages/evidence/rate events/sessions), self-service export & hard delete | `account` |
| T17 | **Bot signups / abuse at scale** | IP limits, OTP limits, CAPTCHA escalation (Turnstile adapter; fails closed). *WAF/bot management at the edge recommended* | `abuse` |
| T18 | **Supply chain** | Lockfile, CI audit step. `npm audit` currently reports 2 advisories via Next 15's bundled PostCSS (build-time; no untrusted CSS is processed) — **upgrade to Next 16 before production** | CI |

**Residual risks accepted for MVP:** timing side-channels at the database level (mitigated by off-path matching, not eliminated); inline scripts in CSP (`'unsafe-inline'` required by current Next output — move to nonces); limited-verification mode inherently allows claims on unverified plates (bounded by caps, contested-block, disclosure).
