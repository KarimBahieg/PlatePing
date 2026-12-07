-- PlatePing core schema. PostgreSQL 14+. All identifiers are UUIDs (non-guessable) except append-only logs.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  email_verified_at timestamptz,
  phone_e164 text,
  phone_verified_at timestamptz,
  password_hash text,
  display_name text NOT NULL,
  locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en','ar')),
  timezone text NOT NULL DEFAULT 'UTC',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deactivated','deleted')),
  suspended_reason text,
  admin_role text CHECK (admin_role IN ('super_admin','verification_reviewer','trust_safety','support_agent','analyst')),
  mfa_secret_enc text,
  mfa_enabled_at timestamptz,
  failed_login_count int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (email IS NOT NULL OR phone_e164 IS NOT NULL OR status = 'deleted')
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX users_phone_uq ON users (phone_e164) WHERE phone_e164 IS NOT NULL;

-- Federated / passkey identities (passkey enrolment is a documented extension point; table is ready).
CREATE TABLE user_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,              -- 'password' | 'passkey' | 'oidc:<issuer>'
  provider_subject text NOT NULL,
  public_data jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_subject)
);

CREATE TABLE contact_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email','phone')),
  destination text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contact_verifications_user ON contact_verifications (user_id, channel, created_at DESC);

CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip_hash text,
  user_agent text,
  mfa_passed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE jurisdictions (
  code text PRIMARY KEY,
  country_code text NOT NULL,
  name text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  feature_flags jsonb NOT NULL DEFAULT '{}',
  config_synced_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('compound','parking','mall','office','fleet','property_manager')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  settings jsonb NOT NULL DEFAULT '{"allowedCategories":["blocking"],"dailyCapPerPlate":3,"showMaskedPlates":true}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','operator','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE organization_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_code text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('trialing','active','past_due','canceled')),
  external_customer_id text,           -- billing provider reference; no card data is ever stored here
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  jurisdiction_code text NOT NULL REFERENCES jurisdictions(code),
  region_code text,
  plate_normalized text NOT NULL,
  plate_display text NOT NULL,
  nickname text,
  relationship text NOT NULL DEFAULT 'owner' CHECK (relationship IN ('owner','leased','company','rental','family')),
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','contact_verified','evidence_submitted','under_review','vehicle_verified','rejected','suspended','expired')),
  verification_method text,
  verified_at timestamptz,
  verification_expires_at timestamptz,
  notify_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK ((owner_user_id IS NOT NULL) <> (organization_id IS NOT NULL))
);
-- Strict exclusivity: only ONE vehicle-verified registration per (jurisdiction, plate).
CREATE UNIQUE INDEX vehicles_one_verified ON vehicles (jurisdiction_code, plate_normalized) WHERE verification_status = 'vehicle_verified' AND deleted_at IS NULL;
-- A person cannot register the same plate twice. Several unverified claimants MAY exist (contested) — see delivery rules.
CREATE UNIQUE INDEX vehicles_user_plate ON vehicles (owner_user_id, jurisdiction_code, plate_normalized) WHERE deleted_at IS NULL AND owner_user_id IS NOT NULL;
CREATE UNIQUE INDEX vehicles_org_plate ON vehicles (organization_id, jurisdiction_code, plate_normalized) WHERE deleted_at IS NULL AND organization_id IS NOT NULL;
CREATE INDEX vehicles_lookup ON vehicles (jurisdiction_code, plate_normalized) WHERE deleted_at IS NULL;

CREATE TABLE vehicle_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  claimant_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claim_type text NOT NULL CHECK (claim_type IN ('owner','authorized_driver')),
  method text NOT NULL CHECK (method IN ('registry','document','manual','authorized_driver')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','needs_info','approved','rejected','withdrawn')),
  registry_result jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES users(id),
  decision_note text
);
CREATE INDEX vehicle_claims_queue ON vehicle_claims (status, submitted_at);

-- Metadata only. The files themselves live in private object storage, encrypted, addressed by storage_key.
CREATE TABLE verification_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES vehicle_claims(id) ON DELETE CASCADE,
  uploader_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('registration_document','authorization_letter','other')),
  storage_key text NOT NULL,
  mime_type text NOT NULL,
  size_bytes int NOT NULL,
  sha256 text NOT NULL,
  retention_until timestamptz,
  purged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE verification_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES vehicle_claims(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES users(id),
  action text NOT NULL CHECK (action IN ('start_review','approve','reject','request_info','note')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE authorized_drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invited_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vehicle_id, user_id)
);

CREATE TABLE notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES vehicles(id) ON DELETE CASCADE,
  channels jsonb NOT NULL DEFAULT '{"push":true,"email":true,"sms":false}',
  quiet_start text,
  quiet_end text,
  emergency_escalation boolean NOT NULL DEFAULT false,
  language text NOT NULL DEFAULT 'en',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX notification_prefs_default ON notification_preferences (user_id) WHERE vehicle_id IS NULL;
CREATE UNIQUE INDEX notification_prefs_vehicle ON notification_preferences (user_id, vehicle_id) WHERE vehicle_id IS NOT NULL;

CREATE TABLE push_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('ios','android','web')),
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE incident_categories (
  code text PRIMARY KEY,
  severity text NOT NULL CHECK (severity IN ('routine','safety')),
  enabled boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_token_hash text NOT NULL UNIQUE,
  reporter_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reporter_device_hash text NOT NULL,
  jurisdiction_code text NOT NULL REFERENCES jurisdictions(code),
  plate_normalized text,                 -- cleared by the retention job once the incident is closed
  plate_hash text NOT NULL,              -- keyed HMAC, used for rate limits/analytics after the plate is cleared
  target_vehicle_id uuid REFERENCES vehicles(id) ON DELETE SET NULL,
  category_code text NOT NULL REFERENCES incident_categories(code),
  message text,
  organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted','queued','sent','delivered','acknowledged','coming','resolved','expired','suppressed')),
  suppress_reason text,
  restricted boolean NOT NULL DEFAULT false,  -- true when delivered under limited verification
  eta_minutes int,
  eta_at timestamptz,
  locale text NOT NULL DEFAULT 'en',
  idempotency_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  resolved_by text CHECK (resolved_by IN ('reporter','recipient','system','admin')),
  processed_at timestamptz,              -- set once matching/delivery planning has run (kept off the request path)
  expires_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX incidents_idem ON incidents (reporter_device_hash, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX incidents_target ON incidents (target_vehicle_id, created_at DESC);
CREATE INDEX incidents_org ON incidents (organization_id, created_at DESC);
CREATE INDEX incidents_reporter ON incidents (reporter_user_id, created_at DESC);
CREATE INDEX incidents_platehash ON incidents (plate_hash, created_at DESC);

CREATE TABLE incident_status_history (
  id bigserial PRIMARY KEY,
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor text NOT NULL CHECK (actor IN ('system','reporter','recipient','provider','admin')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE incident_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (incident_id, user_id)
);
CREATE INDEX incident_recipients_user ON incident_recipients (user_id, created_at DESC);

CREATE TABLE notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('push','email','sms')),
  destination text NOT NULL,
  kind text NOT NULL DEFAULT 'alert' CHECK (kind IN ('alert','update')),
  provider text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','delivered','failed','deferred','dead')),
  attempts int NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  provider_message_id text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  delivered_at timestamptz
);
CREATE INDEX deliveries_due ON notification_deliveries (next_attempt_at) WHERE status IN ('pending','deferred','failed');
CREATE INDEX deliveries_provider_msg ON notification_deliveries (provider_message_id);

CREATE TABLE delivery_attempts (
  id bigserial PRIMARY KEY,
  delivery_id uuid NOT NULL REFERENCES notification_deliveries(id) ON DELETE CASCADE,
  attempt_no int NOT NULL,
  provider text,
  outcome text NOT NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE incident_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('reporter','recipient','system')),
  sender_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'free' CHECK (kind IN ('free','predefined','system')),
  predefined_code text,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX incident_messages_incident ON incident_messages (incident_id, created_at);

CREATE TABLE abuse_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid REFERENCES incidents(id) ON DELETE SET NULL,
  filed_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  filed_by_role text NOT NULL CHECK (filed_by_role IN ('reporter','recipient')),
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','actioned','dismissed')),
  handled_by uuid REFERENCES users(id),
  handled_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz
);

CREATE TABLE blocked_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_device_hash text,
  blocked_user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  incident_id uuid REFERENCES incidents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (blocked_device_hash IS NOT NULL OR blocked_user_id IS NOT NULL)
);
CREATE INDEX blocked_lookup ON blocked_relationships (blocker_user_id);

CREATE TABLE rate_limit_events (
  id bigserial PRIMARY KEY,
  bucket text NOT NULL,
  key_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rate_limit_lookup ON rate_limit_events (bucket, key_hash, created_at DESC);

CREATE TABLE audit_events (
  id bigserial PRIMARY KEY,
  actor_user_id uuid,
  actor_role text,
  action text NOT NULL,
  target_type text,
  target_id text,
  organization_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}',
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_org ON audit_events (organization_id, created_at DESC);
CREATE INDEX audit_action ON audit_events (action, created_at DESC);
-- Append-only: audit rows can never be changed or removed by the application.
CREATE FUNCTION audit_immutable() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'audit_events is append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_no_update BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION audit_immutable();

CREATE TABLE consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('terms','privacy','sms_notifications','analytics')),
  version text NOT NULL,
  granted boolean NOT NULL,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,                          -- nulled when the account row is erased
  user_ref_hash text NOT NULL,           -- keyed hash so the request stays auditable without personal data
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE webhook_events (
  id text PRIMARY KEY,                   -- "<provider>:<event id>" — replay protection
  provider text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('account','vehicle')),
  subject_id uuid,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','upheld','overturned')),
  decided_by uuid REFERENCES users(id),
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);

CREATE TABLE support_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grantee_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- SIMULATION ONLY. Written by simulated notification providers; never written in production mode.
CREATE TABLE dev_outbox (
  id bigserial PRIMARY KEY,
  channel text NOT NULL,
  provider text NOT NULL,
  to_address text NOT NULL,
  subject text,
  body text NOT NULL,
  deep_link text,
  created_at timestamptz NOT NULL DEFAULT now()
);
