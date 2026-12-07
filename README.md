# PlatePing — your car. Connected.

A global vehicle notification platform: enter a license plate, send a notification to the registered driver, resolve the issue — **no QR codes, stickers or physical installation**, and without ever exposing who the driver is. *"PlatePing" is a working name pending trademark/domain checks.*

| | |
|---|---|
| **Web** (`apps/web`) | Next.js 15 · React 19 · TypeScript · Tailwind — marketing site, reporter flow, driver app, admin console, business dashboard, versioned REST API (`/api/v1`, OpenAPI in `docs/openapi.yaml`) |
| **Mobile** (`apps/mobile`) | Expo / React Native — driver app + anonymous reporting, same backend |
| **Packages** | `config` (jurisdictions, categories, plans) · `shared` (plate rules, verification & incident state, RBAC, i18n) · `notifications` (provider adapters, retries, webhooks) · `ui` |
| **Data** | PostgreSQL via SQL migrations (`database/`) · embedded PGlite for local dev/tests |
| **Brand** | `branding/` — "The Intelligent P" SVG logo system, icons, tokens, guidelines (navy → cobalt → purple, Inter + Cairo) |
| **Languages** | English + Arabic (RTL) |

**Run it:** [RUN.md](RUN.md) · **Put it live (step-by-step with checkers):** [docs/GO-LIVE.md](docs/GO-LIVE.md).  
**Read first:** [docs/limitations.md](docs/limitations.md) — what is tested, what is simulated, what is missing.

## Quick start (no paid services needed)
```bash
npm install
cp .env.example .env.local
npm run db:migrate && npm run db:seed
npm run dev          # http://localhost:3000
```
Everything runs in **simulation mode**: fictional jurisdiction `ZZ`, simulated email/SMS/push (see `/dev/outbox`), fictional seeded accounts (password `PlatePing!Demo2026`), visible banner on every page. Try:

1. Home page → interactive demo (client-only, sends nothing).
2. `/report` → country *Demo Land*, plate `DEMO 100`, send → you land on the request status page.
3. `/dev/outbox` → the simulated alert (lock-screen safe text + deep link).
4. Sign in as `sara@plateping.test` → *Alerts* → *I'm coming* → the status page flips to "On the way".
5. Admin: `reviewer@plateping.test` (TOTP secret `JBSWY3DPEHPK3PXP`) → Verification queue (`DEMO 300`).
6. Business: `owner@palmcourt.test` → `/business`; premises link `/r/palm-court-demo`.

## Commands
| | |
|---|---|
| `npm run dev` / `build` / `start` | web app |
| `npm test` | 73 tests (shared, notifications, services, API, isolation, i18n/RTL contracts) |
| `npm run typecheck` · `npm run check` | types + tests |
| `npm run db:migrate` · `db:seed` · `db:reset` | database |
| `npm run worker` · `npm run retention` | delivery worker · retention/erasure job |
| `npm run admin:create` | bootstrap a privileged account (MFA enrolment forced on first login) |
| `npm run docs:openapi` · `npm run brand:build` | regenerate OpenAPI / logo & icon assets |

## How privacy is enforced (short version)
Matching never runs on the request path and every report gets the same 202; reporters see only *pending → seen → on the way → resolved*; there is no lookup endpoint; messages go through a relay; contact-verified is never shown as owner-verified; limits are server-side and independent of whether a plate exists; evidence is encrypted and every read is audited; accounts can be exported and hard-deleted. Details: [threat model](docs/threat-model.md) · [security](docs/security.md) · [verification](docs/verification.md).

## Documentation
[PRD & journeys](docs/prd.md) · [Architecture & decisions](docs/architecture.md) · [Database](docs/database.md) · [Threat model](docs/threat-model.md) · [Verification](docs/verification.md) · [Security & legal checklist](docs/security.md) · [Integrations, accounts & costs](docs/integrations.md) · [Deployment & readiness](docs/deployment.md) · [Financial assumptions](docs/financial-assumptions.md) · [Brand guidelines](branding/BRAND_GUIDELINES.md) · [Limitations](docs/limitations.md)

Sample data is fictional; contact addresses and legal text are placeholders/drafts for qualified review.
