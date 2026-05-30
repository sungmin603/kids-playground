# PRD

## Product Summary
- Product name: Kids Drawing 3D Painting Service
- Goal: let users paint on an easy 2D projection and immediately see the result on a 3D model
- Current stage: local FastAPI-based prototype
- Target stage: commercial-ready service with account system, persistent storage, admin operations, async processing, and deployable cloud architecture

## Problem
- Directly editing a 3D texture is too difficult for children, parents, and non-technical operators.
- The current prototype proves the core mapping flow, but it is still missing stability, persistence, permissions, and operational tooling required for production use.

## Target Users
- Primary: children using a simple painting experience
- Secondary: parents and teachers managing artwork sessions
- Operator: admin users who upload and manage 3D models and generated assets

## Core Value
- A child-friendly 2D painting interaction
- Immediate 3D feedback after save
- Reusable model pipeline for multiple target models
- A foundation that can grow into classroom, kiosk, and content-platform use cases

## Current Product Scope
- List available `.glb` and `.gltf` models from `algorithm/target_models/`
- Process a model into projection assets by axis
- Show a 2D projection and 3D viewer in the web UI
- Draw on the 2D canvas and remap the result to texture space
- Save the painted texture and apply it to the 3D preview
- Reset previously saved paint for a clean initial state

## Gaps To Reach Commercial Level
- No user accounts or role separation
- No database-backed project, artwork, or model metadata
- No job queue for long-running model processing
- No admin workflow for model onboarding and validation
- Limited observability, testing, and failure recovery
- Local-file based persistence only
- No production deployment, object storage, or CDN strategy yet

## Commercialization Goals

### Phase 1: Production-Ready Core
- Stabilize current processing and painting flow
- Introduce structured config, error handling, and automated tests
- Define model metadata and artwork persistence
- Prevent broken model states from reaching the UI

### Phase 2: Managed Service
- Add database-backed entities for model, projection set, artwork, and job status
- Add admin-only model upload and processing controls
- Move generated artifacts to object storage
- Introduce async workers for processing and save operations

### Phase 3: Operable Product
- Add authentication and role-based access control
- Add monitoring, audit logging, and alerting
- Add deployment pipeline for AWS
- Add quality gates for model ingestion and release operations

## Functional Requirements

### User Experience
- A user can browse available models by safe display name
- A user can open a clean painting session without stale paint from previous sessions
- A user can paint, erase, undo/redo, and save repeatedly
- A user can view the saved result in 3D without visible seam artifacts as much as possible
- A user can resume previously saved work when the product introduces persistent artworks

### Admin Experience
- An admin can register a new model package
- An admin can validate whether required GLTF sidecar files exist
- An admin can trigger projection processing and inspect job status
- An admin can deactivate broken or low-quality models without deleting raw files

### Platform Requirements
- The system must store metadata separately from generated files
- The system must support local development first and AWS deployment later
- Long-running projection work must move to background processing
- The system must expose enough logs and metrics to diagnose model failures quickly

## Non-Functional Requirements
- Reliability: failed model processing must not corrupt existing ready assets
- Performance: user-facing API responses should stay fast even while background jobs run
- Security: admin operations must require authentication and authorization
- Maintainability: domain logic, API logic, and algorithm code should remain separated
- Portability: local filesystem flow should migrate cleanly to S3-backed storage

## Success Metrics
- Model processing success rate
- Save-and-apply 3D reflection success rate
- Time from model upload to ready state
- Number of broken model packages caught before release
- Mean time to diagnose processing failures
- Seam/artifact complaint rate on saved paintings

## Release Priorities
1. Stabilize the current prototype and add tests
2. Introduce persistent domain entities and storage abstraction
3. Add admin workflow and background jobs
4. Add auth, observability, and AWS deployment
5. Add consumer-facing persistence, galleries, and sharing features

## Out Of Scope For The Next Iteration
- Real-time collaborative painting
- Multi-tenant billing
- Native mobile app
- Marketplace or payment features
