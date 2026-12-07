# Architecture

**Modular monolith** (one deployable web app + one optional worker), PostgreSQL, adapters at every external boundary. No microservices.

```
 reporter / driver (browser)         mobile (Expo)             admin / business (browser)
         │  cookie session             │ bearer token                    │
         └──────────────┬──────────────┴─────────────────────────────────┘
                        ▼
   apps/web  (Next.js 15, App Router)
   ├─ pages (server components → services directly) + client islands
   └─ /api/v1/[...path]  → server/router.ts  (one route table → validation → authz → service)
         services: auth · vehicles(verification) · incidents · delivery · orgs · admin · analytics · privacy · prefs
                        │                                   │
              PostgreSQL (pg / PGlite)           provider adapters (packages/notifications, registry, storage)
                        ▲                                   │
   worker (scripts/worker.ts or POST /internal/cron): match incidents → send deliveries → retry → retention
```

## Packages
| Path | Responsibility |
|---|---|
| `packages/config` | **All jurisdiction logic as data**: plate formats, letter maps, verification methods, limited-verification mode, retention, legal-review flags; incident categories; plans. No `if (country == …)` in code. |
| `packages/shared` | Pure logic shared by web/mobile: plate normalization, verification state machine + eligibility, incident status ladder (+ public collapse), RBAC matrix, quiet hours, zod schemas, i18n dictionaries. |
| `packages/notifications` | Provider interface, registry with ordered failover, retry/backoff, templates (lock-screen safe), webhook signing/verification, real adapters (Resend, Twilio, Expo) and simulated adapters. |
| `packages/ui` | Accessible primitives, the plate component. |
| `apps/web/src/server` | Services, router, DB access, crypto. |
| `database/migrations` | SQL migrations (PostgreSQL ≥ 14). |

## Key decisions (ADR summary)
1. **Next.js route table instead of file-per-endpoint.** One `ROUTES` array drives routing, CSRF/Origin checks, error format and the generated OpenAPI file; tests call the handler directly. Trade-off: less idiomatic Next, much easier to audit.
2. **SQL-first migrations, thin query layer instead of Prisma/Drizzle.** Constraints (partial unique indexes, append-only audit trigger, advisory locks, `SKIP LOCKED`) are central to the privacy/ownership rules and read best as SQL. Trade-off: no generated types. Adding Drizzle later is additive.
3. **PGlite for development and tests.** A real PostgreSQL engine in-process: identical SQL and constraints, no server to install. Production uses `pg` against managed PostgreSQL (`DATABASE_URL`). *Not exercised against a hosted Postgres in this repo's environment — run the suite with `DATABASE_URL` pointing at a scratch database before launch.*
4. **Own authentication (scrypt, opaque server sessions, TOTP for admins)** instead of a hosted provider — fewer moving parts for the MVP and full control of the anti-enumeration behaviour. A hosted IdP (Auth0/Clerk/Cognito) is a drop-in replacement for `server/auth.ts`; passkeys would be added there.
5. **Matching is off the request path.** `POST /reports` only validates, rate-limits and inserts; matching and delivery planning run in `processIncident` (after-response or worker). This is what makes response *content and timing* independent of whether a plate is registered.
6. **Public status collapses.** Reporters see pending/acknowledged/coming/resolved/expired. Everything before the driver acts is "pending" — including unmatched, suppressed, queued, sent, delivered.
7. **Database-backed rate limits** (sliding window, advisory lock). Correct across instances with no extra infra; move to Redis if write volume demands.
8. **Evidence is encrypted before it reaches storage** (AES-256-GCM, key derived from `APP_SECRET` with HKDF), never publicly addressable, readable only via an audited endpoint.
9. **Simulation mode is explicit and separate.** `SIMULATION_MODE=true` enables fictional jurisdiction `ZZ`, simulated providers (refused by the registry otherwise), `/dev/*` endpoints, the CAPTCHA bypass token and a visible banner. A test proves simulated providers are unusable when it is off.
10. **shadcn/ui not used.** Accessible native-element components in `packages/ui` match the brand with no runtime dependency; Radix primitives can be added for complex widgets.

## Request lifecycle: report
`POST /reports` → origin/content-type checks → zod → jurisdiction & category enabled? → plate normalization (422 on bad format only) → CAPTCHA escalation → limits (device/hour/day, IP, plate-hash, device+plate pair, distinct-plates-per-IP) → insert incident (accepted) → **identical 202**. Then `processIncident`: candidates → eligibility → contested? → blocks → duplicate window → per-target cap (stricter in limited mode) → org cap → recipients (owner + active authorized drivers, or fleet operators) → `planDeliveries` (channels, verified destinations, quiet hours) → `processDueDeliveries` (SKIP LOCKED claim, provider failover, attempts logged, backoff, dead-letter) → webhooks (signed, replay-safe) advance status monotonically.

## Multi-region / global
Jurisdiction code is the namespace for plates (`US-CA` ≠ `US-NY`). Region-specific providers: `*_PROVIDERS` env lists per channel (e.g. a regional SMS gateway first). Per-jurisdiction feature flags and a runtime enable switch (admin). Data residency: deploy one stack per region; the schema has no cross-region dependencies.
