# Deeping v0.1.0 Release Notes

Release date: 2026-05-06

## Summary
- First deployable release candidate for the Deeping 3D painting service.
- Supports public model browsing, 2D painting, 3D preview, save/reset, guest gallery, admin projection processing, and optional Blender-based projection reference generation.
- Backend and frontend are verified for local production build readiness.

## Included
- FastAPI backend with structured logging, request ids, stable error envelopes, health checks, local registry persistence, artwork ownership foundation, Cognito-compatible auth context, SQS worker foundation, and RDS migration foundation.
- React/Vite frontend with model browsing, studio painting flow, 3D preview, save/reset, gallery, auth callback foundation, admin model processing, renderer selection, and production instrumentation hooks.
- Blender projection path:
  - Safe default remains `trimesh`.
  - Admin can choose `renderer=blender`.
  - Blender output writes to the public `projection_diffuse_{axis}.png` contract.
  - Axis normalization aligns Blender GLB/GLTF renders with the existing `trimesh` projection convention.
- First deployment assets:
  - `backend_drawing/Dockerfile`
  - `backend_drawing`, `backend_book`, and `frontend` `.env.example`
  - root `VERSION`
  - this release note

## Deployment Default
- Frontend: build with `VITE_APP_VERSION=0.1.0`.
- Backend: run with `APP_VERSION=0.1.0`.
- Projection renderer: keep `PROJECTION_RENDERER=trimesh` for v0.1.0 production unless Blender is installed and validated in the backend/worker runtime.

## Known Limits
- Model/generated/user assets still use backend local static storage for this release candidate.
- S3/RDS/Cognito/SQS integrations are prepared but not fully switched on as the default runtime.
- Blender rendering requires Blender to be installed in the backend/worker runtime.
- Public sharing, payment, premium entitlements, moderation, and parent/child account flows remain future milestones.

## Verification
- Backend `py_compile`: passed.
- Backend unittest discovery: passed, 5 tests.
- Frontend `yarn typecheck`: passed.
- Frontend `yarn lint`: passed.
- Frontend `yarn test`: passed, 3 files / 6 tests.
- Frontend `yarn build`: passed and regenerated `frontend/dist`.
- Backend smoke checks:
  - `/health`: passed with `status=ok`, `service=deeping-backend`, `version=0.1.0`.
  - `/api/models`: passed with HTTP 200.
