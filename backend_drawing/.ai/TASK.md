# TASK

## Objective
- Turn the current local prototype into a commercial-grade backend through staged, low-risk upgrades.

## Current Progress Snapshot
- Last updated: 2026-05-06
- Status: v0.1.0 first deployable release candidate is prepared with FastAPI versioning, Dockerfile, environment examples, Blender projection stabilization, and release verification checklist.
- Verification completed:
  - Service-level `save_paint` check passed using backend `venv`
  - `backend` `py_compile` passed for touched release/projection/API files
  - backend unittest discovery passed: 5 tests
  - frontend `yarn typecheck` passed
  - frontend `yarn lint` passed
  - frontend `yarn test` passed: 3 files, 6 tests
  - frontend `yarn build` passed and regenerated `frontend/dist`
  - `/health` smoke check returned `status=ok`, `service=deeping-backend`, `version=0.1.0`
  - `/api/models` smoke check returned HTTP 200
- Known note:
  - If uvicorn is running without reload, restart the backend server for this code change to take effect.
  - v0.1.0 still uses local static asset storage; S3 asset storage is the next production milestone.

## Implemented In v0.1.0 Release Candidate Pass
- Set backend app version from `APP_VERSION`, defaulting to `0.1.0`.
- Added `/health` version output for release smoke checks.
- Updated the FastAPI app title to `Deeping Projection API`.
- Added backend `.env.example`.
- Added backend `Dockerfile` and `.dockerignore` for ECS/Fargate image preparation.
- Added root `VERSION` and `RELEASE_NOTES.md`.
- Added `infra/.ai/RELEASE_CHECKLIST_V0_1.md`.
- Release default:
  - `PROJECTION_RENDERER=trimesh`
  - Blender remains available as an admin-selected renderer when the runtime has Blender installed.

## Priority: Blender Projection Validation And Adoption
- Goal:
  - Improve 2D projection quality so actual GLB/GLTF colors, image textures, material tint, and surface feel are visible in generated reference assets.
  - Keep the current `trimesh` projection/mapping path as the safe compatibility baseline while Blender output is validated.
- Connection status already verified:
  - Blender process is running.
  - Blender MCP/socket is reachable on `localhost:9876`.
  - `get_scene_info` returned the default scene successfully.
  - Blender reports `4.5.3 LTS`, GLTF import support, render support, and `BLENDER_EEVEE_NEXT`.
  - Earlier plan-only pass did not generate render files; actual render generation belongs to this implementation pass.
- Current sample package issue:
  - `Lamborghini_Aventador.gltf` references `Lamborginhi Aventador_diffuse.jpg` and `Lamborginhi Aventador_spec.png`.
  - The current local files are `.jpeg`, so exact glTF sidecar validation must flag the mismatch before rendering.
- Implementation policy:
  - MCP/socket is for local validation and debugging.
  - Backend/worker production flow uses Blender background execution, not a live MCP socket dependency.
  - `PROJECTION_RENDERER=trimesh` remains the safe default.
  - `renderer=blender` first runs the existing `trimesh` path to preserve mapping files, then writes Blender comparison assets.
  - If Blender fails, fallback to existing `trimesh` output unless `BLENDER_PROJECTION_REQUIRED=true`.
- New planned/implemented outputs:
  - Blender renderer writes the same public `projection_diffuse_{axis}.png` contract used by the frontend.
  - `blender_projection_report.json`
- Validation checklist:
  - [x] Verify Blender MCP/socket read-only connection.
  - [x] Add GLTF image sidecar validation for exact URI/file-name matching.
  - [x] Add Blender background render script for orthographic axis projection.
  - [x] Add backend renderer selection (`trimesh` or `blender`) without changing the default.
  - [x] Add admin/background job renderer propagation.
  - [x] Run real Blender projection on `Lamborghini_Aventador.gltf` after correcting exact texture sidecar filenames locally.
  - [x] Compare Blender output against existing `projection_diffuse_{axis}.png` for color and alpha coverage in `blender_projection_report.json`.
  - [x] Unify Blender and `trimesh` reference output under `projection_diffuse_{axis}.png`.
  - [x] Remove Blender render shadows by using flat emission materials for projection reference renders.
  - [x] Recheck axis camera orientation with front/side/top smoke renders.
  - [x] Normalize Blender-imported GLB/GLTF coordinates back to the `trimesh`/glTF axis convention before rendering.
  - [x] Replace ambiguous Blender camera `track_quat` roll with explicit per-axis camera local axes.
  - [x] Mirror side/top Blender outputs after render so screen-space orientation matches `trimesh` projection images.
  - [x] Increase Blender camera clipping range for large GLTF models so side/top renders do not become transparent.
  - [x] Add generated planar UV fallback for GLB files without meaningful UVs, including `Police Car.glb`.
  - [x] Decide whether to promote Blender output into the default frontend reference image after regression samples pass.
    - v0.1.0 decision: keep `trimesh` as the production default, keep Blender as admin opt-in until broader regression samples pass in the deployment runtime.

## Implemented In Static URL Contract Pass
- Fixed `ModelCatalogService.save_paint` response URL.
- Before:
  - `painted_url=/static/models/{name}/painted_{axis}.png?t=...`
- After:
  - `painted_url=/static/target_models/{name}/painted_{axis}.png?t=...`
- Reason:
  - FastAPI mounts `algorithm/` at `/static`
  - model assets live under `algorithm/target_models/`
  - project detail URLs already used `/static/target_models/...`
- Verified with a service-level save call that the returned URL is now `/static/target_models/demo/painted_front.png?t=...`.

## Implemented In Frontend Asset Cache Support Pass
- Added optional `processed_at` to `ModelProject` API responses.
- Populated `processed_at` from projection metadata in `ModelCatalogService`.
- Purpose:
  - frontend can append a stable version key to generated static assets
  - refreshed projection/reference images can appear without relying only on browser cache expiry

## Implemented In Backend Production Observability Pass
- Added request context middleware.
- Added `x-request-id` propagation for all API responses.
- Added `x-guest-session-id` capture so frontend anonymous sessions can be correlated with backend logs.
- Added JSON structured logging for request completion, model catalog, projection, paint save, and reset flows.
- Added stable error envelopes for:
  - `HTTPException`
  - request validation errors
  - unhandled exceptions
- Added error classification for common current failures:
  - `MODEL_NOT_FOUND`
  - `MODEL_NOT_READY`
  - `MODEL_PACKAGE_INVALID`
  - `SAVE_INPUT_INVALID`
  - `BAD_REQUEST`
  - `NOT_FOUND`
  - `INTERNAL_SERVER_ERROR`
- Added `/health` and `/api/health` endpoints for AWS ALB/ECS health checks.
- Replaced deprecated FastAPI shutdown event with lifespan handling.
- Added backend operational contract tests for health response and error envelope behavior.
- Re-ran verification:
  - touched backend files passed `py_compile` using backend `venv`
  - backend unittest discovery passed: 2 tests
  - frontend `yarn typecheck` passed
  - frontend `yarn lint` passed
  - frontend `yarn test` passed: 2 files, 4 tests
  - frontend `yarn build` passed

## Implemented In P4 Local Persistence And Job Foundation Pass
- Added a local JSON registry as an interim persistence layer before RDS:
  - model records
  - artwork records
  - processing job records
- Added `LocalStorage` abstraction so services no longer write only through direct `Path` calls.
- Added registry-backed artwork persistence on `save_paint`.
- `save_paint` now returns `artwork_id` and records saved artwork metadata.
- Added artwork API:
  - `GET /api/artworks`
  - `GET /api/artworks/{artwork_id}`
- Added admin onboarding/job API foundation:
  - `POST /api/admin/models/register`
  - `POST /api/admin/models/process_jobs`
  - `GET /api/admin/jobs`
  - `GET /api/admin/jobs/{job_id}`
- Added model processing job lookup:
  - `GET /api/models/jobs/{job_id}`
- Existing synchronous `POST /api/models/process` now also records a processing job id for compatibility.
- Added validation report foundation for source model registration:
  - supported extension check
  - `/static/target_models/` path check
  - deep mesh validation is explicitly deferred to processing
- Added job status transitions:
  - `queued`
  - `running`
  - `succeeded`
  - `failed`
- Added backend tests for registry persistence.
- Re-ran verification:
  - backend touched files passed `py_compile`
  - backend unittest discovery passed: 3 tests
  - frontend `yarn typecheck` passed
  - frontend `yarn lint` passed
  - frontend `yarn test` passed: 3 files, 5 tests
  - frontend `yarn build` passed

## Implemented In RDS SQS Cognito Ownership Pass
- Added production dependency declarations:
  - `psycopg[binary]`
  - `boto3`
  - `PyJWT[crypto]`
- Added PostgreSQL/RDS migration foundation:
  - `db/migrations/0001_initial.sql`
  - `db/migrate.py`
  - `schema_migrations` tracking
- Initial RDS schema includes:
  - `users`
  - `user_identities`
  - `models`
  - `processing_jobs`
  - `job_events`
  - `artworks`
  - `audit_logs`
- Added Cognito-compatible auth context:
  - Bearer token parsing
  - Cognito issuer/JWKS validation when configured
  - local development fallback for unsigned claim decoding
  - role extraction from `cognito:groups`
  - admin dependency for protected admin routes
- Added member gallery ownership:
  - signed-in saves are stored with `owner_user_id`
  - guest saves remain scoped by `guest_session_id`
  - artwork detail access checks owner or guest session
- Added SQS projection queue integration:
  - `ProjectionQueue`
  - `SQS_PROJECTION_QUEUE_URL`
  - admin processing jobs send to SQS when configured
  - local fallback still runs jobs through FastAPI `BackgroundTasks`
- Added SQS worker entry point:
  - `python -m workers.projection_worker`
- Added deployment config fields:
  - `DATABASE_URL`
  - `AWS_REGION`
  - `SQS_PROJECTION_QUEUE_URL`
  - `COGNITO_USER_POOL_ID`
  - `COGNITO_APP_CLIENT_ID`
  - `COGNITO_ISSUER`
  - `AUTH_REQUIRED`
- Re-ran verification:
  - backend touched files passed `py_compile`
  - backend unittest discovery passed: 3 tests
  - frontend `yarn typecheck` passed
  - frontend `yarn lint` passed
  - frontend `yarn test` passed: 3 files, 5 tests
  - frontend `yarn build` passed

## Priority Overview
1. Stabilize the current core flow
2. Introduce persistent metadata and storage abstraction
3. Add admin ingestion and background processing
4. Add authentication, authorization, and operational observability
5. Prepare AWS deployment and production operations
6. Add commercial membership, role-based service differences, and paid/premium entitlements
7. Expand from a single painting tool into a repeatable Deeping service platform

## Commercial Product Direction

### Access Tiers
- Guest:
  - Browse public models
  - Try painting without account creation
  - Preview in 3D during the session
  - Limited cloud persistence or save count
  - Clear conversion prompt after first successful preview/save
- Registered member:
  - Save artworks permanently
  - Resume drafts across devices
  - Keep private gallery
  - Create share links if enabled
  - Receive model/service update notifications
- Parent-managed child profile:
  - Child-friendly painting UI
  - Parent controls public sharing and account deletion
  - Privacy-first defaults for saved artwork
- Premium member:
  - More saved artworks or higher storage quota
  - Higher-resolution exports
  - Premium model packs and seasonal templates
  - No watermark if watermarking is introduced for guests
- Creator / teacher / partner:
  - Create collections or assignments
  - Manage group galleries
  - Review submitted artworks
  - Access aggregated usage reports
- Admin / operator:
  - Upload and validate models
  - Configure default axis, thumbnails, categories, featured state, and visibility
  - Reprocess projection assets
  - Moderate public artwork and manage reported content
- Super admin:
  - Manage roles, feature flags, billing incidents, and operational settings
  - Requires strongest audit logging and restricted access

### Service Expansion Ideas
- 3D Painting:
  - Current core service
  - Improve with saved drafts, galleries, sharing, model packs, and higher-quality exports
- Printable Coloring Sheet:
  - Generate printable 2D outlines from 3D models
  - Member/premium users can export PDF packs
- AR Preview:
  - Let users view the painted model in a room through mobile AR
  - Premium or event-driven feature after stable mobile support
- Classroom / Workshop Mode:
  - Teacher creates a session with selected models and collects submissions
  - Suitable for schools, museums, and events
- Template Challenges:
  - Weekly/monthly themed challenges with curated models and safe public gallery
  - Requires moderation and reporting before public launch
- Custom Model Request / Upload:
  - Admin or partner uploads model packages
  - Later, premium creators can request or submit models through a validation pipeline
- Artwork Gallery And Share Cards:
  - Save snapshots, thumbnails, and short share links
  - Public sharing should be opt-in and moderation-ready
- Physical Goods Pipeline:
  - Export user-painted texture/model package for stickers, paper craft, 3D print preview, or partner fulfillment
  - Requires strong ownership, consent, and order-state tracking

## P0: Stabilize The Existing Prototype
- [ ] Add automated tests for `GET /api/models`, `GET /api/models/{name}`, `POST /api/models/process`, `POST /api/models/{name}/save_paint`, `POST /api/models/{name}/reset_paint`
- [x] Add operational tests for health and error envelope behavior
- [x] Add stable error responses instead of raw 404/500-only behavior
- [ ] Refactor file existence checks into shared helpers
- [x] Align `save_paint` response URL with current static asset path under `/static/target_models`
- [ ] Make processing idempotent when the same model and axis are requested repeatedly
- [x] Add structured logging with request id, model name, and axis
- [ ] Review seam-fix logic with regression samples and configurable parameters
- [ ] Add sample model fixtures for local testing without polluting git

## P1: Prepare The Codebase For Product Growth
- [x] Introduce clear service boundaries for catalog, asset, artwork, and processing logic
- [x] Add storage abstraction so services stop depending on direct local path rules
- [ ] Add typed config for local/dev/prod environment separation
- [ ] Separate public routes from future admin routes
- [x] Add a consistent error envelope and shared exception mapping
- [ ] Add schema versions for future API changes

## P2: Add Persistent Domain State
- [x] Introduce a local registry for model metadata, artwork metadata, and job state before RDS
- [x] Add first RDS PostgreSQL migration for production schema
- [x] Define first `Artwork` and `ProcessingJob` API entities
- [ ] Stop relying on generated files as the only source of truth
- [x] Add migration tooling and initial schema bootstrap
- [x] Record first model/job status transitions (`draft`, `queued`, `running`, `ready`, `failed`)
- [x] Persist artwork guest ownership and timestamps

## P3: Add Admin Model Onboarding
- [x] Create admin model registration endpoint foundation
- [x] Add model package validation before processing
- [ ] Add admin visibility controls: activate, deactivate, hide broken model
- [x] Add validation report output foundation for source path and extension checks
- [ ] Add safe reprocessing flow without deleting the last known good assets

## P4: Move Heavy Work To Background Jobs
- [x] Add job submission endpoint for projection processing
- [x] Add queue-backed worker for projection generation
- [x] Add job status endpoint and UI polling contract
- [ ] Add retry rules for transient failures
- [ ] Add cancellation or superseding rules for duplicate jobs
- [ ] Prevent incomplete assets from surfacing as ready

## P5: Add Authentication And Authorization
- [x] Add token-based Cognito-compatible auth context
- [ ] Add guest session model so non-members can safely try the service
- [ ] Add registration, login, logout, refresh, password reset, and email verification endpoints
- [x] Add role-based access control for admin functions
- [ ] Define roles: `guest`, `member`, `child`, `parent`, `premium`, `creator`, `teacher`, `partner`, `admin`, `super_admin`
- [ ] Define permission matrix per route and feature
- [ ] Add parent-child account relationship support
- [ ] Add account status states: `active`, `pending_verification`, `suspended`, `deleted`
- [x] Associate artworks with users
- [ ] Support guest artwork promotion to member account after signup
- [ ] Add audit logs for admin operations
- [ ] Add audit logs for role changes, login risk events, moderation, and billing-sensitive operations
- [ ] Add input size and file upload protections
- [ ] Add rate limits for auth, save, process, upload, and share endpoints
- [ ] Add account deletion and data export foundation for privacy compliance

## P5.5: Membership, Entitlements, And Service Differences
- [ ] Define tier rules for guest/member/premium/creator/admin service limits
- [ ] Add entitlement model for plan, quota, feature flags, and premium model access
- [ ] Add quota checks for saved artwork count, storage, export resolution, and processing jobs
- [ ] Add upgrade/downgrade-safe behavior when a user exceeds a lower plan quota
- [ ] Add payment provider abstraction before integrating a concrete provider
- [ ] Add webhook verification and idempotent billing event handling
- [ ] Add subscription status states: `trialing`, `active`, `past_due`, `cancelled`, `expired`
- [ ] Add premium model pack and seasonal content access controls
- [ ] Add server-side feature gates so frontend-only checks are never trusted
- [ ] Add admin tooling to grant/revoke entitlements for support cases

## P6: Improve End-User Product Value
- [ ] Support saving and reloading artworks by user
- [ ] Add artwork gallery or project list
- [ ] Add publish/share-ready artwork states
- [ ] Add safer defaults for clean session start on every new painting
- [ ] Add model thumbnails, friendly display names, and categories
- [ ] Add draft autosave and explicit resume flow
- [ ] Add artwork title, description, tags, and thumbnail generation
- [ ] Add private/unlisted/public visibility model
- [ ] Add share links with revoke and expiry support
- [ ] Add remix/fork metadata for template or challenge flows
- [ ] Add safe public gallery foundation with moderation status
- [ ] Add model collections and featured model ordering
- [ ] Add recommended models based on age group, category, or service tab
- [ ] Add export pipeline for high-resolution PNG and printable output

## P6.5: Multi-Service Platform Foundation
- [ ] Introduce service catalog entities (`3d_painting`, `printable_sheet`, `ar_preview`, `classroom`)
- [ ] Associate models, assets, permissions, and UI capabilities with a service id
- [ ] Add service availability and rollout states: `draft`, `beta`, `public`, `retired`
- [ ] Add feature flags for launching new service tabs gradually
- [ ] Add service-specific analytics dimensions without duplicating user/artwork models
- [ ] Prepare API versioning so new services do not destabilize the painting flow

## P7: Production Operations And AWS
- [ ] Prepare S3-backed storage for source models and generated assets
- [ ] Prepare RDS PostgreSQL
- [ ] Prepare worker deployment on ECS or equivalent
- [ ] Add CloudFront or static delivery strategy
- [ ] Add environment-specific config and secret handling
- [ ] Add CI/CD pipeline with tests and deployment gates

## P8: Observability And Reliability
- [ ] Add metrics for request health, processing success, and save success
- [ ] Add dashboards for API, processing jobs, and save behavior
- [ ] Add alerts for failure spikes and stuck jobs
- [ ] Add durable job history and error classification
- [ ] Add backup and retention rules for user-created assets
- [ ] Add identity/access dashboard for login, role checks, permission denials, and suspicious activity
- [ ] Add product dashboard for guest conversion, saved artwork retention, share usage, and premium feature usage
- [ ] Add audit trail review tools for admin/support workflows
- [ ] Add moderation dashboard for public gallery/report queue once sharing is public

## P9: Safety, Privacy, And Moderation
- [ ] Add privacy policy data inventory for users, children, artworks, sessions, and billing
- [ ] Add consent and parent approval model for child-facing account features
- [ ] Add user data export and deletion workflows
- [ ] Add public artwork reporting and takedown flow
- [ ] Add moderation states: `private`, `pending_review`, `approved`, `rejected`, `reported`, `hidden`
- [ ] Add admin moderation notes and appeal-ready audit history
- [ ] Avoid storing raw behavioral telemetry beyond what is needed for operations and product improvement
- [ ] Add retention policy for guest sessions and abandoned drafts

## Recommended Execution Order For The Next 3 Milestones

### Milestone 1
- Finish P0 and the most important parts of P1
- Result: stable prototype with tests, cleaner service boundaries, and better logs

### Milestone 2
- Finish P2 and P3
- Result: admin-manageable model catalog backed by database metadata

### Milestone 3
- Finish P4, P5, and core parts of P7/P8
- Result: deployable service with background processing, auth, and production observability

### Milestone 4
- Finish P5.5 and the most important parts of P6
- Result: differentiated guest/member/premium experiences with saved artwork and quota enforcement

### Milestone 5
- Finish P6.5 and P9 foundations
- Result: Deeping can launch additional services and safe public/gallery experiences without rebuilding the backend

## Immediate Next Actions
- [ ] Add test scaffold and fixture strategy
- [ ] Add shared error model and exception handling
- [ ] Add storage abstraction interface
- [ ] Design initial database schema
- [ ] Split current model service into smaller domain services
- [ ] Draft the first permission matrix for guest/member/premium/creator/admin flows
- [ ] Design `User`, `Role`, `Permission`, `Session`, `Artwork`, `Entitlement`, `Subscription`, and `Service` entities
- [ ] Decide whether guest artworks are stored server-side immediately or only after conversion
- [ ] Define the first commercial limits: guest save count, member storage count, premium export resolution
- [ ] Choose the first telemetry sink and audit log persistence strategy
