# ARCHITECTURE

## Current Runtime Structure

```text
core/
  config.py
  executor.py

schemas/
  models.py

services/
  model_service.py
  projection_service.py

routers/
  api_router.py
  models.py
  pages.py

algorithm/
  glb_projection.py
  js/
  target_models/

templates/
  index.html

main.py
```

## Current Responsibilities

### core
- app configuration
- shared runtime setup

### routers
- page routing
- model-related HTTP API endpoints

### services
- model discovery and asset URL assembly
- projection orchestration
- save/reset behavior for painted outputs

### schemas
- request and response models

### algorithm
- heavy projection logic
- frontend JavaScript assets
- local source models and generated outputs

## Current Request Flow
1. Client selects model and axis
2. `routers/models.py` receives the request
3. `services/projection_service.py` triggers or validates processing
4. `algorithm/glb_projection.py` generates assets
5. `services/model_service.py` builds URLs for the UI
6. Frontend JS loads the 2D projection and 3D model
7. Save requests are remapped and persisted as painted texture assets

## 현재 파일 입출력 및 산출물 계약

이 섹션은 현재 로컬 파일 기반 구조에서 어떤 파일이 입력이고, 어떤 파일이 중간 산출물이며, 어떤 파일이 최종 결과물인지 정리합니다. `algorithm/glb_projection.py`, `services/model_service.py`, frontend painting 흐름이 바뀌면 이 섹션도 같이 갱신해야 합니다.

### 원본 모델 패키지

처리 전 원본 모델 파일은 `backend_drawing/algorithm/target_models/` 바로 아래에 둡니다.

```text
backend_drawing/algorithm/target_models/
  <model_name>.glb
  <model_name>.gltf
  <model_name>.bin
  <texture>.png | <texture>.jpg | <texture>.jpeg
```

| 파일 | 역할 | 사용처 | 비고 |
| --- | --- | --- | --- |
| `<model_name>.glb` | binary glTF 원본 모델입니다. mesh, material, UV, texture가 하나의 파일 안에 포함될 수 있습니다. | `POST /api/models/process`, `algorithm/glb_projection.py`, 3D viewer | sidecar 누락 위험이 적어서 가능하면 가장 안정적인 형식입니다. |
| `<model_name>.gltf` | JSON 형태의 glTF 원본 모델입니다. 외부 `.bin`이나 이미지 texture를 참조할 수 있습니다. | `POST /api/models/process`, `algorithm/glb_projection.py`, 3D viewer | 참조하는 `.bin`, texture 파일이 같은 패키지에 있어야 합니다. |
| `<model_name>.bin` | `.gltf`가 참조하는 binary geometry/material buffer입니다. | glTF loader, projection processing, 3D preview | `.gltf` 패키지에서 필요합니다. 누락되면 모델 패키지가 정상 처리되지 않습니다. |
| `<texture>.png/.jpg/.jpeg` | `.gltf` 또는 material이 참조하는 외부 texture 이미지입니다. | glTF loader, diffuse texture 추출 | painting 기준에서는 base color/diffuse texture가 가장 중요합니다. specular/roughness 같은 다른 map은 최종 paint target이 아닙니다. |

### 처리된 모델 디렉토리

projection 처리가 끝나면 모델별 디렉토리가 생성됩니다.

```text
backend_drawing/algorithm/target_models/<model_name>/
```

보통 `<model_name>`은 원본 파일의 stem입니다. 예를 들어 `Cat.glb`를 처리하면 `Cat/` 디렉토리가 생성됩니다.

### 처리 디렉토리로 복사되는 원본 관련 파일

| 파일 | 역할 | 사용처 | 비고 |
| --- | --- | --- | --- |
| `<model_name>.glb` | 브라우저 3D viewer가 로드할 모델 파일입니다. | `GET /api/models/{name}`, frontend 3D viewer | `.glb` 원본이면 보통 이 파일 하나만 복사됩니다. |
| `<model_name>.gltf` | 브라우저 3D viewer가 로드할 glTF 모델 파일입니다. | `GET /api/models/{name}`, frontend 3D viewer | `.gltf` 원본이면 sidecar 파일도 함께 있어야 합니다. |
| `<model_name>.bin` | 복사된 `.gltf`가 참조하는 binary buffer입니다. | browser glTF loader | `.gltf`가 참조하는 경로와 일치해야 합니다. |
| `<texture files>` | `.gltf`가 참조하는 texture sidecar 파일입니다. | browser glTF loader, material 표시 | `.gltf` 내부 참조 경로와 맞아야 합니다. |

### Projection 처리 산출물

아래 파일들은 `algorithm/glb_projection.py`의 `run_projection(model_path, axis)`가 생성합니다.

| 파일 | 역할 | 사용처 | 비고 |
| --- | --- | --- | --- |
| `diffuse_origin.png` | 원본 모델에서 추출한 base/diffuse texture 또는 fallback texture입니다. paint 결과를 texture 좌표계로 저장할 때 기준이 됩니다. | frontend paint export, backend seam 확장 처리, 3D viewer fallback texture | 중요한 기준 파일입니다. 최종 paint는 결국 이 texture 좌표계에 맞춰 저장됩니다. |
| `projection_{axis}.png` | 선택한 axis 기준으로 3D 모델을 2D로 투영한 단순 projection/outline 이미지입니다. | frontend paint background 또는 reference fallback | 사용자용 가이드 이미지입니다. 최종 3D texture가 아닙니다. |
| `projection_diffuse_{axis}.png` | 원본 diffuse/base texture 색을 2D projection 위에 반영한 이미지입니다. | frontend 모델 카드, paint background/reference image | 아이들이 보고 칠하기 가장 쉬운 사용자용 참고 이미지입니다. |
| `projmap_{axis}.png` | projection pixel을 texture pixel 좌표로 되돌리기 위한 encoded map입니다. alpha는 모델 내부 coverage를 의미합니다. | frontend paint mask, fallback remap logic | 사용자에게 보여주는 이미지가 아니라 remap용 내부 파일입니다. |
| `projection_mapping_{axis}.json` | projection pixel과 texture texel 사이의 상세 매핑 데이터입니다. | frontend paint export/remap logic | 가능하면 이 JSON을 우선 사용합니다. 한 projection pixel이 여러 texel에 대응되는 경우를 표현할 수 있습니다. |
| `mapping_{axis}.json` | 해당 axis 처리 결과의 metadata index입니다. 생성된 파일명, image size, texture size, model file, symmetry 정보, timestamp 등을 담습니다. | `services/model_service.py`, `GET /api/models/{name}` | backend는 이 파일을 읽어서 frontend에 넘길 URL을 조립합니다. 이 파일이 없으면 해당 axis는 ready로 보기 어렵습니다. |

`{axis}`는 다음 중 하나입니다.

- `front`
- `side`
- `top`

예시는 다음과 같습니다.

```text
projection_front.png
projection_diffuse_front.png
projmap_front.png
projection_mapping_front.json
mapping_front.json
```

### 사용자 Paint 저장 산출물

아래 파일들은 projection 처리 단계에서 만들어지는 것이 아니라 save/reset API에서 생성되거나 삭제됩니다.

| 파일 | 역할 | 생성 주체 | 사용처 | 비고 |
| --- | --- | --- | --- | --- |
| `painted_{axis}.png` | 사용자의 채색이 texture/UV 좌표계로 remap된 최종 painted texture입니다. | `POST /api/models/{name}/save_paint` | 3D viewer texture override | 3D 모델에 최종 반영되는 결과 파일입니다. |
| `canvas_state_{axis}.png` | 2D projection/canvas 좌표계에서의 raw drawing layer snapshot입니다. | `POST /api/models/{name}/save_paint` 요청에 `canvas_state`가 포함될 때 | 선택적 resume/edit flow | 최종 3D texture가 아닙니다. 2D paint 화면을 다시 복원하기 위한 파일입니다. |

`POST /api/models/{name}/reset_paint`는 아래 파일들을 삭제합니다.

```text
painted_{axis}.png
canvas_state_{axis}.png
```

### 최종 결과 파일

저장 후 3D viewer가 최종적으로 사용해야 하는 파일은 다음입니다.

```text
backend_drawing/algorithm/target_models/<model_name>/painted_{axis}.png
```

이 파일은 사용자의 2D 채색 결과가 texture 좌표계로 변환된 결과입니다. frontend는 이 파일을 3D 모델의 texture로 적용해서 최종 채색 결과를 보여줍니다.

### 전체 파일 흐름 요약

```text
1. 원본 모델 패키지 준비
   target_models/<model_name>.glb
   또는
   target_models/<model_name>.gltf + .bin + textures

2. Projection 처리
   POST /api/models/process
     -> algorithm/glb_projection.py
     -> target_models/<model_name>/diffuse_origin.png
     -> target_models/<model_name>/projection_{axis}.png
     -> target_models/<model_name>/projection_diffuse_{axis}.png
     -> target_models/<model_name>/projmap_{axis}.png
     -> target_models/<model_name>/projection_mapping_{axis}.json
     -> target_models/<model_name>/mapping_{axis}.json

3. Frontend painting
   사용자는 projection/reference 이미지를 보고 2D canvas에 그림을 그립니다.
   frontend는 projmap/projection_mapping을 사용해 2D stroke를 texture 좌표계로 변환합니다.

4. 저장
   POST /api/models/{name}/save_paint
     -> target_models/<model_name>/painted_{axis}.png
     -> target_models/<model_name>/canvas_state_{axis}.png

5. 3D preview
   3D viewer는 복사된 모델 파일을 로드합니다.
   painted_{axis}.png가 있으면 이 파일을 texture로 적용해 채색된 3D 모델을 보여줍니다.
```

### 헷갈리기 쉬운 구분

- `projection_{axis}.png`와 `projection_diffuse_{axis}.png`는 사용자가 보는 2D 가이드 이미지입니다. 최종 3D texture가 아닙니다.
- `projmap_{axis}.png`와 `projection_mapping_{axis}.json`은 remap용 내부 파일입니다. 사용자에게 보여주기 위한 이미지가 아닙니다.
- `canvas_state_{axis}.png`는 2D drawing canvas 복원용 파일입니다. 3D에 직접 입히는 결과물이 아닙니다.
- `painted_{axis}.png`가 최종 3D 모델에 반영되는 texture 결과물입니다.
- `mapping_{axis}.json`은 backend가 해당 axis의 생성 파일들을 찾기 위한 metadata index입니다.
## Current Technical Limits
- API, orchestration, storage, and long-running processing still live in one runtime
- Generated files are used directly as both storage and state tracking
- There is no database for metadata or lifecycle state
- There is no job queue, worker isolation, or retry strategy
- There is no admin-only ingestion path

## Target Production Architecture

```text
Client Web UI
  -> FastAPI API
     -> PostgreSQL
     -> Redis or SQS-backed job dispatch
     -> S3-compatible object storage
     -> Worker service for projection jobs
     -> CloudWatch / logging / metrics
     -> CDN for public static asset delivery
```

## Target Logical Components

### 1. API Service
- Handles authentication, authorization, metadata CRUD, artwork operations, and job submission
- Returns stable identifiers and signed/public URLs for required assets

### 2. Worker Service
- Runs model validation, projection generation, artifact extraction, seam post-processing, and asset publishing
- Operates independently from API response time requirements

### 3. Metadata Store
- PostgreSQL stores:
  - model registry
  - asset registry
  - artwork registry
  - job state
  - audit events

### 4. Object Storage
- S3 stores:
  - source model packages
  - processed projection artifacts
  - painted textures
  - canvas snapshots

### 5. Admin Surface
- Admin API or admin page for:
  - onboarding model packages
  - validation checks
  - processing control
  - activation/deactivation

## Recommended Internal Module Direction

### core
- environment config
- storage adapter factory
- auth utilities
- logging and tracing helpers

### routers
- split into:
  - public model routes
  - artwork routes
  - admin model routes
  - job routes

### services
- split responsibilities into:
  - `model_catalog_service`
  - `model_asset_service`
  - `artwork_service`
  - `processing_job_service`
  - `storage_service`
  - `projection_service`

### schemas
- add schemas for:
  - admin requests
  - artwork lifecycle
  - job status
  - error envelope

### algorithm
- keep pure projection logic isolated
- avoid mixing HTTP concerns into algorithm code
- prepare for worker-side invocation only

## State Model Recommendation

### Model Status
- `draft`
- `validating`
- `validated`
- `processing`
- `ready`
- `failed`
- `inactive`

### Artwork Status
- `draft`
- `saved`
- `published`
- `archived`

### Job Status
- `queued`
- `running`
- `succeeded`
- `failed`
- `cancelled`

## Migration Plan

### Step 1
- Keep the current local-file structure
- Introduce a metadata layer and storage abstraction without changing the UI flow too much

### Step 2
- Move processing to background jobs
- Replace synchronous `/process` expectations with job submission and readiness polling

### Step 3
- Move source and generated assets to S3
- Keep local storage only for local development

### Step 4
- Add auth, admin console, and rollout controls

## Deployment Direction

### Local Development
- FastAPI app
- local filesystem
- SQLite or local PostgreSQL
- optional local worker

### AWS Target
- API: ECS or EC2-hosted FastAPI
- Worker: separate ECS service or EC2 worker
- DB: RDS PostgreSQL
- Storage: S3
- Queue: SQS
- CDN/static delivery: CloudFront
- Observability: CloudWatch logs, metrics, alarms

## Design Principles
- Keep projection code deterministic and isolated
- Do not let generated files act as the only source of truth
- Prefer explicit model status over implicit file existence checks
- Separate user-facing latency-sensitive work from long-running processing


