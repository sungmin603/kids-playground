# DB Schema 설계

## 문서 목적
현재 로컬 파일 중심의 3D coloring prototype을 상용 서비스로 확장하기 위한 PostgreSQL schema 초안을 정의한다.

이 설계는 다음 요구를 반영한다.

- guest, member, premium, creator, teacher, admin 등 role 기반 서비스 차이
- 회원가입, 로그인, 외부 identity provider 연동
- 모델 catalog, axis별 projection asset, GLB/GLTF source asset 관리
- 사용자의 artwork, draft, painted texture, canvas state 저장
- projection 같은 무거운 작업을 background job으로 추적
- public gallery, share link, moderation, audit log 기반 마련
- AWS S3/RDS/Cognito/SQS/ECS 배포 구조와 연결 가능

## 설계 원칙

- PostgreSQL을 기준으로 한다.
- 주요 id는 UUID를 사용한다.
- S3 object는 URL 전체가 아니라 `bucket`, `object_key`, `version_id`, `content_type`, `size_bytes`로 저장한다.
- 외부에 보여줄 URL은 backend가 asset 정책에 따라 생성한다.
- Cognito는 인증 provider로 사용하고, 제품 role/permission/entitlement는 DB를 최종 기준으로 둔다.
- 삭제는 가능한 한 soft delete를 우선한다.
- admin, billing, moderation, role 변경은 audit log를 남긴다.

## 주요 enum 값

PostgreSQL enum 또는 check constraint로 관리한다.

```sql
-- 계정 상태
-- pending_verification, active, suspended, deleted

-- role
-- guest, member, child, parent, premium, creator, teacher, partner, admin, super_admin

-- model status
-- draft, validating, processing, ready, failed, inactive, archived

-- axis
-- front, side, top

-- asset kind
-- source_model, source_texture, source_material, projection, projection_diffuse,
-- projection_mapping_image, projection_mapping_json, diffuse_origin, painted_texture,
-- canvas_state, thumbnail, preview_image, export_file, validation_report

-- artwork status
-- draft, saved, published, archived, deleted

-- visibility
-- private, unlisted, public, classroom

-- processing job status
-- queued, running, succeeded, failed, cancelled, superseded

-- subscription status
-- trialing, active, past_due, cancelled, expired

-- moderation status
-- not_required, pending_review, approved, rejected, reported, hidden
```

## ERD 요약

```text
users
  -> user_identities
  -> user_roles -> roles -> role_permissions -> permissions
  -> guest_sessions
  -> child_profiles
  -> user_entitlements
  -> subscriptions
  -> artworks -> artwork_versions -> artwork_assets -> storage_objects

services
  -> service_features
  -> plans -> plan_entitlements

models
  -> model_versions
  -> model_axes
  -> model_assets -> storage_objects
  -> processing_jobs

processing_jobs
  -> job_events
  -> storage_objects

share_links
  -> artworks

moderation_reports
  -> artworks

audit_logs
  -> users
```

## 1. Identity and Access

### users
회원 계정의 기본 테이블이다. guest는 `guest_sessions`로 먼저 관리하고, 가입 시 guest session의 artwork를 user에게 승격할 수 있다.

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email CITEXT UNIQUE,
  display_name VARCHAR(80),
  avatar_object_id UUID,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_verification',
  email_verified_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT users_status_check CHECK (
    status IN ('pending_verification', 'active', 'suspended', 'deleted')
  )
);
```

### user_identities
Cognito, Google, Apple 등 외부 인증 provider와 내부 user를 연결한다.

```sql
CREATE TABLE user_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  provider VARCHAR(32) NOT NULL,
  provider_subject VARCHAR(160) NOT NULL,
  provider_email CITEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_subject)
);
```

### roles
제품 내 role 정의다.

```sql
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

초기 role seed:

```sql
INSERT INTO roles (code, name) VALUES
  ('guest', 'Guest'),
  ('member', 'Member'),
  ('child', 'Child'),
  ('parent', 'Parent'),
  ('premium', 'Premium'),
  ('creator', 'Creator'),
  ('teacher', 'Teacher'),
  ('partner', 'Partner'),
  ('admin', 'Admin'),
  ('super_admin', 'Super Admin');
```

### permissions
route나 기능 단위 권한이다.

```sql
CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(80) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

초기 permission 예시:

```text
model.read_public
model.admin_upload
model.admin_process
model.admin_publish
artwork.create_guest
artwork.create_member
artwork.save
artwork.share
artwork.publish_public
artwork.moderate
export.high_resolution
service.classroom_manage
role.manage
billing.manage
```

### user_roles
한 user가 여러 role을 가질 수 있게 한다.

```sql
CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES users(id),
  role_id UUID NOT NULL REFERENCES roles(id),
  granted_by UUID REFERENCES users(id),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, role_id)
);
```

### role_permissions
role과 permission의 매핑이다.

```sql
CREATE TABLE role_permissions (
  role_id UUID NOT NULL REFERENCES roles(id),
  permission_id UUID NOT NULL REFERENCES permissions(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);
```

### guest_sessions
비회원 체험을 위한 익명 session이다.

```sql
CREATE TABLE guest_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anonymous_id VARCHAR(120) NOT NULL UNIQUE,
  promoted_user_id UUID REFERENCES users(id),
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_ip_hash VARCHAR(128),
  user_agent_hash VARCHAR(128)
);
```

### child_profiles
부모 계정 아래의 child profile이다.

```sql
CREATE TABLE child_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id UUID NOT NULL REFERENCES users(id),
  child_user_id UUID REFERENCES users(id),
  nickname VARCHAR(80) NOT NULL,
  birth_year SMALLINT,
  sharing_allowed BOOLEAN NOT NULL DEFAULT false,
  public_gallery_allowed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
```

## 2. Product, Plans, Entitlements

### services
서비스 탭 또는 제품 단위를 정의한다.

```sql
CREATE TABLE services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT services_status_check CHECK (
    status IN ('draft', 'beta', 'public', 'retired')
  )
);
```

초기 service seed:

```sql
INSERT INTO services (code, name, status, sort_order) VALUES
  ('3d_painting', '3D Painting', 'public', 10),
  ('printable_sheet', 'Printable Coloring Sheet', 'draft', 20),
  ('ar_preview', 'AR Preview', 'draft', 30),
  ('classroom', 'Classroom Mode', 'draft', 40);
```

### service_features
서비스별 기능 flag를 관리한다.

```sql
CREATE TABLE service_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES services(id),
  code VARCHAR(80) NOT NULL,
  name VARCHAR(120) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  rollout_percent INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_id, code),
  CONSTRAINT service_features_rollout_check CHECK (
    rollout_percent BETWEEN 0 AND 100
  )
);
```

### plans
guest, free member, premium 같은 상품 plan이다.

```sql
CREATE TABLE plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  billing_period VARCHAR(20),
  price_currency CHAR(3),
  price_amount_cents INTEGER,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### plan_entitlements
plan이 제공하는 기능과 quota를 정의한다.

```sql
CREATE TABLE plan_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES plans(id),
  entitlement_code VARCHAR(80) NOT NULL,
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (plan_id, entitlement_code)
);
```

entitlement 예시:

```json
{"max_saved_artworks": 10}
{"max_export_resolution": 1024}
{"watermark_required": true}
{"premium_model_access": false}
{"monthly_projection_jobs": 5}
```

### subscriptions
유료 plan과 billing provider 상태를 연결한다.

```sql
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  plan_id UUID NOT NULL REFERENCES plans(id),
  provider VARCHAR(40),
  provider_subscription_id VARCHAR(160),
  status VARCHAR(32) NOT NULL,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT subscriptions_status_check CHECK (
    status IN ('trialing', 'active', 'past_due', 'cancelled', 'expired')
  )
);
```

### user_entitlements
지원 케이스나 이벤트 쿠폰처럼 user별 추가 권한을 부여한다.

```sql
CREATE TABLE user_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  entitlement_code VARCHAR(80) NOT NULL,
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  granted_by UUID REFERENCES users(id),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
```

## 3. Storage

### storage_objects
S3 object metadata를 중앙에서 관리한다.

```sql
CREATE TABLE storage_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket VARCHAR(120) NOT NULL,
  object_key TEXT NOT NULL,
  version_id VARCHAR(160),
  content_type VARCHAR(120),
  size_bytes BIGINT,
  sha256 VARCHAR(64),
  width INTEGER,
  height INTEGER,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (bucket, object_key, version_id)
);
```

URL 생성은 backend service에서 한다.

```text
public asset -> CloudFront signed or unsigned URL
private artwork -> pre-signed URL or authenticated proxy
```

## 4. Model Catalog

### models
사용자에게 노출되는 3D model 단위다.

```sql
CREATE TABLE models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  category VARCHAR(80),
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  default_axis VARCHAR(16) NOT NULL DEFAULT 'front',
  is_public BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT models_status_check CHECK (
    status IN ('draft', 'validating', 'processing', 'ready', 'failed', 'inactive', 'archived')
  ),
  CONSTRAINT models_default_axis_check CHECK (
    default_axis IN ('front', 'side', 'top')
  )
);
```

### model_versions
동일 모델의 source package와 처리 결과를 version 단위로 관리한다.

```sql
CREATE TABLE model_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID NOT NULL REFERENCES models(id),
  version_no INTEGER NOT NULL,
  source_format VARCHAR(16) NOT NULL,
  source_object_id UUID REFERENCES storage_objects(id),
  material_manifest_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  validation_status VARCHAR(32) NOT NULL DEFAULT 'pending',
  validation_report_object_id UUID REFERENCES storage_objects(id),
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  processed_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (model_id, version_no),
  CONSTRAINT model_versions_source_format_check CHECK (
    source_format IN ('glb', 'gltf', 'obj', 'zip')
  ),
  CONSTRAINT model_versions_status_check CHECK (
    status IN ('draft', 'validating', 'processing', 'ready', 'failed', 'inactive', 'archived')
  )
);
```

### model_axes
axis별 projection readiness를 관리한다.

```sql
CREATE TABLE model_axes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id UUID NOT NULL REFERENCES model_versions(id),
  axis VARCHAR(16) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  image_size INTEGER,
  texture_size INTEGER,
  coverage_ratio NUMERIC(6,5),
  uv_mirror_pairs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  processed_at TIMESTAMPTZ,
  error_code VARCHAR(80),
  error_message TEXT,
  UNIQUE (model_version_id, axis),
  CONSTRAINT model_axes_axis_check CHECK (
    axis IN ('front', 'side', 'top')
  ),
  CONSTRAINT model_axes_status_check CHECK (
    status IN ('draft', 'validating', 'processing', 'ready', 'failed', 'inactive', 'archived')
  )
);
```

### model_assets
model version 또는 axis에 연결된 asset이다.

```sql
CREATE TABLE model_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID NOT NULL REFERENCES models(id),
  model_version_id UUID REFERENCES model_versions(id),
  model_axis_id UUID REFERENCES model_axes(id),
  storage_object_id UUID NOT NULL REFERENCES storage_objects(id),
  kind VARCHAR(48) NOT NULL,
  axis VARCHAR(16),
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT model_assets_kind_check CHECK (
    kind IN (
      'source_model',
      'source_texture',
      'source_material',
      'projection',
      'projection_diffuse',
      'projection_mapping_image',
      'projection_mapping_json',
      'diffuse_origin',
      'thumbnail',
      'preview_image',
      'validation_report'
    )
  ),
  CONSTRAINT model_assets_axis_check CHECK (
    axis IS NULL OR axis IN ('front', 'side', 'top')
  )
);
```

## 5. Processing Jobs

### processing_jobs
projection, thumbnail, export 같은 background 작업의 source of truth다.

```sql
CREATE TABLE processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type VARCHAR(48) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'queued',
  model_id UUID REFERENCES models(id),
  model_version_id UUID REFERENCES model_versions(id),
  model_axis_id UUID REFERENCES model_axes(id),
  artwork_id UUID,
  requested_by UUID REFERENCES users(id),
  idempotency_key VARCHAR(160),
  input_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_code VARCHAR(80),
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (idempotency_key),
  CONSTRAINT processing_jobs_status_check CHECK (
    status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled', 'superseded')
  )
);
```

### job_events
작업 진행 로그를 UI와 운영 대시보드에 제공한다.

```sql
CREATE TABLE job_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES processing_jobs(id),
  event_type VARCHAR(80) NOT NULL,
  message TEXT,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 6. Artwork

### artworks
사용자가 만든 그림 프로젝트의 대표 row다.

```sql
CREATE TABLE artworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES users(id),
  guest_session_id UUID REFERENCES guest_sessions(id),
  child_profile_id UUID REFERENCES child_profiles(id),
  model_id UUID NOT NULL REFERENCES models(id),
  model_version_id UUID REFERENCES model_versions(id),
  axis VARCHAR(16) NOT NULL,
  title VARCHAR(160),
  description TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'draft',
  visibility VARCHAR(32) NOT NULL DEFAULT 'private',
  moderation_status VARCHAR(32) NOT NULL DEFAULT 'not_required',
  current_version_no INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  CONSTRAINT artworks_axis_check CHECK (
    axis IN ('front', 'side', 'top')
  ),
  CONSTRAINT artworks_status_check CHECK (
    status IN ('draft', 'saved', 'published', 'archived', 'deleted')
  ),
  CONSTRAINT artworks_visibility_check CHECK (
    visibility IN ('private', 'unlisted', 'public', 'classroom')
  ),
  CONSTRAINT artworks_moderation_status_check CHECK (
    moderation_status IN ('not_required', 'pending_review', 'approved', 'rejected', 'reported', 'hidden')
  ),
  CONSTRAINT artworks_owner_check CHECK (
    owner_user_id IS NOT NULL OR guest_session_id IS NOT NULL
  )
);
```

### artwork_versions
save할 때마다 버전을 남길 수 있게 한다. 저장 공간을 줄이려면 draft는 덮어쓰고 explicit save만 versioning할 수 있다.

```sql
CREATE TABLE artwork_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artwork_id UUID NOT NULL REFERENCES artworks(id),
  version_no INTEGER NOT NULL,
  brush_state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  canvas_state_object_id UUID REFERENCES storage_objects(id),
  painted_texture_object_id UUID REFERENCES storage_objects(id),
  thumbnail_object_id UUID REFERENCES storage_objects(id),
  preview_object_id UUID REFERENCES storage_objects(id),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (artwork_id, version_no)
);
```

### artwork_assets
artwork에 연결된 여러 asset을 확장 가능하게 관리한다.

```sql
CREATE TABLE artwork_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artwork_id UUID NOT NULL REFERENCES artworks(id),
  artwork_version_id UUID REFERENCES artwork_versions(id),
  storage_object_id UUID NOT NULL REFERENCES storage_objects(id),
  kind VARCHAR(48) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT artwork_assets_kind_check CHECK (
    kind IN ('painted_texture', 'canvas_state', 'thumbnail', 'preview_image', 'export_file')
  )
);
```

### share_links
unlisted 공유 링크다.

```sql
CREATE TABLE share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artwork_id UUID NOT NULL REFERENCES artworks(id),
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  created_by UUID REFERENCES users(id),
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### moderation_reports
public gallery나 공유 작품 신고 처리다.

```sql
CREATE TABLE moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artwork_id UUID NOT NULL REFERENCES artworks(id),
  reporter_user_id UUID REFERENCES users(id),
  reason_code VARCHAR(80) NOT NULL,
  detail TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'open',
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT moderation_reports_status_check CHECK (
    status IN ('open', 'reviewing', 'resolved', 'dismissed')
  )
);
```

## 7. Audit, Billing, Analytics

### audit_logs
권한 변경, 관리자 작업, billing 관련 작업을 남긴다.

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id),
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(80),
  target_id UUID,
  request_id VARCHAR(120),
  ip_hash VARCHAR(128),
  user_agent_hash VARCHAR(128),
  before_json JSONB,
  after_json JSONB,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### billing_events
결제 provider webhook을 idempotent하게 처리하기 위한 테이블이다.

```sql
CREATE TABLE billing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(40) NOT NULL,
  provider_event_id VARCHAR(160) NOT NULL,
  event_type VARCHAR(120) NOT NULL,
  payload_json JSONB NOT NULL,
  processed_at TIMESTAMPTZ,
  processing_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);
```

### app_events
제품 분석용 이벤트다. 개인정보와 artwork 원본 내용을 저장하지 않는다.

```sql
CREATE TABLE app_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  guest_session_id UUID REFERENCES guest_sessions(id),
  event_name VARCHAR(120) NOT NULL,
  service_code VARCHAR(60),
  model_id UUID REFERENCES models(id),
  artwork_id UUID REFERENCES artworks(id),
  properties_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 8. 권장 Index

```sql
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_user_identities_user_id ON user_identities(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);

CREATE INDEX idx_guest_sessions_expires_at ON guest_sessions(expires_at);
CREATE INDEX idx_guest_sessions_promoted_user_id ON guest_sessions(promoted_user_id);

CREATE INDEX idx_models_public_status_sort ON models(is_public, status, sort_order);
CREATE INDEX idx_model_versions_model_id ON model_versions(model_id);
CREATE INDEX idx_model_axes_version_axis ON model_axes(model_version_id, axis);
CREATE INDEX idx_model_assets_model_kind ON model_assets(model_id, kind);

CREATE INDEX idx_storage_objects_bucket_key ON storage_objects(bucket, object_key);

CREATE INDEX idx_processing_jobs_status_queued ON processing_jobs(status, queued_at);
CREATE INDEX idx_processing_jobs_model ON processing_jobs(model_id, model_version_id);

CREATE INDEX idx_artworks_owner_updated ON artworks(owner_user_id, updated_at DESC);
CREATE INDEX idx_artworks_guest_updated ON artworks(guest_session_id, updated_at DESC);
CREATE INDEX idx_artworks_public ON artworks(visibility, moderation_status, published_at DESC);
CREATE INDEX idx_artwork_versions_artwork ON artwork_versions(artwork_id, version_no DESC);

CREATE INDEX idx_share_links_artwork ON share_links(artwork_id);
CREATE INDEX idx_audit_logs_actor_created ON audit_logs(actor_user_id, created_at DESC);
CREATE INDEX idx_audit_logs_target ON audit_logs(target_type, target_id);
CREATE INDEX idx_app_events_name_created ON app_events(event_name, created_at DESC);
```

## 9. 현재 API와의 매핑

### GET /api/models
기존 파일 system scan 대신 다음을 조회한다.

```text
models
  where is_public = true
  and status in ('ready', 'processing', 'failed', 'inactive')
  join latest model_versions
  join primary thumbnail model_assets
```

응답 필드 매핑:

```text
slug -> models.slug
name -> models.name
description -> models.description
thumbnailUrl -> model_assets kind thumbnail
defaultAxis -> models.default_axis
status -> models.status
isReady -> models.status = ready and selected axis ready
isPublic -> models.is_public
```

### GET /api/models/{slug}?axis=front
조회 흐름:

```text
models.slug
  -> active/latest ready model_version
  -> model_axes axis
  -> model_assets for projection, projection_diffuse, mapping, diffuse_origin, source_model
```

응답 필드 매핑:

```text
projectionUrl -> model_assets.kind = projection
referenceUrl -> model_assets.kind = projection_diffuse
modelUrl -> model_assets.kind = source_model
textureUrl -> model_assets.kind = diffuse_origin
mappingUrl -> model_assets.kind = projection_mapping_image
mapJsonUrl -> model_assets.kind = projection_mapping_json
imageSize -> model_axes.image_size
textureSize -> model_axes.texture_size
uvMirrorPairs -> model_axes.uv_mirror_pairs_json
```

### POST /api/models/process
기존 즉시 처리 대신:

```text
models/model_versions 생성 또는 선택
model_axes status = queued
processing_jobs row 생성
SQS message 발행
job id 반환
```

### POST /api/models/{slug}/save_paint
저장 흐름:

```text
권한 확인
quota 확인
artworks row 생성 또는 기존 draft 조회
painted texture와 canvas state를 S3에 저장
storage_objects row 생성
artwork_versions row 생성
artworks current_version_no 갱신
```

### POST /api/models/{slug}/reset_paint
reset은 물리 파일 삭제보다 새 artwork version 또는 artwork status 전환으로 처리한다.

권장:
- draft reset: 최신 draft asset reference 제거
- saved artwork reset: 새 version 생성
- 삭제 요청: `deleted_at`과 status를 `deleted`로 변경

## 10. Migration 순서

### 1단계: 읽기 model catalog
1. `models`, `model_versions`, `model_axes`, `model_assets`, `storage_objects`를 만든다.
2. 현재 `algorithm/target_models`를 scan해서 DB에 import하는 관리 script를 만든다.
3. API는 DB 우선 조회, 누락 시 기존 파일 scan fallback을 둔다.

### 2단계: processing_jobs
1. `processing_jobs`, `job_events`를 만든다.
2. `POST /api/models/process`가 job을 만들게 한다.
3. worker가 job status와 model asset을 갱신하게 한다.

### 3단계: users and artworks
1. `users`, `guest_sessions`, `artworks`, `artwork_versions`, `artwork_assets`를 만든다.
2. guest save를 DB와 S3에 저장한다.
3. signup 시 guest artwork를 user로 promotion한다.

### 4단계: roles and entitlements
1. `roles`, `permissions`, `user_roles`, `role_permissions`를 적용한다.
2. admin endpoint를 server-side permission check로 보호한다.
3. `plans`, `plan_entitlements`, `subscriptions`, `user_entitlements`를 적용한다.
4. quota check를 save/export/process에 넣는다.

### 5단계: sharing and moderation
1. `share_links`를 적용한다.
2. public gallery를 moderation 상태 기반으로 열어준다.
3. `moderation_reports`, `audit_logs`를 운영 도구와 연결한다.

## 11. 초기 seed data 예시

```sql
INSERT INTO plans (code, name, billing_period, price_currency, price_amount_cents)
VALUES
  ('guest', 'Guest', NULL, NULL, NULL),
  ('member_free', 'Free Member', NULL, NULL, NULL),
  ('premium_monthly', 'Premium Monthly', 'month', 'USD', 490),
  ('creator_monthly', 'Creator Monthly', 'month', 'USD', 990);
```

```sql
INSERT INTO plan_entitlements (plan_id, entitlement_code, value_json)
SELECT id, 'max_saved_artworks', '{"value": 0}'::jsonb FROM plans WHERE code = 'guest';

INSERT INTO plan_entitlements (plan_id, entitlement_code, value_json)
SELECT id, 'max_saved_artworks', '{"value": 20}'::jsonb FROM plans WHERE code = 'member_free';

INSERT INTO plan_entitlements (plan_id, entitlement_code, value_json)
SELECT id, 'max_saved_artworks', '{"value": 500}'::jsonb FROM plans WHERE code = 'premium_monthly';
```

## 12. 구현 시 주의점

- `users.email`에 `CITEXT`를 쓰려면 migration에서 `CREATE EXTENSION IF NOT EXISTS citext;`가 필요하다.
- `gen_random_uuid()`를 쓰려면 PostgreSQL 버전에 따라 `pgcrypto` extension을 켠다.
- S3 object 삭제와 DB row 삭제는 한 transaction으로 묶이지 않는다. 삭제 요청은 먼저 DB 상태를 바꾸고 background cleanup job으로 S3 삭제를 처리한다.
- public URL을 DB에 저장하지 않는다. CloudFront domain 변경, signed URL 전환, private asset 전환이 어려워진다.
- admin 권한은 frontend 표시 여부가 아니라 backend permission check로 막는다.
- guest session은 만료 정책과 storage cleanup 정책을 반드시 둔다.
- child profile과 public sharing은 기본값을 보수적으로 둔다.
- artwork 원본 이미지와 행동 로그를 product analytics에 그대로 넣지 않는다.

