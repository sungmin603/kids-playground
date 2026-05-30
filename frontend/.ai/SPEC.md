# SPEC

## Purpose
- Define the frontend technical scope, quality bar, and implementation constraints for a standalone React application that integrates with the backend painting service.

## Technology Baseline
- Runtime: Node.js 20 LTS or newer
- Package manager: Yarn
- Bundler/dev server: Vite
- UI framework: React
- Recommended language: TypeScript

## Recommended Frontend Stack
- Routing: React Router
- Server state: TanStack Query
- Local UI state: Zustand or a lightweight store with clear slice ownership
- 3D rendering: Three.js through `@react-three/fiber` and `@react-three/drei`
- Form and validation: React Hook Form plus Zod where structured forms exist
- Styling: CSS variables plus modular component styling
- Testing: Vitest, React Testing Library, Playwright

## Application Scope

### Public/User-Facing Routes
- `/`
  - model selection and entry point
- `/studio/:modelSlug`
  - main 2D painting + 3D preview experience
- `/artworks/:artworkId`
  - saved artwork resume or read-only detail page later

### Admin Routes
- `/admin/models`
  - model list, readiness state, and validation status
- `/admin/models/:modelId`
  - model detail, processing history, reprocess actions
- `/admin/jobs/:jobId`
  - async processing status detail later

## Page-Level Functional Requirements

### Model Selection Page
- Show available models with friendly name, thumbnail, and readiness badge
- Hide inactive or broken models from public selection
- Prevent direct transition into studio if a model is not ready
- Provide clear empty and error states

### Studio Page
- Load the selected model and axis
- Show the 2D projection panel and 3D preview panel side by side on desktop
- Reflow into stacked layout on narrower tablet widths
- Provide tool controls:
  - brush
  - eraser
  - color picker
  - brush size
  - opacity
  - undo
  - redo
  - clear
  - save
- Show current save/process status
- Prevent conflicting actions during critical save or reload steps

### Saved Artwork Page
- Load saved canvas and textured preview later
- Show last updated time, model info, and resume controls
- Handle missing or archived artwork gracefully

### Admin Model Pages
- Show validation results
- Show processing status and timestamps
- Show missing-asset or failed-job diagnostics in a way operators can act on

## Studio Interaction Specification

### Initial Load Behavior
- Fetch the model/project data for the selected axis
- Load a clean drawing state by default unless explicitly opening a saved artwork
- Initialize the 3D viewer with the original texture if no saved paint is being resumed
- Never silently restore stale local drawing from a previous unrelated session

### Painting Behavior
- Brush movement must support mouse, pen, and touch input
- Pointer capture should prevent broken strokes during drag
- Undo and redo should work on meaningful stroke units, not per-point noise
- Clear should reset only the current unsaved drawing state unless the product explicitly defines a saved reset flow

### Save Behavior
- Convert the current canvas state into the payload required by the backend
- Disable duplicate save clicks while save is in progress
- Show save success and save failure feedback in context
- Refresh or rebind the 3D texture after save completes
- Preserve unsaved warning behavior when navigating away

### 3D Preview Behavior
- Allow orbit, zoom, and reset camera
- Use intentional default camera and lighting setup per model category if possible later
- Support texture refresh without remounting the whole scene when practical
- Show fallback state if the 3D model fails to load

## Backend Contract Integration

### Current Backend Endpoints
- `GET /api/models`
- `GET /api/models/{name}`
- `POST /api/models/process`
- `POST /api/models/{name}/save_paint`
- `POST /api/models/{name}/reset_paint`

### Frontend Contract Rules
- Never read backend asset URLs directly from scattered components; use a shared API client and typed adapters
- Treat `projection_{axis}.png` as a visual reference only
- Treat `projmap_{axis}.png` and `projection_mapping_{axis}.json` as the actual mapping basis
- Normalize backend errors into frontend-safe error states

### Future Endpoint Readiness
- The frontend must be ready to adopt:
  - async job status endpoints
  - authenticated artwork APIs
  - admin-only model management APIs
- This means the data layer should avoid hardcoding one-off fetch logic inside page components

## State Management Specification

### Server State
- Query-backed model list
- Query-backed project data by `modelSlug + axis`
- Mutation-backed save and reset flows
- Future query-backed artwork detail and job status

### Local Session State
- selected axis
- active tool
- brush settings
- dirty state
- undo stack
- redo stack
- preview refresh token

### Rendering State
- 2D canvas engine state
- 3D viewer camera and control state
- image and texture loading state
- pending network flags

## Performance Requirements
- Lazy-load the studio route and 3D stack
- Split admin routes from public routes
- Avoid loading three.js-heavy code on the landing page
- Decode large images asynchronously where possible
- Keep the main thread responsive during painting
- Move expensive remap or export work into a Web Worker if the browser workload becomes noticeable
- Establish performance budgets for JS bundle size and initial route load

## Accessibility Requirements
- All non-canvas controls must be keyboard reachable
- Focus outlines must remain visible
- Tool buttons require labels or accessible names
- Color choices must not be the only mode of communicating state
- Studio layout must remain operable at common zoom levels

## Security And Privacy Requirements
- Do not persist large binary drafts to insecure browser storage by default
- Sanitize any backend-provided display strings before rendering in rich UI contexts
- Limit analytics payloads so they do not leak raw artwork image data
- Prepare for child-oriented privacy constraints by minimizing unnecessary tracking

## Design System Requirements
- Define brand tokens for color, spacing, radius, elevation, motion, and typography
- Create reusable primitives for buttons, panels, dialogs, toasts, tabs, sliders, and toolbars
- Maintain consistent empty, loading, and error-state components across the app
- Document interaction patterns for save, reset, retry, and destructive confirmation states

## Testing Requirements
- Unit tests for utilities, state stores, and API adapters
- Component tests for toolbar, status indicators, dialogs, and route-level loaders
- Integration tests for studio flow with mocked API contracts
- End-to-end tests for:
  - select model -> open studio
  - paint -> save -> 3D refresh
  - clear/reset flow
  - network failure recovery
  - admin processing status flow later

## Definition Of Done
- Feature is typed end-to-end
- Loading and error states are implemented
- Accessibility and responsive behavior are reviewed
- Tests cover critical behavior
- Metrics or logs exist for important user actions
- The feature fits the shared design and state architecture
