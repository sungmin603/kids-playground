# SPEC

## Purpose
- This document defines the current backend behavior and the target technical scope required to evolve it into a commercial-grade service.
- The service converts a 3D model into 2D projection assets, lets the user paint on the 2D view, remaps the painting to texture space, and previews the result on the 3D model.

## Core Rules
- Do not install packages directly with `pip install`; update `requirements.txt` instead.
- Source models and generated assets currently live under `algorithm/target_models/`.
- Supported source formats are `.glb` and `.gltf`.
- For `.gltf`, all referenced `.bin` and image files must exist alongside the model package.

## Current Top-Level Structure

```text
.ai/
algorithm/
core/
routers/
schemas/
services/
templates/
main.py
README
requirements.txt
setup.bat
```

## Current Asset Structure

```text
algorithm/
  glb_projection.py
  js/
  target_models/
    <source>.glb | <source>.gltf
    <model_name>/
      diffuse_origin.png
      projection_{axis}.png
      projection_diffuse_{axis}.png
      projmap_{axis}.png
      projection_mapping_{axis}.json
      mapping_{axis}.json
      painted_{axis}.png
      canvas_state_{axis}.png
```

## 각 생성 파일의 역할

  - diffuse_origin.png: 원본 diffuse 텍스처 추출본입니다. 저장 시 seam 보정 기준 이미지로도 사용됩니다.
  - projection_{axis}.png: 3D를 2D로 투영한 기본 projection 이미지입니다. 구조나 경계가 잘 보이는 가이드 성격입니다.
  - projection_diffuse_{axis}.png: 원본 텍스처 색이 반영된 projection 참조 이미지입니다. 사용자가 보기 쉬운 시각 참조용입니다.
  - projmap_{axis}.png: 2D projection 좌표를 texture 좌표로 되돌리는 remap 기준 이미지입니다. 사용자에게 직접 보여주는 용도보다 내부 remap용입니다.
  - projection_mapping_{axis}.json: projection 픽셀과 texture/UV 매핑 관계를 담은 핵심 JSON입니다. 2D 낙서를 3D texture로 바꿀 때 사용됩니다.
  - mapping_{axis}.json: 보조 매핑 정보입니다. 대칭 UV나 추가 후처리용 메타데이터 성격이 강하고, 현재 핵심 live remap 기준은 아닙니다.
  - canvas_state_{axis}.png: 사용자가 2D에서 그린 상태 자체를 저장한 스냅샷입니다. 다시 2D 화면에 복원할 때 사용됩니다.
  - painted_{axis}.png: 사용자의 낙서를 실제 texture 공간으로 remap한 결과입니다. 3D 모델에 최종 반영되는 파일입니다.

## 실제 사용 흐름

      1. 원본 모델 패키지를 backend_drawing/algorithm/target_models/ 에 둡니다.
      2. 모델 처리 API가 원본 모델을 읽고 glb_projection.py 로 projection 관련 산출물을 만듭니다.
      3. 생성 결과는 backend_drawing/algorithm/target_models/<model_name>/ 하위에 저장됩니다.
      4. 모델 로드 API는 이 폴더의 파일 경로를 조합해서 프론트엔드에 URL 형태로 내려줍니다.
      5. 프론트엔드는 projection_{axis}.png 또는 projection_diffuse_{axis}.png 를 보고 2D 작업 화면을 구성합니다.
      6. 프론트엔드는 projmap_{axis}.png 와 projection_mapping_{axis}.json 을 사용해 사용자의 2D 낙서를 texture 좌표로 remap합니다.
      7. 저장 API는 remap 결과를 painted_{axis}.png 로 저장합니다.
      8. 3D 뷰어는 저장된 painted_{axis}.png 를 텍스처로 다시 읽어 모델에 입힙니다.

## 중요한 구분

  - projection_{axis}.png 는 3D에 직접 입히는 파일이 아닙니다.
  - 실제 3D 반영의 핵심 기준은 projmap_{axis}.png 와 projection_mapping_{axis}.json 입니다.
  - 실제 3D에 입혀지는 최종 결과물은 painted_{axis}.png 입니다.
  - 2D 화면 복원용 저장본은 canvas_state_{axis}.png 입니다.


## Current Functional Scope

### 1. Model Listing
- The backend scans `algorithm/target_models/` for available `.glb` and `.gltf` source models.
- The model stem is used as the project key.

### 2. Projection Processing
- `POST /api/models/process` triggers projection generation.
- `algorithm/glb_projection.py` extracts diffuse texture data, loads mesh and UV data, rasterizes by axis, and emits the projection artifacts.
- Supported axes:
  - `front`
  - `side`
  - `top`

### 3. Project Load
- `GET /api/models/{name}?axis=<axis>` returns URLs and metadata for the processed assets.
- The UI uses these URLs to show the reference image, projection image, mapping assets, and 3D model path.

### 4. Paint Save
- The frontend remaps user drawing from projection space to texture space.
- `POST /api/models/{name}/save_paint` stores `painted_{axis}.png` and `canvas_state_{axis}.png`.
- The backend applies seam-filling expansion to reduce visible mesh cracks after save.

### 5. Paint Reset
- `POST /api/models/{name}/reset_paint` removes saved painted artifacts for the selected axis.
- The UI then reopens the model using the original texture state.

## Important Mapping Rule
- `projection_{axis}.png` is a visual reference image for the user.
- Actual 3D remapping is based on:
  - `projmap_{axis}.png`
  - `projection_mapping_{axis}.json`

## Current API Surface
- `GET /api/models`
- `GET /api/models/{name}`
- `POST /api/models/process`
- `POST /api/models/{name}/save_paint`
- `POST /api/models/{name}/reset_paint`

## Commercial-Grade Target Scope

### Domain Entities To Add
- `Model`
  - id
  - slug
  - display_name
  - source_type
  - source_path
  - status
  - active
  - created_at
  - updated_at
- `ModelAsset`
  - model_id
  - axis
  - asset_type
  - storage_path
  - checksum
  - width
  - height
- `Artwork`
  - id
  - user_id
  - model_id
  - axis
  - status
  - painted_texture_path
  - canvas_state_path
  - created_at
  - updated_at
- `ProcessingJob`
  - id
  - model_id
  - job_type
  - status
  - error_code
  - error_message
  - started_at
  - finished_at

### Storage Abstraction
- Replace direct file-path assumptions in services with a storage layer.
- Phase 1: local filesystem adapter
- Phase 2: S3 adapter for source models and generated assets

### Model Onboarding Specification
- Admin uploads or registers a source model package
- Backend validates:
  - allowed extension
  - file existence
  - GLTF sidecar completeness
  - readable mesh and UV data
  - extractable diffuse/base color texture
- Validation result is stored before the model is marked available

### Job Execution Specification
- Projection processing becomes asynchronous
- API returns a job id immediately
- Client polls job status or uses server-sent updates later
- The system only exposes a model as ready when every required asset is generated

### Access Control
- Anonymous users may be allowed to try demo models in early releases
- Authenticated users own their artworks
- Admin users manage model ingestion, processing, and release visibility

### Persistence Requirements
- Model metadata, asset metadata, job status, and artwork metadata must move into a database
- Files remain in object storage or local storage depending on environment
- UI state should not rely on hidden assumptions about leftover files

### Validation Requirements
- A model cannot become `ready` unless required assets exist for all enabled axes
- Saving paint must validate:
  - target model exists
  - target axis is ready
  - incoming image dimensions match expected texture dimensions
  - mapping data exists

### Error Contract
- Distinguish between:
  - `not_found`
  - `invalid_model_package`
  - `processing_in_progress`
  - `processing_failed`
  - `asset_missing`
  - `save_failed`
- Return stable error codes for UI and operational diagnosis

## Recommended Next API Expansion
- `POST /api/admin/models`
- `POST /api/admin/models/{id}/validate`
- `POST /api/admin/models/{id}/process`
- `GET /api/admin/jobs/{id}`
- `POST /api/artworks`
- `GET /api/artworks/{id}`
- `PATCH /api/artworks/{id}`
- `POST /api/artworks/{id}/publish`

## Non-Functional Targets
- Testable service layer with isolated unit tests
- Idempotent processing and save operations
- Clear retry behavior for background jobs
- Structured logging with request id and model id
- Deployment compatibility with AWS services
