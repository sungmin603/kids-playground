# TASK — Kids Book Backend 상용 서비스화 로드맵

> 최종 수정: 2026-05-06  
> 목표: POC 수준의 LLM 동화 생성 백엔드를 현재 Deeping backend/frontend와 같은 상용 서비스 준비 수준으로 단계적으로 끌어올린다.  
> 문서 수정 원칙: `PRD.md`, `SPEC.md`, `ARCHITECTURE.md`는 사용자가 명시적으로 요청할 때만 수정한다.

## Current Progress Snapshot
- Status: POC 이후 상용화 계획 재정렬 단계.
- 현재 확인된 코드 기반:
  - FastAPI app: `main.py`
  - API: `POST /story/generate`, `GET /story/options`, `GET /health`, `GET /ready`
  - 5단계 StoryPipeline: Planner -> Structurer -> Writer -> Adapter -> Reviewer
  - LLM provider adapter: Anthropic, OpenAI, Gemini, mock fallback
  - 설정: `.env`, `config/llm_profiles.yaml`, `config/story_element_hints.yaml`
  - 안전: keyword 기반 content filter
  - 비용: token/cost tracker file log
  - 테스트: pytest 기반 parser, service, integration, token tracker, story hints 테스트
- 현재 Deeping v0.1.0 수준과 비교한 차이:
  - release version/env contract 정리가 아직 약함
  - Dockerfile/.dockerignore/release checklist가 아직 없음
  - structured JSON logging, stable error envelope, request correlation이 충분히 제품화되지 않음
  - DB/RDS, queue worker, auth/Cognito, story ownership는 계획 단계
  - frontend가 아직 없거나 별도 서비스로 분리되어 있어, API-first release contract가 중요함

## v0.1.0 First Deployable Backend Candidate
- 목표:
  - 실제 LLM key 없이 mock mode로도 staging 배포와 smoke test가 가능한 1차 backend release candidate를 만든다.
  - provider key가 있을 때는 제한된 quota 안에서 실제 story generation smoke test를 돌릴 수 있게 한다.
- 완료 기준:
  - `APP_VERSION=0.1.0`이 health/openapi/log에 반영된다.
  - `.env.example`이 production/staging/local 기준으로 최신화된다.
  - `Dockerfile`, `.dockerignore`, release checklist가 준비된다.
  - `pytest` 전체 통과.
  - `python -m py_compile` 또는 동등한 import smoke 통과.
  - `/health`, `/ready`, `/story/options`, mock `POST /story/generate` smoke 통과.
  - provider key 누락 시 명확한 mock/fail 정책이 적용된다.

## Implemented POC Baseline
- [x] 프로젝트 기본 구조 생성
- [x] 5단계 StoryPipeline 구성
- [x] 콘텐츠 안전 필터 구현
- [x] 토큰 사용량 및 비용 로그 구현
- [x] Reviewer 재시도 로직 구현
- [x] Anthropic/OpenAI/Gemini provider adapter 추가
- [x] `.env` + YAML 기반 LLM 설정 분리
- [x] `moral` 카테고리 및 유사어 정규화
- [x] story element 예시 데이터 외부 파일 분리
- [x] LLM JSON 출력 파싱/검증 계층 추가
- [x] health/readiness endpoint 및 request middleware 추가
- [x] Swagger/OpenAPI request example 노출
- [x] 통합 테스트 및 파서 테스트 추가

## P0 — Release Baseline And Repository Hygiene
- [ ] 현재 Git 인덱스에서 `venv`, `.env`, `__pycache__`, 로그 파일 제거 여부 확인
- [ ] `.gitignore`가 `venv/`, `.env`, `logs/*.log`, `__pycache__/`, `.pytest_cache/`를 확실히 제외하는지 점검
- [ ] `.env.example` 최신화:
  - `APP_ENV`
  - `APP_VERSION`
  - `LLM_PROFILE_NAME`
  - provider key/base URL
  - mock fallback policy
  - token log path
  - cost exchange rate
  - future DB/Redis/queue/auth env
- [ ] README에 local run, mock mode, provider mode, pytest, release smoke 명령 작성
- [ ] FastAPI app version을 env 기반으로 전환
- [ ] `/health` 응답에 `service`, `version`, `environment` 추가
- [ ] `/ready`가 config/provider/mock mode 상태를 더 명확히 반환하도록 정리
- [ ] Dockerfile과 `.dockerignore` 추가
- [ ] v0.1.0 release notes/checklist 작성
- [ ] ruff/black 또는 동등한 lint/format 도입 여부 결정
- 완료 기준: 새 개발자가 30분 내 local mock 실행, 테스트, Docker image build 준비 상태를 확인할 수 있다.

## P1 — API Contract And Error Stability
- [ ] stable error envelope 도입:
  - `status`
  - `code`
  - `message`
  - `request_id`
  - `details`
- [ ] request middleware를 structured logging과 correlation 중심으로 정리
- [ ] `X-Request-ID` propagation test 추가
- [ ] validation error, safety rejection, provider failure, parser failure의 error code 표준화
- [ ] OpenAPI example을 mock-friendly production contract로 갱신
- [ ] API backward compatibility 규칙 문서화
- 완료 기준: frontend 또는 외부 client가 실패 유형을 안정적으로 구분할 수 있다.

## P2 — Generation Quality And Structured Output
- [ ] agent별 Pydantic schema 세분화
- [ ] JSON mode/function calling 우선 적용 가능 provider부터 도입
- [ ] LLM parser repair 전략을 제한적으로 도입하고 repair 횟수/사유 기록
- [ ] Reviewer issue를 Writer/Adapter 재시도 hint로 전달
- [ ] prompt template versioning 적용
- [ ] golden prompt regression set 작성
- [ ] 대표 입력 30개 mock/real provider regression 기준 정의
- 완료 기준: schema 실패율, repair 사용률, reviewer retry율을 request/job 단위로 추적할 수 있다.

## P3 — Child Safety Policy Engine
- [ ] safety taxonomy 정의:
  - 성적 내용
  - 자해/위험 행동
  - 과도한 폭력/공포
  - 혐오/차별
  - 개인정보 유도
  - 의료/법률 조언
  - 저작권 캐릭터 직접 모방
- [ ] 입력 사전 검사, 생성 후 검사, 공유/승인 전 검사를 분리
- [ ] 금칙어/주의어를 YAML 또는 DB 관리 대상으로 이전
- [ ] 연령대별 표현 강도 기준 작성
- [ ] safety decision에 `policy_version`, `decision`, `reason_code`, `review_required` 기록
- [ ] 안전 테스트 케이스 100개 이상 구축
- 완료 기준: 허용/차단/보호자 확인/운영자 검토 판단이 재현 가능하다.

## P4 — Persistence Foundation
- [ ] PostgreSQL, SQLAlchemy, Alembic 도입
- [ ] 초기 schema 작성:
  - `users`
  - `roles`
  - `child_profiles`
  - `stories`
  - `story_versions`
  - `story_pages`
  - `generation_jobs`
  - `moderation_events`
  - `usage_ledger`
  - `share_links`
  - `audit_logs`
- [ ] Repository 계층 추가
- [ ] story 생성 결과 저장과 조회 API 추가
- [ ] soft delete, audit timestamp, owner scoping 적용
- [ ] local JSON/file fallback이 필요하면 명시적 dev-only로 제한
- 완료 기준: 생성 결과가 영속 저장되고, 소유자 기준 story list/detail 조회가 가능하다.

## P5 — Async Generation Jobs
- [ ] Redis/RQ, Celery, SQS worker 중 1차 broker 전략 결정
- [ ] 긴 생성 요청을 queue worker로 분리
- [ ] `POST /stories` 또는 현 `POST /story/generate`의 async option 설계
- [ ] job status API 추가
- [ ] idempotency key 처리
- [ ] retry/backoff/dead-letter 정책 작성
- [ ] worker 로그에 `job_id`, `story_id`, `provider`, `agent`, `prompt_version` 기록
- 완료 기준: API 서버와 worker 재시작 상황에서도 job 상태가 일관된다.

## P6 — Auth, Roles, Guardian And Child Profiles
- [ ] Cognito 또는 자체 auth 전략 결정
- [ ] guest/member/guardian/admin 역할 구분
- [ ] 보호자 계정과 아이 프로필 CRUD
- [ ] 아이별 선호 주제, 민감 주제, 읽기 수준 저장
- [ ] 보호자 승인 상태 모델링
- [ ] story ownership enforcement 적용
- [ ] 개인정보 마스킹과 삭제 요청 기반 설계
- 완료 기준: 프로필 기반 맞춤 생성이 가능하고 타 사용자 데이터 접근이 차단된다.

## P7 — Editing, Regeneration And Story Library
- [ ] story list/detail API 추가
- [ ] 페이지 단위 수정 API
- [ ] 페이지 단위 재생성 API
- [ ] 전체 동화 tone/moral 변경 재생성
- [ ] StoryVersion diff와 rollback
- [ ] 즐겨찾기, archive, soft delete
- [ ] 보호자 승인 전/후 상태 전이
- 완료 기준: 사용자가 생성 결과를 버리지 않고 원하는 수준까지 다듬고 보관할 수 있다.

## P8 — Usage, Quota, Billing And Cost Controls
- [ ] UsageLedger를 file log에서 DB 기반으로 이전
- [ ] provider/agent별 token, cost, latency, retry 기록
- [ ] guest/member/premium plan별 월간 생성 한도
- [ ] 요청당 예상 비용 사전 계산
- [ ] provider budget circuit breaker
- [ ] 월 예산 초과 알림과 admin dashboard data model 작성
- 완료 기준: 무료/유료 플랜별 quota가 동작하고 월 비용을 추적할 수 있다.

## P9 — Admin, Moderation And Operations
- [ ] 관리자 RBAC
- [ ] 생성 실패, 신고, 안전 차단 조회 API
- [ ] 금칙어/추천 프롬프트/스토리 옵션 관리 API
- [ ] 운영자 재검토와 조치 기록
- [ ] audit log 조회
- [ ] prompt/profile/provider config 변경 audit
- 완료 기준: 코드 배포 없이 주요 콘텐츠 정책과 신고 대응을 운영할 수 있다.

## P10 — Deployment, Observability And Security
- [ ] Dockerfile/Compose 운영 수준 정리
- [ ] staging/prod 환경 설정 분리
- [ ] structured JSON logging, metrics, tracing 도입
- [ ] DB/Redis/provider readiness 점검
- [ ] rate limit, CORS, security headers, secret manager 적용
- [ ] backup/restore와 migration rollback runbook 작성
- [ ] AWS 배포 기준 정리:
  - ECS Fargate API
  - ECS/Fargate 또는 scheduled worker
  - RDS PostgreSQL
  - Redis 또는 SQS
  - CloudWatch logs/alarms
  - Secrets Manager 또는 SSM Parameter Store
- 완료 기준: staging에 반복 배포 가능하고 장애 원인을 request_id/job_id/provider 단위로 추적할 수 있다.

## P11 — Product Expansion
- [ ] 삽화 생성 provider 연동과 이미지 안전 검수
- [ ] PDF/ePub export
- [ ] TTS 오디오북 생성
- [ ] 다국어 생성/번역
- [ ] 아이 관심사 기반 추천 이야기
- [ ] 교육 리포트와 보호자 코멘트
- [ ] A/B 테스트와 prompt experiment framework
- [ ] 품질/안전 human review sampling
- 완료 기준: 단순 텍스트 생성 API를 넘어 반복 사용 가능한 가족용 창작 서비스가 된다.

## Recommended Execution Order
1. P0~P1: release baseline, API contract, error/logging 안정화
2. P2~P3: 생성 품질과 아동 안전성을 먼저 고정
3. P4~P7: DB, async job, auth/profile, story library로 제품 핵심 흐름 구축
4. P8~P10: quota/cost/admin/deployment/observability로 상용 운영 준비
5. P11: 삽화, export, TTS, 다국어 등 확장 기능 순차 출시

## Immediate Next Actions
- [ ] `APP_VERSION` 기반 FastAPI version/health contract 적용
- [ ] Dockerfile, `.dockerignore`, release checklist 작성
- [ ] `.env.example`을 v0.1.0 deploy 기준으로 확장
- [ ] request/error logging contract를 Deeping backend 수준으로 정리
- [ ] pytest 전체 실행 결과 기록
- [ ] mock mode `POST /story/generate` smoke test 작성
- [ ] PRD/SPEC/ARCHITECTURE 변경 필요 여부는 별도 요청 전까지 보류
