# PlatePing — product requirements & user journeys

## Problem and principle
A driver is blocked in and cannot reach the person who parked there. **Defining principle: no QR codes, no stickers, no physical installation** — the registered plate is the only handle, and a reporter never needs (or receives) the owner's identity, phone, email or account details.

## Users
Reporter (usually anonymous) · Registered driver (owner, authorized driver of a leased/company/rental/family vehicle) · Organization staff (owner/admin/operator/viewer) · Platform staff (super admin, verification reviewer, trust & safety, support, analyst).

## Scope — MVP status
| Area | Requirement | Status |
|---|---|---|
| Report | Plate + jurisdiction + reason + short message → neutral 202; no account needed; anti-abuse (limits, CAPTCHA escalation) | ✅ built, tested |
| Report | Optional incident photo | ❌ not built (needs a moderation/retention design — see limitations) |
| Match | Normalize per jurisdiction, eligibility by verification state, contested/duplicate/blocked/capped handling | ✅ |
| Notify | Push/email/SMS provider layer, retries, failover, quiet hours, receipts via signed webhooks | ✅ with simulated adapters; real adapters coded, **untested live** |
| Respond | Acknowledge, "I'm coming", ETA, predefined replies, private relay, resolve, abuse report, block | ✅ |
| Reporter updates | Status page (polling), follow-ups (max 3), mark resolved, report misuse | ✅ (no push to reporters) |
| Registration | Email/phone + password, OTP verification, vehicles, multi-vehicle, authorized drivers | ✅ (passkeys: not built) |
| Verification | Registry adapter, documents, manual queue, authorized-driver, statuses, limited mode | ✅ framework; no real registry exists |
| Admin | RBAC (5 roles), MFA, review queue, abuse, appeals, users, incidents, deliveries, jurisdictions, providers, audit, privacy, analytics, health | ✅ |
| Business | Orgs, team roles, fleet, premises link & policy, incidents, metrics, subscription entitlements, audit | ✅ (billing provider not connected) |
| Mobile | Expo app: onboarding, auth, vehicles, verification, inbox, details/respond/chat, history, settings, privacy/delete, help, anonymous report | ✅ compiles & bundles; **not run on a device** |
| i18n | English + Arabic, RTL | ✅ core flows; long legal text English-only |
| Privacy | Export, deletion, retention jobs, consent records | ✅ |

## Core journeys
**J1 — Blocked-in reporter (anonymous).** Open site → enter plate → pick country/reason → *Send notification* → "Request accepted" page (token URL) → sees *Seen / On the way (~N min) / Resolved* when the driver acts → taps *Mark as resolved*. They never learn whether the plate was registered.

**J2 — Driver receives an alert.** Push/email/SMS ("Vehicle alert", no plate/name) → deep link → sign in → alert detail → *I'm coming* / ETA / predefined reply / chat / *Resolve* → or *Report abuse & block*.

**J3 — Register a vehicle.** Sign up (email or phone) → OTP → *contact verified* → add vehicle (jurisdiction, plate, relationship) → choose verification method (registry where available · document · manual · authorized driver) → status moves unverified → contact verified → evidence submitted → under review → vehicle verified (or rejected with reviewer note).

**J4 — Reviewer.** Queue → open claim → see claimant name, contact-verified badge, competing claims → view evidence (audited) → approve / request info / reject (+ explicit ownership-transfer confirmation if another account holds the plate).

**J5 — Business site.** Create org → share premises link → incidents list (masked plates, reporter-visible status only) → fleet vehicles alert operators → policy (accepted reasons, per-plate cap) → metrics → team/audit.

**J6 — Restricted user.** Suspension → sign-in shows appeal form (credentials + message) → trust & safety overturns/upholds.

## Principal metric
Percentage of **eligible, legitimate** incidents resolved through PlatePing (matched, not suppressed, no false-report/harassment/spam abuse report). Sent, delivered, opened, acknowledged and resolved are reported separately (`/admin`).

## Non-goals
Public vehicle-owner lookup · location tracking · mass messaging · paywalling safety alerts · assuming a global plate registry.

## Assumptions & external dependencies
Registry access is jurisdiction-specific and legally gated; SMS sender registration varies by country; push needs Apple/Google credentials via Expo; email needs a verified sending domain; CAPTCHA needs Cloudflare Turnstile keys; billing needs a provider. See docs/integrations.md.
