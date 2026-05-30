# ARCHITECTURE

## Objective
- Define a frontend architecture that starts simple enough for fast development but scales cleanly into a commercial application.

## Recommended Repository Shape

```text
.ai_front/
public/
src/
  app/
  pages/
  widgets/
  features/
  entities/
  shared/
  workers/
index.html
package.json
vite.config.ts
tsconfig.json
```

## Recommended `src/` Structure

```text
src/
  app/
    providers/
    router/
    styles/
  pages/
    home/
    studio/
    artwork-detail/
    admin-models/
    admin-model-detail/
  widgets/
    shell/
    model-selector/
    studio-layout/
    viewer-panel/
    paint-toolbar/
    status-bar/
  features/
    load-model/
    process-model/
    paint-canvas/
    save-artwork/
    reset-paint/
    switch-axis/
    admin-model-actions/
  entities/
    model/
    artwork/
    processing-job/
  shared/
    api/
    config/
    lib/
    hooks/
    ui/
    types/
    constants/
    assets/
  workers/
    texture-remap.worker.ts
```

## Layer Responsibilities

### app
- top-level providers
- router setup
- global styles
- error boundaries
- query client and global app shell

### pages
- route entry points
- page composition only
- no direct backend knowledge beyond feature usage

### widgets
- large UI compositions that combine multiple features or entities
- studio layout, viewer panel, tool groups, and page shells

### features
- user actions and interaction flows
- save, reset, switch axis, process model, load model

### entities
- typed domain models
- adapters for backend payloads
- domain selectors and helpers

### shared
- reusable UI primitives
- API client
- configuration
- common utilities
- cross-cutting hooks

### workers
- CPU-heavy browser-side tasks such as texture remap, image export preparation, or large canvas operations

## Architectural Decisions

### 1. Use TypeScript From Day One
- The product depends on non-trivial contracts between painting state, mapping data, and backend payloads
- Typed boundaries reduce costly regressions during commercialization

### 2. Separate Server State From Local Interaction State
- TanStack Query manages API-backed state
- Local store manages tool settings, dirty flags, and transient studio UI state
- Canvas engine owns drawing internals and exposes a controlled API to React

### 3. Keep Canvas Logic Out Of Generic Presentational Components
- The paint engine should live in a focused feature or engine module
- React components should orchestrate, not manually draw pixels inside unrelated components

### 4. Isolate 3D Viewer Integration
- Viewer setup, lighting, model loading, texture replacement, and error recovery belong in a dedicated module boundary
- This prevents studio UI changes from breaking 3D runtime behavior

### 5. Centralize Backend Contract Translation
- Raw API responses should be transformed into frontend entity models in one place
- Page components must not parse backend payload shapes directly

## Recommended Runtime Flow

### Studio Entry Flow
1. Route loads `modelSlug` and optional query params like `axis`
2. Query client fetches project/model payload
3. Adapter normalizes backend response
4. Studio layout initializes 2D and 3D panels
5. Paint engine loads clean or saved state
6. Viewer loads the original or saved texture

### Save Flow
1. User clicks save
2. Paint engine exports current drawing state
3. Optional worker prepares payload or remap data
4. Save mutation sends payload to backend
5. UI updates save status
6. 3D viewer refreshes texture reference after mutation success

### Reset Flow
1. User clicks clear or reset
2. UI confirms destructive action if needed
3. Local canvas state resets
4. If server reset is part of the flow, reset mutation runs
5. Viewer rebinds original texture state

## API Integration Architecture

### API Client
- `shared/api/http.ts`
  - base fetch client
  - auth headers later
  - timeout and retry policy
- `entities/model/api.ts`
  - model-related calls
- `entities/artwork/api.ts`
  - artwork calls later
- `entities/processing-job/api.ts`
  - job calls later

### Error Normalization
- Convert backend error codes into typed frontend domain errors
- Map errors into user-friendly UI messages and operator-friendly debug metadata

## UI Composition Architecture

### Public App Shell
- header
- main content region
- toast region
- global dialogs

### Studio Layout
- left or primary: 2D painting canvas and tool controls
- right or secondary: 3D viewer and model context
- lower or side status area: current axis, save state, process state, diagnostics

### Admin Layout
- table or card list for models
- status chips
- validation detail drawer or page
- processing history section

## Styling Strategy
- Define design tokens as CSS variables
- Use component-scoped styles or a disciplined CSS architecture
- Keep utility styles limited and intentional
- Create consistent motion presets for panel transitions, loading skeletons, and save feedback

## Performance Architecture
- Route-based code splitting
- Deferred loading of heavy 3D dependencies
- Memoize expensive derived data only when profiling proves it matters
- Use image preloading for likely next-step assets when it helps perceived speed
- Use workers if texture export blocks interaction

## Reliability Architecture
- Error boundaries for route-level crashes
- Retry affordances for recoverable network failures
- Unsaved-change guards around destructive navigation
- Fallback UI for missing model assets or failed 3D viewer initialization

## Deployment Shape

### Local Development
- Vite dev server
- `.env.local` for backend API origin
- fast mocked and real-backend toggling

### Production
- Static asset build from Vite
- Deploy to CDN or static host
- Environment-specific API base URL
- source maps uploaded to error monitoring if enabled

## Recommended Environment Variables
- `VITE_API_BASE_URL`
- `VITE_APP_ENV`
- `VITE_SENTRY_DSN` or equivalent later
- `VITE_ENABLE_ADMIN`
- `VITE_ENABLE_ANALYTICS`

## Design Principles
- Build the studio as a product surface, not a demo page
- Treat every async state as a designed state
- Keep domain logic testable outside React rendering
- Prefer explicit boundaries over convenience coupling
