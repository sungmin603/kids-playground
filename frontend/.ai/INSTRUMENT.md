# INSTRUMENT

## Goal
- Make the frontend observable enough to detect usability issues, runtime failures, performance regressions, and broken backend integrations before they become release problems.

## Instrumentation Principles
- Measure critical user journeys, not just page views
- Capture enough technical context to debug issues without collecting unnecessary user content
- Keep child-oriented privacy concerns in mind and avoid over-collecting behavior or artwork data

## Highest-Priority Frontend Signals
- Can the user load the model list successfully
- Can the user open the studio successfully
- Can the user paint without obvious performance degradation
- Can the user save successfully and see the 3D update
- Can the UI explain processing or failure states clearly when the backend is not ready
- Can a guest understand what is available without an account
- Can a guest convert to a registered member after creating artwork
- Can members resume, manage, and share saved artworks
- Can role-gated experiences show the right access state without dead ends
- Can admin/creator/teacher users complete their workflows without permission confusion

## Error Monitoring

### Capture
- uncaught exceptions
- unhandled promise rejections
- route rendering failures
- failed 3D viewer initialization
- failed texture refresh after save
- repeated canvas export failures

### Recommended Context
- route
- model slug
- axis
- browser and device class
- frontend app version
- backend API base URL environment
- request id from backend response headers if available later
- user state (`guest`, `member`, `child`, `parent`, `premium`, `creator`, `teacher`, `admin`)
- entitlement or plan tier when feature access depends on it
- service tab (`3d_painting`, `printable_sheet`, `ar_preview`, `classroom`, etc.)
- feature flag state for beta or staged rollout features

## Product Analytics Events

### Core User Journey Events
- `model_list_loaded`
- `model_selected`
- `studio_opened`
- `studio_open_failed`
- `paint_started`
- `paint_cleared`
- `paint_saved`
- `paint_save_failed`
- `viewer_texture_refreshed`
- `viewer_texture_refresh_failed`

### Identity And Membership Events
- `guest_session_started`
- `signup_started`
- `signup_completed`
- `signup_failed`
- `login_started`
- `login_completed`
- `login_failed`
- `logout_completed`
- `email_verification_prompted`
- `guest_artwork_convert_prompt_shown`
- `guest_artwork_converted_to_account`
- `permission_denied_viewed`
- `upgrade_prompt_shown`
- `upgrade_started`
- `upgrade_completed`
- `quota_limit_viewed`

### Artwork And Gallery Events
- `artwork_draft_created`
- `artwork_autosaved`
- `artwork_resumed`
- `artwork_saved_to_gallery`
- `artwork_deleted`
- `artwork_restored`
- `share_link_created`
- `share_link_revoked`
- `public_gallery_opened`
- `artwork_reported`
- `remix_started`
- `remix_saved`

### Service Expansion Events
- `service_tab_viewed`
- `service_unavailable_viewed`
- `printable_export_started`
- `printable_export_completed`
- `ar_preview_started`
- `ar_preview_failed`
- `classroom_session_joined`
- `classroom_submission_sent`

### Admin Events
- `admin_model_list_loaded`
- `admin_model_reprocess_clicked`
- `admin_model_validation_viewed`
- `admin_job_detail_viewed`
- `admin_model_uploaded`
- `admin_model_visibility_changed`
- `admin_default_axis_changed`
- `admin_role_management_opened`
- `admin_user_role_changed`
- `admin_moderation_item_reviewed`

## Performance Monitoring

### Web Vitals
- LCP
- INP
- CLS
- TTFB

### Route And Feature Metrics
- home page load time
- studio route interactive time
- 3D viewer first render time
- projection image load time
- save round-trip time
- texture refresh completion time

### Canvas-Specific Metrics
- average stroke latency on supported devices
- export or remap processing time
- save payload generation time

## UX Friction Metrics
- save failure rate
- retry-after-failure rate
- studio abandonment before first paint
- studio abandonment after failed load
- clear or reset usage frequency
- repeated re-open attempts on the same broken model
- signup abandonment after guest preview
- upgrade prompt dismissal rate
- quota-hit recovery rate
- permission-denied follow-up behavior
- artwork resume failure rate
- share creation failure rate

## Logging Rules
- Do not log raw image payloads or full canvas bitmap data
- Avoid logging secrets, tokens, or private headers
- Do not log children’s freeform text if chat or naming is added later
- Prefer stable ids and status labels over verbose raw payload dumps
- Do not log artwork titles/descriptions if they may contain child-entered text unless explicitly reviewed
- Do not enable session replay on child-facing surfaces by default
- Do not send payment details to general product analytics

## Dashboard Recommendations

### Dashboard 1: Core Funnel
- model list load success rate
- studio open success rate
- first paint event rate
- save success rate

### Dashboard 2: Technical Health
- frontend error count
- top crashing routes
- top failing browser/device combinations
- 3D initialization failure count

### Dashboard 3: Performance
- studio load time trends
- viewer first render trends
- save latency trends
- heavy device/browser outliers

### Dashboard 4: Membership Funnel
- guest sessions
- signup start/completion/failure
- guest artwork conversion
- login success/failure
- quota and upgrade prompt outcomes

### Dashboard 5: Artwork And Sharing
- drafts created
- artworks saved
- resume success rate
- share links created/revoked
- public gallery engagement
- moderation/report actions

### Dashboard 6: Role-Gated Workflows
- admin model actions
- creator/teacher collection actions
- permission denials by role
- beta service tab usage

## Alert Suggestions
- save failure rate exceeds threshold
- studio open failure spikes after release
- 3D viewer init failure spikes
- frontend crash-free session rate drops below threshold
- extreme bundle size growth or route-load regression in CI

## Release Quality Gates
- performance budgets checked in CI
- lint and typecheck are mandatory
- unit and integration tests pass
- smoke E2E for main studio flow passes
- error monitoring release marker is attached to each deployment

## Privacy-Safe Data Collection Guidance
- Track actions and outcomes, not the full content of artwork
- Use coarse device categories unless deeper analysis is required
- Avoid session replay by default for child-facing product surfaces
- If replay is ever used, restrict it to admin or internal QA environments first
- Track role and plan as coarse categories, not personally identifying labels
- Keep child profile analytics aggregated wherever possible
- Make consent and telemetry settings visible to parent/guardian accounts when introduced

## Short-Term Implementation Tasks
- Set up runtime error boundary logging
- Track route changes and core journey events
- Add save success/failure analytics
- Add performance marks around studio load and save flow
- Expose frontend app version in diagnostics
- Add anonymous guest session id handling in the client
- Add auth state dimension to existing events
- Add permission-denied and upgrade-prompt event hooks before gates become common
- Add telemetry wrappers that can be disabled for local/dev and child privacy review

## Implemented Frontend Instrumentation
- Runtime exceptions are captured through the route error boundary, `window.error`, and `unhandledrejection`.
- Analytics events now dispatch on the `deeping:analytics` browser event channel.
- Every analytics payload includes:
  - route
  - frontend app version
  - frontend app environment
  - API base URL mode
  - coarse user state
  - anonymous guest session id
- API requests now send `X-Request-Id` and `X-Guest-Session-Id` headers.
- API errors read backend `x-request-id` response headers and preserve them in `ApiError.requestId`.
- API errors understand the backend production error envelope shape.
- Gallery opens emit `artwork_gallery_opened`.
- Save success emits `artwork_saved_to_gallery`.
- First-save conversion moment emits `guest_artwork_convert_prompt_shown`.
- Cognito callback emits `login_completed` or `login_failed`.
- Authenticated API calls carry backend-verifiable bearer tokens so member gallery events can be attributed server-side.
- Anonymous guest session state is stored client-side with a 30-day expiry.
- Route changes emit `route_viewed`.
- App startup emits `guest_session_started` and `app_booted`.
- Unavailable future service views emit `service_unavailable_viewed`.
- Admin route denial emits `permission_denied_viewed`.
- Save payload generation emits `paint_payload_generation_time` through the shared performance measurement path.
- Canvas export failures emit `canvas_export_failed`.
- Web vitals reporting emits `web_vital_recorded` for supported browser metrics:
  - LCP
  - CLS
  - INP approximation from Event Timing
  - TTFB
- Telemetry can be disabled or limited through environment flags:
  - `VITE_ENABLE_ANALYTICS`
  - `VITE_ENABLE_WEB_VITALS`
  - `VITE_APP_VERSION`
  - `VITE_APP_ENV`

## Mid-Term Implementation Tasks
- Add web-vitals reporting
- Add release health dashboard
- Add per-browser performance breakdown
- Correlate frontend failures with backend request ids
- Add auth funnel dashboard
- Add artwork gallery and sharing funnel dashboard
- Add admin audit/event views for operational support
- Add role-aware QA smoke events for guest/member/premium/admin flows
