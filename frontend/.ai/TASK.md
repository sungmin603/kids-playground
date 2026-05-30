# TASK

## Objective
- Build a commercial-grade frontend application that can replace the current backend-served static UI and scale with the backend roadmap.

## Current Progress Snapshot
- Last updated: 2026-05-06
- Status: v0.1.0 first deployable frontend release candidate is prepared with production versioning, env examples, gallery/auth foundation, admin renderer selection, and release verification gates.
- Verification completed:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 3 files, 6 tests
  - `yarn build` passed and regenerated `frontend/dist`
  - backend `/health` and `/api/models` smoke checks passed for release contract alignment
- Known note:
  - The lazy 3D viewer dependencies are intentionally split into explicit vendor chunks with an accepted 1 MB budget for v0.1.0.
  - Local frontend dev server is running at `http://127.0.0.1:5174/` because port `5173` was already occupied.
  - Backend is expected at `http://127.0.0.1:8000`.

## Implemented In v0.1.0 Release Candidate Pass
- Set frontend package version to `0.1.0`.
- Added `frontend/.env.example` for production/staging configuration:
  - `VITE_APP_ENV`
  - `VITE_APP_VERSION`
  - `VITE_API_BASE_URL`
  - `VITE_ENABLE_ADMIN`
  - `VITE_ENABLE_ANALYTICS`
  - `VITE_ENABLE_WEB_VITALS`
  - Cognito hosted UI URLs
- Kept admin renderer selection available for `trimesh` and `blender`.
- Kept public runtime on generated projection assets so Blender/trimesh processing is an admin or reprocess step, not a per-paint action.
- Linked the first release checklist and release notes from the root project documentation.
- v0.1.0 release gate requires:
  - `yarn typecheck`
  - `yarn lint`
  - `yarn test`
  - `yarn build`

## Implemented In Kids Book Service Tab Pass
- Replaced the previous `Next Service` placeholder with a child-friendly `Story Maker` service.
- Added `/story` route and kept `/next` as a redirect to `/story`.
- Moved `Story Maker` into the third visible main navigation tab after `Home` and `3D Painting`.
- Built the first kids book frontend surface with large option-based choices instead of detailed free-form inputs:
  - hero name
  - age
  - world
  - friend
  - small problem
  - lesson
  - page length
- Added local sample story generation so the tab is useful even before `backend_book` is running.
- Added optional backend integration through `VITE_KIDS_BOOK_API_BASE_URL`, calling `POST /story/generate` when configured.
- Added kids book analytics events:
  - `kids_book_generation_requested`
  - `kids_book_generation_completed`
  - backend failure captured through `frontend_exception`
- Updated home entry actions to expose both `3D Painting` and `Story Maker`.

## Implemented In Story Maker Choice Expansion Pass
- Expanded Story Maker preset choices so repeated use feels less narrow:
  - 10 hero names
  - ages 2 through 10
  - 10 worlds
  - 10 friends
  - 9 small problems
  - 10 lessons
  - 5 page-length presets
- Added direct user input fields for:
  - hero name
  - age
  - world
  - friend
  - small problem
  - lesson
  - page count
- Direct input takes priority over the selected preset while empty input falls back to the selected card/chip.
- Age and page count inputs are clamped to the backend-supported range before generation.

## Implemented In Story Maker Layout Refinement Pass
- Reduced the Story Maker hero height and title scale so the option builder becomes the primary screen focus.
- Removed the separate page-count hero badge.
- Enlarged option cards and chips for easier child/touch interaction.
- Restyled direct inputs as option-like cards/chips inside each choice group instead of separate form rows.
- Made the sample story preview visually smaller and scrollable.
- Expanded local sample story pages to 1-2 paragraph story text per page, with up to 16 sample pages available for custom page counts.

## Implemented In Painting Gallery And Story Revision View Pass
- Moved Gallery from the main app navigation into the `3D Painting` service as an internal `Models / Gallery` view switcher.
- Kept `/gallery` as a compatibility redirect to `/painting?view=gallery`.
- Added Story Maker generation flow:
  - `Build` view for option selection
  - `Edit` view after generation/sample creation
- Added Story Maker edit view with:
  - page list
  - selected page reader
  - revision chat panel
  - per-page revision request messages
- Revision chat currently records local revision notes and is ready to connect to a future backend story revision API.

## Implemented In Blender Renderer Admin Test Pass
- Added admin renderer selection for model extraction:
  - `Trimesh`
  - `Blender`
- Updated frontend process API payload to send:
  - `source_path`
  - `axis`
  - `renderer`
- Increased process timeout for Blender renderer requests because Blender background rendering is slower than the existing `trimesh` path.
- Kept `Trimesh` as the default renderer so the current workflow remains stable.
- Added API contract coverage for `renderer=blender`.
- Product behavior note:
  - Admin projection/extraction is an onboarding or reprocessing step per model and axis.
  - After projection assets exist, users paint against the generated 2D projection/mapping assets and save overlay/paint results without rerunning Blender each time.
- Added 3D viewer fallback UV generation for models that do not include meaningful UV coordinates, aligned with the backend generated planar UV projection fallback.

## Implemented In This Pass
- Converted the app from the default Vite JSX sample into a TypeScript React application.
- Added React Router routes:
  - `/`
  - `/studio/:modelSlug`
  - `/admin/models`
- Added TanStack Query provider and query-backed server state.
- Added shared API client with:
  - `VITE_API_BASE_URL`
  - timeout handling
  - normalized API errors
  - request-id-ready error shape
- Added model entity layer:
  - backend response adapters
  - model list query
  - model project query
  - save paint mutation API
  - reset paint mutation API
- Added app shell and route error boundary.
- Added design tokens and shared UI primitives:
  - `Button`
  - `IconButton`
  - `Panel`
  - `EmptyState`
  - `StatusBadge`
- Built model selection page connected to `GET /api/models`.
- Built studio route using `GET /api/models/{name}` with axis query handling.
- Built 2D paint canvas with:
  - brush
  - eraser
  - color
  - brush size
  - opacity
  - pointer/touch/pen support
  - pointer capture
  - undo
  - redo
  - clear
  - PNG export for save payload
- Built studio toolbar and save status bar.
- Built save flow using `POST /api/models/{name}/save_paint`.
- Built reset flow using `POST /api/models/{name}/reset_paint`.
- Added unsaved-change browser navigation protection.
- Added destructive confirmations for clear/reset.
- Added lazy-loaded studio and lazy-loaded 3D viewer boundary.
- Added 3D preview panel with:
  - GLB/GLTF model loading when available
  - fallback textured cube preview
  - orbit controls
  - texture refresh token support
- Added early instrumentation hooks:
  - route/error boundary exception event
  - model list loaded
  - studio opened/open failed
  - paint started
  - paint cleared
  - paint saved/save failed
  - viewer texture refreshed
  - save performance marks
- Added minimal admin model readiness page.
- Added Vitest + React Testing Library setup.
- Added first studio integration test for model load and studio control rendering.

## Implemented In Monorepo Frontend Pass
- Read backend FastAPI route/schema/service code and aligned frontend contracts with the current backend.
- Updated `save_paint` integration to match backend Form fields:
  - `image`: PNG data URL string
  - `canvas_state`: PNG data URL string
  - `axis`: `front` | `side` | `top`
- Updated save success handling to use backend `painted_url` for 3D preview refresh.
- Updated model/project adapter to read current backend fields:
  - `processed`
  - `model_path`
  - `projection_image`
  - `reference_image`
  - `projmap_image`
  - `projection_mapping_data`
  - `diffuse_texture_image`
  - `painted_url`
  - `canvas_state_url`
- Added saved canvas state restore from `canvas_state_url`.
- Replaced native `window.confirm` destructive prompts with an app-level `ConfirmDialog` primitive.
- Added app-level `Toast` primitive for save/reset/clear feedback.
- Added API contract tests for current FastAPI model schema and save payload format.
- Removed unused Vite/sample JSX files from the frontend source tree.
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Live Backend Integration Pass
- Confirmed the running FastAPI backend at `http://127.0.0.1:8000`.
- Confirmed live model list and detail responses using the current `Fox` model.
- Added Vite dev proxy for:
  - `/api` -> `http://127.0.0.1:8000`
  - `/static` -> `http://127.0.0.1:8000`
- Confirmed frontend dev proxy by loading:
  - `http://127.0.0.1:5174/api/models`
  - `http://127.0.0.1:5174/static/target_models/Fox/projection_front.png`
- Added studio projection axis segmented control:
  - `Front`
  - `Side`
  - `Top`
- Added unsaved-change confirmation before switching projection axis.
- Added reference image overlay toggle using backend `reference_image`.
- Updated asset URL normalization so `VITE_API_BASE_URL` can support absolute backend/static URLs outside the dev proxy flow.
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Backend Template Feature Parity Pass
- Ported the backend template's model selection flow into the React model cards:
  - model card-level projection axis selection
  - `Open Studio` with selected axis
  - `Process` action for unprocessed/source models using `POST /api/models/process`
  - query invalidation after processing so the card list refreshes
- Ported the core backend canvas behavior into the React paint engine:
  - painting canvas uses backend diffuse/reference projection as the primary background
  - projection image can be shown as a reference overlay
  - model coverage mask is generated from `projmap_image`
  - brush/eraser strokes are clipped to the model coverage mask
  - added fill tool
  - added eyedropper tool
  - save now remaps 2D paint strokes into a diffuse texture using `projection_mapping_data` when available
  - fallback remap uses encoded `projmap_image` texture coordinates
  - UV mirror pairs from backend metadata are applied during texture export
  - `canvas_state` still stores the raw drawing layer for later resume
- Added frontend domain fields needed by the backend template parity work:
  - `sourcePath`
  - `imageSize`
  - `textureSize`
  - `uvMirrorPairs`
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In 3D Viewer Parity Pass
- Fixed the studio viewer so the default GLB model is shown even before any paint is saved.
- Matched the backend template viewer behavior more closely:
  - model is normalized from its bounding box
  - model is centered after scaling
  - camera resets to a known front/upper view
  - GLB built-in material is preserved when there is no saved paint
  - painted texture material is applied only after save or when `painted_url` exists
  - applied `flipY = false` and `SRGBColorSpace` for painted textures
  - mesh materials render `DoubleSide`
- Added 3D controls:
  - rotation on/off button
  - reset camera button
- Updated reset flow so clearing saved paint returns the 3D model to its original GLB material instead of forcing the base diffuse texture.
- Confirmed save flow still refreshes the viewer from backend `painted_url`.
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Child-Friendly Painting Pass
- Removed the temporary frontend saved texture URL correction after fixing the backend contract.
- Frontend now expects backend `painted_url` to already use `/static/target_models/...`.
- API test coverage now reflects the corrected backend response shape.
- Enlarged the 3D viewer:
  - wider studio grid allocation for the 3D side
  - taller viewer canvas on desktop and tablet
- Reworked paint controls for children:
  - visible labeled tool tiles instead of icon-only controls
  - added representative color palette
  - kept custom color picker as an extra option
- Added brush texture choices:
  - Pen
  - Brush
  - Crayon
  - Spray
- Implemented canvas drawing behavior for the new textures:
  - smooth marker-like strokes
  - softer brush strokes
  - grainy crayon marks
  - spray dot texture
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Save Refresh And Toolbar Cleanup Pass
- Fixed the viewer refresh path after save:
  - removed the extra image preload gate that could incorrectly show `Saved paint could not be loaded`
  - save success now fetches the latest model project detail before refreshing the viewer texture
  - viewer applies the backend `painted_url` directly with a cache-busting token
- Simplified paint controls:
  - merged drawing tools and brush textures into one `Tools` section
  - `Pen`, `Brush`, `Crayon`, and `Spray` directly select draw mode with that texture
  - `Fill`, `Erase`, and `Pick` remain in the same section
- Removed duplicate destructive controls:
  - removed the separate `Reset` button
  - kept one `Clear` button
  - `Clear` clears the current canvas and removes saved paint for the current model axis through the backend reset endpoint
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Deeping Service Tab Pass
- Renamed the public frontend brand from `Kids Drawing 3D` to `Deeping`.
- Simplified the main screen into a service tab layout:
  - `3D Painting`
  - `Next Service` placeholder for a future service
- Kept `3D Painting` as the model-entry surface and moved model cards under that tab.
- Simplified public model cards:
  - removed front/side/top controls from the user-facing card UI
  - removed public processing controls from model cards
  - entire ready model card is now clickable and opens the painting screen
  - frontend now honors future backend/admin `default_axis` or `defaultAxis`, falling back to `front`
- Removed user-facing projection axis switching from the studio heading.
- Split the studio into two steps:
  - focused 2D painting step
  - 3D preview step shown after save
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Header Tabs And Preview Pass
- Moved the public service tabs into the header navigation:
  - `Home`
  - `3D Painting`
  - `Next Service`
- Simplified the first screen into a short child-focused introduction and a single entry action for `3D Painting`.
- Moved model-card browsing fully onto the `3D Painting` route.
- Simplified studio heading copy so the public studio shows only a small model name label.
- Added admin-facing default-axis controls per model.
- Current default-axis persistence is implemented in the frontend admin surface and stored locally in the browser, then reused by public model cards.
- Added unsaved local 3D preview from the paint step:
  - `Preview` button now renders the current canvas on the 3D model without requiring `Save`
  - `Save` still persists through the backend contract
- Replaced icon-only 3D viewer controls with labeled actions:
  - `Auto rotate` / `Stop rotate`
  - `Reset view`
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Model Asset Refresh Pass
- Confirmed public model cards use the first available image in this priority:
  - explicit thumbnail fields
  - `reference_image`
  - `projection_image`
  - `painted_url`
- Added `processed_at` support from backend model project responses so generated projection/reference/mapping/texture URLs can include a stable `v=` cache key.
- Added view-level cache busting for model card images so manually replaced static images refresh on page remount.
- Added cache busting to visible paint background/reference images and restored canvas-state loading.
- Changed public model-card entry to open studio with `fresh=1`.
- Paint sessions no longer restore old `canvas_state_{axis}.png` by default when entering from model cards.
- Added explicit `resume=1` support for future flows that intentionally restore the backend canvas state.
- Preserved current in-session drawing when switching from Paint to Preview and back to Paint.
- Re-ran verification:
  - `backend` `py_compile` passed for touched schema/service files
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 3 tests
  - `yarn build` passed with the existing lazy 3D chunk-size warning

## Implemented In Production Instrumentation Pass
- Added frontend-wide telemetry bootstrapping:
  - app boot event
  - route view event
  - anonymous guest session id
  - coarse user state dimension
  - app version and environment dimensions
  - API base URL mode dimension
- Added runtime failure capture for:
  - route error boundary exceptions
  - `window.error`
  - unhandled promise rejections
- Added privacy-safe web vitals reporting without session replay:
  - LCP
  - CLS
  - INP approximation
  - TTFB
- Added client-side guest session persistence with a 30-day expiry.
- Added `VITE_ENABLE_WEB_VITALS` environment flag.
- Added admin route gating with `VITE_ENABLE_ADMIN`.
- Added permission-denied page and event tracking for disabled admin access.
- Added service unavailable event tracking for the future service tab.
- Added canvas export failure instrumentation.
- Added save payload generation timing.
- Split frontend production bundles into explicit React, Query, and 3D vendor chunks.
- Set the lazy 3D vendor chunk budget to 1 MB so Three.js/R3F growth is intentional and visible.
- Added `X-Request-Id` and `X-Guest-Session-Id` headers to API requests.
- Added frontend handling for backend production error envelopes.
- Added API test coverage for backend request id propagation and error envelope normalization.
- Re-ran verification:
  - `yarn typecheck` passed
  - `yarn lint` passed
  - `yarn test` passed: 2 files, 4 tests
  - `yarn build` passed

## Implemented In P4 Gallery And Artwork Persistence Pass
- Added frontend artwork entity layer:
  - types
  - adapter
  - API client
  - TanStack Query hooks
- Added Gallery route at `/gallery`.
- Added Gallery navigation in the app shell.
- Gallery loads saved artwork from `GET /api/artworks`.
- Gallery supports resume links back into the studio with `resume=1`.
- Save flow now reads backend `artwork_id`.
- Save success invalidates the gallery query.
- Save success emits:
  - `artwork_saved_to_gallery`
  - `guest_artwork_convert_prompt_shown`
- Added artwork API test coverage.
- Re-ran verification:
  - frontend `yarn typecheck` passed
  - frontend `yarn lint` passed
  - frontend `yarn test` passed: 3 files, 5 tests
  - frontend `yarn build` passed
  - backend unittest discovery passed: 3 tests

## Implemented In Cognito Member Gallery Pass
- Added frontend auth token storage for Cognito Hosted UI callback responses.
- Added `/auth/callback` route.
- Added `VITE_COGNITO_LOGIN_URL` and `VITE_COGNITO_LOGOUT_URL` environment hooks.
- API requests now attach `Authorization: Bearer <token>` when a Cognito token is stored.
- Gallery copy now distinguishes member account artwork from guest browser-session artwork.
- App shell shows sign-in/sign-out entry points when Cognito URLs are configured.
- Member saves now flow to backend as authenticated requests, allowing backend `owner_user_id` gallery ownership.
- Re-ran verification:
  - frontend `yarn typecheck` passed
  - frontend `yarn lint` passed
  - frontend `yarn test` passed: 3 files, 5 tests
  - frontend `yarn build` passed
  - backend touched files passed `py_compile`
  - backend unittest discovery passed: 3 tests

## Priority Overview
1. Establish the production-ready frontend foundation
2. Deliver the core painting studio with stable 2D and 3D interaction
3. Raise quality through accessibility, testing, and performance work
4. Add persistence, admin surfaces, and observability
5. Prepare deployment and release operations
6. Add guest/member/premium/creator/admin service differences
7. Expand Deeping from one painting flow into a multi-service platform

## Commercial Product Direction

### User States And Service Differences
- Guest:
  - Can browse public service tabs and public models
  - Can try painting and preview the 3D model
  - Gets a clear account-conversion prompt after meaningful creation
  - May have limited save count, no cloud gallery, lower export resolution, or watermark
- Registered member:
  - Can save artwork to a personal account
  - Can resume drafts across devices
  - Can manage private gallery and share links
  - Can receive model/service update notifications
- Child profile:
  - Uses the simplest painting UI
  - Public sharing is disabled unless a parent enables it
  - Account and privacy actions are delegated to parent/guardian account
- Parent account:
  - Manages child profiles, consent, deletion, sharing permissions, and billing
  - Views safe summaries without exposing unnecessary private artwork content
- Premium member:
  - Gets higher quotas, premium model packs, high-resolution exports, and advanced templates
  - Sees upgrade value without blocking the core child-friendly experience
- Creator / teacher / partner:
  - Can create collections, assignments, or workshop sessions
  - Can review submissions and manage group galleries
  - Needs role-specific dashboard surfaces
- Admin / operator:
  - Can upload/process/validate models
  - Can configure default axis, categories, visibility, featured state, and service availability
  - Can moderate public gallery content and manage reports

### Service Expansion Ideas
- 3D Painting:
  - Current core surface
  - Add saved drafts, galleries, sharing, premium packs, and export upgrades
- Printable Coloring Sheet:
  - Export projection outlines as printable PDFs
  - Useful for parents, classrooms, museums, and offline events
- AR Preview:
  - Let mobile users place the painted model in the room
  - Requires device capability detection and graceful fallback
- Classroom / Workshop Mode:
  - Teacher creates session, selects model pack, and reviews submissions
  - Requires join codes, group state, and safe gallery controls
- Template Challenges:
  - Curated seasonal prompts and featured model sets
  - Requires moderation/reporting before public gallery exposure
- Custom Model Request / Upload:
  - Admin first, then creator/partner workflows later
  - Frontend should show validation progress, package errors, and reprocess results clearly

## P0: Foundation Setup
- [x] Initialize the project with Node.js, Yarn, Vite, React, and TypeScript
- [x] Set up routing, query client, global providers, and error boundaries
- [x] Define environment variable strategy and API base URL configuration
- [x] Set up linting, formatting, and type checking
- [x] Establish folder architecture and naming conventions
- [x] Create a minimal design token system and shared UI primitives
- [x] Set up test tooling with Vitest and React Testing Library
- [ ] Add formatter config such as Prettier if the team wants a separate formatting gate

## P1: Core Studio MVP
- [x] Build model list page connected to backend `GET /api/models`
- [x] Add model card-level axis selection before entering studio
- [x] Move public axis selection responsibility to backend/admin default-axis configuration
- [x] Add model processing flow using `POST /api/models/process`
- [x] Build studio route and route parameter handling
- [x] Implement project load flow using `GET /api/models/{name}`
- [x] Implement 2D paint canvas with brush, eraser, color, size, opacity
- [x] Implement undo, redo, and clear behavior
- [x] Implement initial 3D viewer with model loading and texture refresh flow
- [x] Show default 3D model immediately on studio load before paint is saved
- [x] Add 3D rotate on/off and camera reset controls
- [x] Implement save flow using `POST /api/models/{name}/save_paint`
- [x] Remap painted projection pixels into diffuse texture before save
- [x] Refresh 3D model with backend `painted_url` after save
- [x] Refresh 3D model using latest project detail after save
- [x] Remove temporary frontend saved texture URL normalization after backend contract fix
- [x] Implement reset flow using `POST /api/models/{name}/reset_paint`
- [x] Add clean loading, empty, and error states for every studio phase
- [x] Validate exact backend payload shape for `save_paint` and adjust field names if backend expects something other than multipart `file` + `axis`
- [x] Validate exact backend payload shape for `reset_paint`
- [x] Confirm backend model/detail response examples and harden adapters against real payloads
- [x] Confirm projection/mapping asset URL fields with backend
- [x] Run backend API/static proxy smoke test against a live FastAPI server
- [ ] Run manual browser smoke test for select model -> paint -> save -> 3D refresh

## P2: Commercial UX Quality
- [x] Make the studio layout polished for desktop and tablet
- [x] Add touch-friendly interactions and large control targets
- [x] Add unsaved-change protection and destructive action confirmation
- [x] Add basic save status, retry, and failure guidance patterns
- [x] Add accessible labels, keyboard reachable controls, and visible focus management
- [x] Add visual design consistency across panels, status badges, and toolbars
- [x] Add projection axis switcher with unsaved-change confirmation
- [x] Remove public projection axis controls from model selection and studio screens
- [x] Add reference image overlay toggle
- [x] Add fill and eyedropper tools from the backend template UI
- [x] Replace icon-only paint controls with child-friendly labeled controls
- [x] Add representative color palette
- [x] Add brush texture selector
- [x] Merge drawing tools and brush textures into one child-friendly tool section
- [x] Reduce duplicate clear/reset controls to one Clear action
- [x] Replace `window.confirm` with product-grade dialog primitive
- [x] Add toast/inline retry patterns for save/reset failures
- [ ] Add route-level unsaved navigation guard inside React Router, not only browser unload
- [ ] Add richer empty/error copy after real backend failure modes are known
- [ ] Run manual responsive review on desktop/tablet/mobile widths

## P3: Performance And Stability
- [x] Lazy-load heavy studio and 3D modules
- [x] Split Three.js/R3F dependencies into clearer manual chunks or define an accepted chunk budget
- [ ] Add image preloading strategy where beneficial
- [ ] Profile canvas interaction on lower-end devices
- [ ] Move heavy payload preparation into a Web Worker if needed
- [ ] Consider moving texture remap export into a Web Worker after profiling
- [ ] Add automated regression tests for full save, reset, and reload UI flows
- [x] Add route-level error boundaries and viewer fallback states
- [ ] Add explicit 3D load failure UI and instrumentation
- [ ] Add canvas export failure handling and instrumentation

## P4: Persistence And User Features
- [x] Prepare artwork entity and saved artwork routes
- [x] Add Cognito Hosted UI callback/token flow once backend support exists
- [x] Add artwork save list and resume experience
- [ ] Add draft or autosave indicators if product direction confirms it
- [ ] Add model thumbnails, descriptions, and categories
- [x] Add guest session state and conversion prompt after first preview/save
- [ ] Add full custom signup, login, logout, password reset, and email verification screens
- [ ] Add parent-managed child profile UI once backend support exists
- [ ] Add member gallery with private/unlisted/public visibility states
- [ ] Add share link creation, copy, revoke, and expiry UI
- [ ] Add artwork detail page with title, thumbnail, model, service, and created/updated timestamps
- [ ] Add draft autosave status and cross-device resume UI
- [ ] Add quota/limit messaging for guest/member/premium tiers
- [ ] Add high-resolution export and printable export entry points when backend supports them
- [ ] Add public gallery surfaces only after moderation/reporting flows exist

## P4.5: Membership, Entitlements, And Role UX
- [ ] Add auth state provider and route guards for guest/member/admin surfaces
- [ ] Add role-aware navigation for member gallery, parent dashboard, creator/teacher dashboard, and admin
- [ ] Add permission-denied page with clear next action
- [ ] Add upgrade prompt components for premium-only model packs, export resolution, and quota limits
- [ ] Add account settings page for profile, password, sessions, notifications, data export, and deletion
- [ ] Add parent controls for child profile sharing and privacy settings
- [ ] Add entitlement-aware UI helpers so premium/admin checks are consistent across screens
- [ ] Add feature flag wrapper for beta service tabs and staged rollouts
- [ ] Add role/plan dimensions to analytics events without leaking personal data

## P5: Admin Frontend
- [x] Build first admin model list page
- [ ] Build model detail page with validation and processing state
- [ ] Add reprocess and visibility controls
- [ ] Add job detail and progress visualization when async backend jobs arrive
- [ ] Separate admin routes and permissions cleanly from public routes
- [x] Gate admin routes with `VITE_ENABLE_ADMIN`
- [ ] Add admin UI/API support for default projection axis per model
- [ ] Add model upload package UI for GLB/GLTF sidecars and validation report display
- [ ] Add category, featured order, model pack, and service tab assignment controls
- [ ] Add role management UI for support/admin users
- [ ] Add moderation queue UI for reported/public artwork
- [ ] Add audit log viewer for model, role, moderation, and entitlement changes
- [ ] Add admin dashboard cards for processing backlog, broken assets, and recent failures

## P5.5: Creator, Teacher, And Partner Surfaces
- [ ] Add collection builder for curated model groups
- [ ] Add classroom/workshop session creation and join-code flow
- [ ] Add assignment/submission list and review status UI
- [ ] Add group gallery controls with safe sharing defaults
- [ ] Add creator-facing model request or upload status page after backend supports validation jobs
- [ ] Add aggregated usage reporting without exposing private child artwork content

## P6: Observability
- [x] Add initial runtime error boundary logging hook
- [x] Add initial product analytics event dispatch hook
- [x] Add basic save performance marks
- [x] Add web-vitals and studio performance tracking
- [x] Add release version tagging from build/deploy pipeline
- [ ] Add dashboards for save success, studio load success, and viewer failures
- [ ] Integrate a real telemetry backend such as Sentry or internal analytics
- [ ] Add auth funnel events for signup, login, and conversion once backend auth exists
- [x] Add guest session and permission-denied events
- [x] Correlate frontend API failures with backend request ids
- [ ] Add artwork gallery/share/resume events
- [ ] Add admin/creator/teacher workflow events
- [ ] Add privacy-safe analytics settings for parent/guardian accounts

## P7: Delivery And Operations
- [ ] Add CI for lint, typecheck, tests, and build
- [ ] Add preview deployment workflow
- [ ] Add production deployment configuration
- [x] Add environment-based feature flags
- [x] Add release checklist and rollback plan for v0.1.0

## P8: Multi-Service Platform
- [ ] Refactor service tabs into backend-driven or config-driven service catalog
- [ ] Add service availability states: `draft`, `beta`, `public`, `retired`
- [ ] Add per-service capability detection and disabled-state messaging
- [ ] Add `Printable Coloring Sheet` route and export UI placeholder
- [ ] Add `AR Preview` route with device support detection and fallback messaging
- [ ] Add `Classroom` route placeholder behind teacher/admin feature flag
- [ ] Add model pack browsing by service, category, age group, and premium availability
- [ ] Add service-specific onboarding copy without turning the first screen into a marketing-only landing page
- [ ] Add tests to ensure disabled/beta services do not leak unavailable actions
- [x] Replace the placeholder third service tab with the first `Story Maker` kids book experience

## P9: Safety, Privacy, And Moderation UX
- [ ] Add privacy and consent surfaces for parent/child account model
- [ ] Add account data export and deletion request UI
- [ ] Add report artwork flow for public gallery items
- [ ] Add moderation status labels for public/shared artwork
- [ ] Add safe defaults: child artwork is private unless parent/admin policy allows sharing
- [ ] Add clear copy for why a public artwork is pending, hidden, or rejected
- [ ] Avoid session replay and raw artwork telemetry on child-facing flows by default

## Recommended Milestones

### Milestone 1: Frontend Foundation
- Status: Mostly complete
- Remaining:
  - formatter decision
  - CI setup
  - final env documentation

### Milestone 2: Usable Studio
- Status: First functional slice complete
- Remaining:
  - run manual browser smoke test against real backend
  - improve 3D failure handling
  - add full save/reset UI integration tests

### Milestone 3: Production Readiness
- Status: Started
- Remaining:
  - performance profiling
  - web-vitals
  - telemetry backend
  - bundle budget policy
  - CI quality gates

### Milestone 4: Product Expansion
- Status: Not started
- Remaining:
  - saved artworks
  - authentication
  - admin detail/job flows

### Milestone 5: Commercial Membership
- Status: Not started
- Remaining:
  - guest/member conversion
  - auth screens
  - role-aware navigation and route guards
  - member gallery and quotas
  - premium/upgrade prompts

### Milestone 6: Deeping Platform Expansion
- Status: Not started
- Remaining:
  - backend-driven service catalog
  - printable sheet export
  - classroom/workshop surfaces
  - public gallery with moderation
  - creator/teacher dashboards

## Immediate Next Actions
- [x] Run backend code review and capture current API payload shapes.
- [x] Adjust model adapters and save/reset payload format to match backend exactly.
- [x] Run frontend proxy against a live backend server and smoke test API/static responses.
- [ ] Manually smoke test one real model in browser: choose model -> paint -> save -> verify preview refresh.
- [ ] Manually compare React save output against backend template save output for the same model/axis.
- [ ] Manually verify child-friendly brush textures on tablet/touch input.
- [ ] Add MSW or equivalent API mocking for stable integration tests.
- [ ] Add integration tests for:
  - model list load
  - paint then save
  - save failure recovery
  - reset flow
- [x] Add product-grade dialog/toast primitives.
- [ ] Add explicit viewer error fallback and event tracking.
- [ ] Decide whether the large 3D viewer chunk is acceptable or split vendor chunks manually.
- [ ] Decide monorepo-level scripts for starting backend and frontend together.
- [ ] Define and implement the next Deeping service tab when product scope is ready.
- [ ] Draft frontend route map for guest/member/parent/premium/creator/teacher/admin users.
- [ ] Draft permission and entitlement UI matrix that matches the backend permission matrix.
- [ ] Decide the first guest limitation and conversion moment.
- [ ] Design member gallery MVP: list, detail, resume, delete, share.
- [ ] Define the first premium value proposition: quota, model pack, high-resolution export, or printable PDF.
- [ ] Decide whether public gallery ships before or after moderation tooling.
