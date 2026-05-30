# PRD

## Product Summary
- Product name: Kids Drawing 3D Frontend
- Purpose: provide a commercial-grade web frontend where users paint on a 2D projection and immediately preview the result on a 3D model
- Target stack: Node.js, Yarn, Vite, React
- Recommended language: TypeScript
- Frontend role: consume backend APIs, orchestrate the painting experience, manage session state, and provide user-facing and admin-facing interfaces

## Product Vision
- Turn a technically complex 3D texturing workflow into a child-friendly, visually delightful, and operationally safe product.
- Make the frontend good enough for real users, real operators, and real release cycles, not just a demo UI.

## Primary User Groups
- Children: paint on a simple and responsive 2D canvas
- Parents and teachers: guide sessions, save artworks, revisit finished work
- Operators and admins: manage model availability, processing status, and quality control

## Core Product Goals
- Present a clean and intuitive painting studio
- Keep 2D and 3D views synchronized in a way users can trust
- Prevent confusing stale state, broken models, and failed saves from leaking into the main experience
- Support a path from local prototype to production service without rewriting the frontend architecture

## Current Backend Context
- Backend provides model listing, projection processing, project loading, paint saving, and paint reset APIs
- Projection assets are generated from `glb` or `gltf` model packages
- Actual 3D remapping depends on mapping assets, not just the visible projection image
- The backend is expected to evolve toward async jobs, model metadata, artwork persistence, and admin workflows

## Frontend Product Scope

### User Scope
- Browse available models
- Open a painting studio for a selected model and axis
- View a clean projection image and a synchronized 3D preview
- Paint, erase, undo, redo, clear, and save
- See loading, saving, and error states clearly
- Reopen saved work when artwork persistence is introduced

### Admin Scope
- View model processing state
- Trigger model processing or reprocessing
- Validate whether a model is ready for end users
- Hide broken models from public selection

## Experience Principles
- Clarity first: the user should always understand what is loading, saving, or unavailable
- Safe by default: new sessions should start clean, not with stale previous paint
- Fast feedback: 3D reflection after save must feel immediate and reliable
- Child-friendly interaction: touch-friendly tools, large click targets, simple labels, forgiving controls
- Production-safe behavior: failed network or processing states must degrade gracefully

## Success Criteria
- A new user can choose a model, paint, and save without needing product guidance
- The UI never presents a model as ready unless the backend reports it as ready
- The UI clearly distinguishes loading, processing, saving, and error states
- Paint save and 3D preview refresh succeed at a high rate in normal network conditions
- The app remains usable on common desktop and tablet resolutions

## Non-Functional Product Requirements
- Accessibility: keyboard support, focus visibility, usable contrast, screen-reader-friendly controls where applicable
- Responsiveness: optimized for desktop and tablet first, with constrained fallback for smaller mobile widths
- Reliability: retries and recoverable UX around network failures
- Maintainability: modular frontend architecture, typed contracts, component boundaries, and automated tests
- Observability: frontend errors, performance regressions, and high-friction user flows must be measurable

## Commercialization Phases

### Phase 1: Production-Ready Studio
- Set up the React/Vite foundation
- Build the model picker, painting studio, save flow, and 3D preview
- Establish loading, error, and empty-state standards
- Build responsive layout and touch-friendly canvas interactions

### Phase 2: Persistent Product Experience
- Add user authentication
- Add saved artworks and resume flows
- Add autosave draft or explicit save state feedback
- Add a stable design system and reusable page patterns

### Phase 3: Operable Service Frontend
- Add admin pages for model status and job tracking
- Add instrumentation, release dashboards, and error monitoring
- Add environment-aware deployment workflows and quality gates

## Key Risks
- 2D canvas, mapping remap, and 3D preview can drift if state ownership is unclear
- Large texture assets can cause memory or performance issues on weaker devices
- Async processing requires strong user feedback or the product will feel broken
- Child-focused UX raises the quality bar for clarity, accessibility, and resilience

## Out Of Scope For Initial Frontend Release
- Real-time collaborative painting
- Payment or subscription flows
- Native mobile app
- Social feed or public community gallery
