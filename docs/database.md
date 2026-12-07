# Database

PostgreSQL ≥ 14, migrations in `database/migrations/*.sql` (applied in order, tracked in `schema_migrations`; `npm run db:migrate`). All primary keys are UUIDs except append-only logs (`bigserial`).

| Domain | Tables |
|---|---|
| Identity | `users` (+`admin_role`, encrypted TOTP secret), `user_identities` (password; passkey/OIDC-ready), `contact_verifications`, `sessions` |
| Vehicles | `jurisdictions`, `vehicles` (composite `jurisdiction_code + plate_normalized`), `vehicle_claims`, `verification_evidence` (metadata only), `verification_reviews`, `authorized_drivers` |
| Notifications | `notification_preferences` (default + per vehicle), `push_endpoints`, `notification_deliveries`, `delivery_attempts`, `webhook_events` |
| Incidents | `incident_categories`, `incidents`, `incident_status_history`, `incident_recipients`, `incident_messages` |
| Safety | `abuse_reports`, `blocked_relationships`, `rate_limit_events`, `appeals`, `support_access_grants` |
| Business | `organizations`, `organization_memberships`, `organization_subscriptions` |
| Compliance | `audit_events` (append-only trigger), `consent_records`, `deletion_requests` |
| Dev only | `dev_outbox` (written solely by simulated providers) |

## Constraints that carry business rules
- `vehicles_one_verified` — one *verified* registration per jurisdiction+plate (partial unique index).
- `vehicles_user_plate` / `vehicles_org_plate` — no duplicate registrations per owner.
- `vehicles` CHECK — owned by a user **xor** an organization.
- `incidents_idem` — idempotent report retries per device.
- `audit_events` trigger — update/delete raise.
- `notification_deliveries` partial index on due work → `FOR UPDATE SKIP LOCKED` claims.

## Deletion
Account deletion hard-deletes `users` (cascade: vehicles, claims, evidence rows, prefs, sessions, consents, endpoints, memberships); incidents survive with `reporter_user_id`/`target_vehicle_id` nulled; `deletion_requests` keeps a keyed hash only. Soft deletion is used only for vehicles (`deleted_at`) so open incidents stay consistent, and evidence is purged at that moment. See `server/privacy.ts` and `npm run retention`.

## Not stored
Precise or continuous location, reporter contact details, full evidence contents in the DB, card data, raw IPs (keyed hashes only).
