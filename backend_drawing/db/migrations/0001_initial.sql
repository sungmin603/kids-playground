CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email CITEXT UNIQUE,
  display_name VARCHAR(80),
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  email_verified_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT users_status_check CHECK (status IN ('pending_verification', 'active', 'suspended', 'deleted'))
);

CREATE TABLE IF NOT EXISTS user_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  provider VARCHAR(32) NOT NULL,
  provider_subject VARCHAR(160) NOT NULL,
  provider_email CITEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_subject)
);

CREATE TABLE IF NOT EXISTS models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  default_axis VARCHAR(16) NOT NULL DEFAULT 'front',
  is_public BOOLEAN NOT NULL DEFAULT false,
  source_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT models_status_check CHECK (status IN ('draft', 'validating', 'processing', 'ready', 'failed', 'inactive', 'archived')),
  CONSTRAINT models_axis_check CHECK (default_axis IN ('front', 'side', 'top'))
);

CREATE TABLE IF NOT EXISTS processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type VARCHAR(48) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'queued',
  source_path TEXT,
  axis VARCHAR(16),
  model_slug VARCHAR(120),
  requested_by UUID REFERENCES users(id),
  attempts INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  input_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT processing_jobs_status_check CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled', 'superseded')),
  CONSTRAINT processing_jobs_axis_check CHECK (axis IS NULL OR axis IN ('front', 'side', 'top'))
);

CREATE TABLE IF NOT EXISTS job_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES processing_jobs(id),
  event_type VARCHAR(80) NOT NULL,
  message TEXT,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS artworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES users(id),
  guest_session_id VARCHAR(120),
  model_slug VARCHAR(120) NOT NULL,
  axis VARCHAR(16) NOT NULL,
  title VARCHAR(160) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'saved',
  visibility VARCHAR(32) NOT NULL DEFAULT 'private',
  painted_url TEXT NOT NULL,
  canvas_state_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT artworks_owner_check CHECK (owner_user_id IS NOT NULL OR guest_session_id IS NOT NULL),
  CONSTRAINT artworks_axis_check CHECK (axis IN ('front', 'side', 'top')),
  CONSTRAINT artworks_status_check CHECK (status IN ('draft', 'saved', 'published', 'archived', 'deleted')),
  CONSTRAINT artworks_visibility_check CHECK (visibility IN ('private', 'unlisted', 'public', 'classroom'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id),
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(80),
  target_id UUID,
  request_id VARCHAR(120),
  before_json JSONB,
  after_json JSONB,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_identities_user_id ON user_identities(user_id);
CREATE INDEX IF NOT EXISTS idx_models_public_status ON models(is_public, status);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_status_queued ON processing_jobs(status, queued_at);
CREATE INDEX IF NOT EXISTS idx_artworks_owner_updated ON artworks(owner_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_artworks_guest_updated ON artworks(guest_session_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created ON audit_logs(actor_user_id, created_at DESC);
