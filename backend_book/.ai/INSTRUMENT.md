# INSTRUMENT — Kids Book Backend 개발 운영 지침

> 최종 수정: 2026-05-06  
> 목적: 아동 대상 LLM 동화 생성 백엔드를 상용 서비스 품질로 개발하기 위한 구현 기준  
> 문서 수정 원칙: 사용자가 명시적으로 요청하지 않으면 `PRD.md`, `SPEC.md`, `ARCHITECTURE.md`는 수정하지 않는다. 일반 작업에서는 `TASK.md`, `INSTRUMENT.md`, README, release 문서만 갱신한다.

## 1. Product And Safety First
- 이 서비스는 아동 대상 콘텐츠 생성 서비스다. 기능 완성보다 안전성, 개인정보 보호, 보호자 통제, 비용 통제가 우선이다.
- 모호한 입력이나 생성 결과는 허용보다 보수적으로 처리한다:
  - 차단
  - 보호자 확인 필요
  - 운영자 검토 필요
  - mock/fallback 결과로 제한
- 아이 이름, 민감 주제, 보호자 메모, 생성 원문은 로그에 그대로 남기지 않는다.
- 보호자 승인 전 생성 결과는 외부 공유 가능한 콘텐츠로 취급하지 않는다.

## 2. Architecture Rules
- FastAPI, async 함수, Pydantic v2 스타일을 유지한다.
- 기존 계층 책임을 지킨다:
  - Router: HTTP 입출력, 인증, 요청 검증
  - Service: use case 조합과 트랜잭션 경계
  - Pipeline: LLM 생성 orchestration
  - Agent: Planner, Structurer, Writer, Adapter, Reviewer 단위 책임
  - Engine: LLM provider adapter
  - Policy: safety, age-fit, cost, quota 판단
  - Repository: DB 접근
- 라우터에서 직접 provider, file log, DB query를 호출하지 않는다.
- 기존 API 응답 필드는 삭제하거나 rename하지 않는다. 변경이 필요하면 호환 필드 또는 versioned API를 둔다.

## 3. Configuration And Secrets
- 설정값, 프롬프트, 정책값은 코드에 하드코딩하지 않는다.
- provider/model/temperature/max token/pricing은 `config/*.yaml` 또는 DB 관리 테이블로 분리한다.
- secret은 `.env` local 개발에만 허용하고, production은 Secrets Manager 또는 SSM Parameter Store를 기준으로 한다.
- `.env.example`은 실제 secret 없이 항상 최신 상태를 유지한다.
- provider key가 없을 때 동작은 명확해야 한다:
  - local/staging smoke는 mock fallback 허용
  - production은 정책에 따라 fail-fast 또는 제한된 mock 비활성 모드 사용

## 4. LLM Pipeline Rules
- 기본 파이프라인 순서는 Planner -> Structurer -> Writer -> Adapter -> Reviewer다.
- LLM 호출은 반드시 `app/engines/llm.py` 또는 확장된 provider adapter를 통해 수행한다.
- agent별 입력/출력은 Pydantic schema로 검증한다.
- JSON mode/function calling을 지원하는 provider는 우선 사용한다.
- parser repair는 제한적으로만 허용하고 다음 메타데이터를 남긴다:
  - `repair_used`
  - `repair_count`
  - `repair_reason`
  - `raw_parse_error`
- Reviewer가 발견한 issue는 재시도 hint로 전달하되, agent별/요청별 retry 상한을 둔다.
- 모든 생성 결과에는 최소한 다음 metadata가 필요하다:
  - `prompt_version`
  - `model`
  - `provider`
  - `agent`
  - `token_input`
  - `token_output`
  - `cost_estimate`
  - `safety_policy_version`
  - `fallback_used`

## 5. Safety Policy Implementation
- 키워드 필터만으로 안전하다고 판단하지 않는다.
- 안전성은 최소 3계층으로 처리한다:
  - 입력 사전 검사
  - 생성 후 리뷰
  - 공유/승인 전 검사
- 정책 결과는 사람이 해석 가능한 reason과 시스템용 code를 분리한다.
- 보호자 설정의 `avoid_topics`는 시스템 정책보다 낮은 우선순위지만 생성 프롬프트에는 강하게 반영한다.
- 저작권 캐릭터 직접 모방, 의료/심리 상담, 위험 행동 모방, 개인정보 유도는 별도 reason code를 둔다.
- safety test fixture를 추가할 때는 허용/차단/검토 기대값을 함께 적는다.

## 6. API Contract And Errors
- 모든 응답은 request correlation이 가능해야 한다.
- 필수 response header:
  - `X-Request-ID`
- 권장 request header:
  - `X-Request-ID`
  - `X-Guest-Session-ID`
  - 인증 도입 후 `Authorization`
- error envelope는 안정적으로 유지한다:
  - `status`
  - `code`
  - `message`
  - `request_id`
  - `details`
- 사용자 메시지는 내부 provider/parser/safety 상세 원인을 그대로 노출하지 않는다.
- API contract 변경 시 tests와 OpenAPI example을 함께 수정한다.

## 7. Observability
- 모든 요청 로그는 structured JSON log를 기준으로 한다.
- 필수 correlation field:
  - `request_id`
  - `user_id`
  - `child_profile_id`
  - `story_id`
  - `version_id`
  - `job_id`
  - `agent`
  - `provider`
- 주요 event 이름은 안정적으로 유지한다:
  - `story_generation_requested`
  - `story_generation_completed`
  - `story_generation_failed`
  - `safety_rejected`
  - `provider_call_completed`
  - `provider_call_failed`
  - `parser_repair_used`
  - `review_retry_started`
  - `usage_ledger_recorded`
- metric 후보:
  - API latency/error rate
  - generation completion rate
  - provider latency/error rate
  - schema failure rate
  - parser repair rate
  - safety rejection rate
  - token/cost by provider/agent
  - queue age and job failure rate

## 8. Data And Migration
- DB 도입 후에는 Alembic migration을 필수로 작성한다.
- Repository 계층을 통해 DB를 접근하고, 라우터에서 직접 쿼리하지 않는다.
- 삭제는 정책에 따라 soft delete와 hard delete를 구분한다.
- 사용자 데이터 export/delete 요청을 염두에 두고 테이블 관계를 설계한다.
- 아이 관련 데이터는 최소 수집 원칙을 따른다.
- story version에는 생성 당시 prompt/model/provider/safety metadata를 snapshot으로 저장한다.

## 9. Async Jobs And Idempotency
- 긴 생성, 재생성, 삽화 생성, PDF/TTS/export는 worker job으로 분리한다.
- job submit API는 idempotency key를 지원한다.
- worker retry는 exponential backoff와 최대 횟수를 둔다.
- provider timeout, safety rejection, parser failure, quota exceeded는 서로 다른 failure reason으로 남긴다.
- dead-letter 또는 failed job 재처리 절차를 문서화한다.

## 10. Cost And Quota
- token/cost ledger는 file log에서 DB 기반 ledger로 이전한다.
- 요청 전 예상 비용을 계산하고 quota/budget 초과 가능성을 확인한다.
- provider fallback은 비용이 더 커질 수 있으므로 fallback 사유와 추가 비용을 기록한다.
- production에는 provider별 circuit breaker와 월 예산 알림이 필요하다.
- guest/member/premium/admin quota 정책은 service layer에서 일관되게 적용한다.

## 11. Testing Rules
- Router 통합 테스트:
  - 주요 HTTP status
  - schema
  - request id propagation
  - auth/permission 도입 후 access control
  - rate limit 도입 후 제한 동작
- Pipeline 단위 테스트:
  - agent fallback
  - parser repair
  - retry path
  - reviewer issue propagation
- Safety 테스트:
  - 차단/허용/검토 예시
  - age fit
  - avoid_topics
  - 개인정보 유도 차단
- Repository 테스트:
  - transaction
  - migration
  - soft delete
  - owner scoping
- Contract 테스트:
  - OpenAPI schema
  - backward compatibility
  - stable error envelope
- Prompt regression:
  - golden input에 대한 schema/안전/품질 기준

## 12. Release Gate
- v0.1.0 이상 release candidate는 최소 다음 검증을 통과해야 한다:
  - `.env.example` 최신화
  - `python -m py_compile` 또는 import smoke
  - `pytest`
  - `/health` smoke
  - `/ready` smoke
  - `/story/options` smoke
  - mock mode `POST /story/generate` smoke
  - provider key 사용 staging smoke, 단 비용 제한이 있을 때만
  - 개인정보 로그 마스킹 확인
  - token/cost 기록 확인
- release notes에는 통과한 검증과 의도적 제한을 명시한다.

## 13. Deployment Rules
- production runtime은 Docker image 기준으로 재현 가능해야 한다.
- app version은 `APP_VERSION`에서 주입하고 health/openapi/log에 노출한다.
- production secret은 repo와 image에 포함하지 않는다.
- readiness는 최소 config/provider/mock policy를 확인하고, DB/queue 도입 후에는 migration/connection 상태까지 반영한다.
- AWS 배포 기준은 현재 Deeping backend와 맞춘다:
  - ECS Fargate API
  - worker 분리
  - RDS PostgreSQL
  - SQS 또는 Redis queue
  - CloudWatch logs/alarms
  - Secrets Manager 또는 SSM Parameter Store
