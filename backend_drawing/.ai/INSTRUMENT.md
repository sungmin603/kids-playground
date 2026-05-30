# INSTRUMENT

## Goal
- Make model ingestion, projection processing, painting save, and asset delivery observable enough to operate the service reliably in production.

## Highest-Priority Observability Targets
- Detect why a model package failed before it becomes visible to users
- Detect when `GET /api/models/{name}` returns 404 because processing is incomplete vs truly missing
- Detect why `save_paint` failed and whether the painted texture was partially written
- Detect repeated seam-artifact complaints caused by mapping or texture expansion issues
- Detect registration, login, session refresh, and logout failures
- Detect unauthorized access attempts to member-only, premium, creator, or admin features
- Detect whether guest users convert to registered users after creating artwork
- Detect role-based feature usage and permission denials without leaking private artwork content

## Logging Requirements

### Request Logs
- request id
- route
- method
- status code
- latency
- model name or model id when relevant
- axis when relevant
- user id or admin id when auth is introduced
- anonymous session id for guest flows
- role and permission set snapshot when authorization is evaluated
- plan or entitlement tier when feature access depends on membership level

### Authentication And Authorization Logs
- registration started/completed/failed
- login success/failure reason class
- logout success
- password reset requested/completed
- session refresh success/failure
- email verification requested/completed
- OAuth provider and result when social login is introduced
- permission check result for protected endpoints
- role assignment changes with actor id, target user id, old role, and new role
- suspicious auth behavior such as repeated failed login, token reuse, or impossible session patterns

### Processing Logs
- source path
- source format (`glb` or `gltf`)
- diffuse extraction success/failure
- mesh vertex count
- face count
- UV availability
- target axis
- coverage ratio
- generated file list
- started_at / finished_at
- failure reason with stack trace

### Save Logs
- model id or name
- axis
- artwork id when introduced
- owner user id or guest session id
- visibility state (`private`, `unlisted`, `public`, `classroom`, `archived`)
- incoming image size
- output texture path
- seam expansion applied or skipped
- final save success/failure

### Artwork And Sharing Logs
- artwork created/updated/deleted/restored
- draft autosave created/promoted/discarded
- gallery publish/unpublish
- share link created/revoked/opened
- remix/fork created from an existing artwork
- moderation status transition when user-generated public content is introduced
- storage object ids for source texture, painted texture, preview image, and thumbnail

### Commerce And Entitlement Logs
- plan assigned/changed/cancelled
- quota check result for guest/member/premium limits
- payment provider webhook received/verified/rejected
- entitlement cache refresh result
- premium asset access granted/denied

### Reset Logs
- target model
- axis
- deleted file list
- reset result status

## Metrics To Add

### API Metrics
- request count by route and status code
- p50/p95 latency by route
- 4xx and 5xx rates
- permission denial count by route, role, and feature
- guest/member/premium traffic mix

### Processing Metrics
- jobs queued
- jobs running
- jobs succeeded
- jobs failed
- average processing time by model
- processing retry count

### Asset Quality Metrics
- projection coverage ratio
- missing-asset rate
- save success rate
- seam-fix invocation count

### Identity And Membership Metrics
- registrations completed
- login success/failure rate
- guest-to-member conversion rate
- active users by role and plan
- session refresh failure rate
- account deletion and data export request count

### Product Value Metrics
- artworks created per user
- draft-to-save conversion rate
- save-to-share conversion rate
- model/category popularity
- repeat usage by cohort
- premium feature trial-to-upgrade conversion
- classroom/group project participation if education features are added

## Alert Candidates
- consecutive model processing failures over threshold
- `ready` model requested but required asset missing
- `save_paint` failure rate above threshold
- worker backlog age above threshold once async processing is added
- storage write failures above threshold
- login failure spike or credential attack pattern
- permission denial spike on admin or creator routes
- payment webhook verification failures
- public gallery moderation backlog above threshold
- quota calculation failures causing paid users to lose access
- unusually high guest save failures or guest-to-member conversion drop

## Tracing Recommendations
- Add a request id at API entry
- Carry job id through projection processing
- Include model id and axis in every major log line
- Once the stack grows, add distributed tracing between API, queue, worker, and storage layers

## Production Dashboards

### Dashboard 1: API Health
- request volume
- error rate
- latency
- top failing endpoints

### Dashboard 2: Model Processing
- validation failures
- processing success/failure
- average process duration
- models stuck in non-ready state

### Dashboard 3: Artwork Save
- save volume
- save failure rate
- average save latency
- repeated failures by model and axis

### Dashboard 4: Identity And Access
- registration funnel
- login success/failure
- active sessions by role
- permission denials by feature
- suspicious auth activity

### Dashboard 5: Product Growth
- guest usage vs member usage
- saved artwork volume
- gallery publish/share volume
- model/category popularity
- premium feature usage and conversion

### Dashboard 6: Admin Operations
- model onboarding queue
- processing job backlog
- failed validation reports
- moderation queue size
- admin action audit volume

## Validation and Onboarding Checks
- source file exists in registered storage
- extension is supported
- GLTF sidecar files exist
- mesh loads successfully
- UV data exists
- diffuse/baseColor texture can be resolved
- every required output artifact exists after processing

## Error Classification
- `MODEL_NOT_FOUND`
- `MODEL_NOT_READY`
- `MODEL_PACKAGE_INVALID`
- `MODEL_PROCESSING_FAILED`
- `ASSET_MISSING`
- `SAVE_INPUT_INVALID`
- `SAVE_WRITE_FAILED`
- `RESET_FAILED`
- `AUTH_REQUIRED`
- `AUTH_INVALID_CREDENTIALS`
- `AUTH_SESSION_EXPIRED`
- `AUTH_EMAIL_NOT_VERIFIED`
- `PERMISSION_DENIED`
- `ROLE_NOT_ALLOWED`
- `PLAN_LIMIT_EXCEEDED`
- `QUOTA_EXCEEDED`
- `ARTWORK_NOT_FOUND`
- `ARTWORK_ACCESS_DENIED`
- `SHARE_LINK_INVALID`
- `PAYMENT_WEBHOOK_INVALID`
- `MODERATION_REQUIRED`

## Commercial Access Model To Observe

### Guest
- Can browse public models and try the paint flow
- Can create a temporary artwork during the current browser session
- May have limited save count, limited resolution, watermark, or no long-term cloud storage
- Strong conversion path after first successful preview/save

### Registered Member
- Can save artworks to an account
- Can resume drafts across devices
- Can keep a personal gallery
- Can create share links when allowed by policy
- Can receive notifications about new models or services

### Child Profile / Parent Account
- Parent owns billing, consent, privacy, and deletion controls
- Child profile has simplified UI and restricted public sharing
- Activity summaries should avoid collecting sensitive content

### Creator / Teacher / Partner
- Can create collections, assignments, or templates
- Can manage group galleries
- Can see aggregated usage for their group without exposing private artwork content

### Admin / Operator
- Can upload and validate models
- Can configure default axis, visibility, categories, and featured content
- Can reprocess assets and inspect failed jobs
- Can moderate public content and manage users within policy

### Super Admin
- Can manage roles, billing incidents, feature flags, and operational settings
- All actions require durable audit logs

## Short-Term Instrumentation Tasks
- Standardize log shape across routers and services
- Add request ids
- Add structured logs for `process`, `get_model`, `save_paint`, `reset_paint`
- Log the exact missing asset when returning 404
- Record seam expansion parameters used during save
- Add anonymous guest session id propagation
- Add auth and permission log schema before implementing role gates
- Add artwork ownership fields to save/reset logs
- Add feature flag and entitlement context to request logs

## Implemented Backend Instrumentation
- Added request context middleware.
- Every request now receives or accepts an `x-request-id`.
- Responses include `x-request-id` so frontend/backend failures can be correlated.
- Frontend-provided `x-guest-session-id` is captured into backend request context.
- Added JSON structured logs through the `deeping` logger.
- Request completion logs include:
  - request id
  - guest session id
  - method
  - path
  - status code
  - latency in milliseconds
- Added stable error envelope for HTTP, validation, and unhandled errors:
  - `status`
  - `code`
  - `message`
  - `details`
  - `request_id`
  - `path`
- Added `/health` and `/api/health` endpoints for ALB/ECS readiness checks.
- Added structured logs for:
  - model list load
  - model detail load
  - missing model project
  - missing model metadata
  - projection request/start/success/failure
  - invalid projection source path
  - invalid projection extension
  - missing projection source file
  - paint save start/completion/failure
  - invalid paint payload
  - paint reset completion
- Paint save logs record payload sizes and whether seam expansion was applied.
- Backend operational contract tests now verify request-id headers and error envelope shape.
- Local registry records processing job and artwork metadata for operational inspection.
- Processing job events are persisted with queued/running/succeeded/failed transitions.
- Artwork saves are persisted with model, axis, guest session id, visibility, and timestamps.
- Admin job endpoints expose job state for future dashboard and polling UI.
- Auth context logs resolved Cognito/member identity and roles without logging tokens.
- Member-owned artwork saves include `owner_user_id`; guest saves include `guest_session_id`.
- SQS handoff logs `sqs_job_sent` or `sqs_send_skipped`.
- Worker lifecycle and job failures are logged through `projection_worker_started`, `projection_worker_stopped`, and `projection_worker_error`.

## Mid-Term Instrumentation Tasks
- Add persistent job history
- Add metrics export endpoint or metrics sink
- Add alerts for failed processing and missing-ready-assets
- Add audit logs for admin model operations
- Add audit logs for role changes, user suspension, content moderation, and billing-sensitive operations
- Add dashboards for guest-to-member conversion and saved artwork retention
- Add moderation queue and public gallery health metrics
- Add privacy/compliance event tracking for export/delete/consent flows
