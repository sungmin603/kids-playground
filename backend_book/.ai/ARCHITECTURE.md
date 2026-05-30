# ARCHITECTURE — 상용 서비스화 기술 설계

> 최종 수정: 2026-05-03  
> 기준: POC FastAPI 백엔드에서 운영 가능한 LLM 동화 생성 플랫폼으로 확장

## 1. 전체 구조
```text
Client / Admin Console
        │
        ▼
API Gateway / FastAPI
  ├─ Auth / Account / Child Profile
  ├─ Story API
  ├─ Moderation API
  ├─ Usage / Billing API
  └─ Ops API
        │
        ├─ PostgreSQL: 사용자, 아이 프로필, 동화, 버전, 결제, 감사 로그
        ├─ Redis: rate limit, cache, idempotency, job state
        ├─ Queue Worker: 장문 생성, 재생성, 이미지 프롬프트, 배치 평가
        ├─ Object Storage: export PDF, 이미지, 장기 산출물
        └─ Observability: logs, metrics, traces, alerts
        │
        ▼
StoryPipeline
  1. PlannerAgent
  2. StructurerAgent
  3. WriterAgent
  4. AdapterAgent
  5. ReviewerAgent
  6. SafetyPolicyEngine
  7. QualityScorer
```

## 2. 현재 코드 기준 핵심 컴포넌트
- `app/routers/story.py`: 동화 생성/옵션 API
- `app/routers/ops.py`: health/readiness
- `app/services/pipeline.py`: 5단계 생성 파이프라인
- `app/agents/*`: Planner, Structurer, Writer, Adapter, Reviewer
- `app/engines/llm.py`: provider adapter
- `app/services/llm_parser.py`: JSON 파싱/검증
- `app/services/content_filter.py`: 키워드 기반 안전 필터
- `app/core/token_tracker.py`: 토큰/비용 추적
- `config/llm_profiles.yaml`: agent별 LLM 설정
- `config/story_element_hints.yaml`: 스토리 요소 힌트

## 3. 권장 계층 분리
- Router: HTTP 입출력, 인증, 요청 검증
- Service: 유스케이스 조합, 트랜잭션 경계
- Domain: Story, ChildProfile, SafetyReview, UsageLedger 모델
- Repository: DB 접근 추상화
- Pipeline: LLM 생성 orchestration
- Engine: LLM provider, moderation provider, image provider adapter
- Policy: 안전 정책, 연령 정책, 비용 정책

## 4. 데이터 모델 초안
- `users`: 계정, 역할, 구독 상태
- `child_profiles`: 아이별 선호/민감 주제, 읽기 수준
- `stories`: 동화 메타데이터, 소유자, 상태
- `story_versions`: blueprint, pages, review, model metadata
- `generation_jobs`: 큐 상태, retry, failure reason
- `moderation_events`: 안전성 판정, 신고, 운영자 조치
- `usage_ledger`: 토큰, 비용, provider, agent, request id
- `share_links`: 보호자 승인 공유 링크
- `audit_logs`: 관리자/사용자 중요 변경 이력

## 5. 생성 파이프라인 설계
- Planner: 입력 보완, moral canonicalization, 위험 소재 사전 탐지
- Structurer: 페이지 단위 서사 구조와 난이도 목표 생성
- Writer: 페이지 텍스트와 삽화 힌트 생성
- Adapter: 연령/읽기 수준에 맞춰 어휘, 문장, 감정 강도 조절
- Reviewer: 안전성, 일관성, 교육성, 중복, 길이, JSON schema 평가
- SafetyPolicyEngine: 금칙어, LLM moderation, 정책 룰, 보호자 설정 병합
- QualityScorer: regression rubric 기반 점수와 배포 차단 기준 제공

## 6. LLM 운영 전략
- agent별 모델/temperature/max token/pricing은 설정 파일에서 관리한다.
- provider 장애 시 fallback provider를 사용하되 결과에 provider metadata를 남긴다.
- JSON mode/function calling을 우선 사용하고, 실패 시 repair parser를 제한적으로 사용한다.
- prompt template은 버전 관리하고 생성 결과에 prompt version을 저장한다.
- 비용 상한, rate limit, circuit breaker를 둔다.
- 품질 회귀 테스트용 golden prompt set을 유지한다.

## 7. 비동기 처리
- 짧은 5~8페이지 생성은 동기 API 허용 가능
- 긴 동화, 이미지, PDF, 재평가는 queue worker 처리
- `POST /stories`는 `job_id`를 반환하고 `GET /stories/{id}` 또는 `GET /jobs/{id}`로 상태 조회
- idempotency key로 중복 결제/중복 생성 방지

## 8. 보안과 개인정보
- `.env`에는 로컬 개발 비밀값만 두고 운영은 secret manager를 사용한다.
- 아이 개인정보는 최소화하고 암호화 대상 컬럼을 분리한다.
- 공유 링크는 만료 시간, revoke, 접근 로그를 가진다.
- 관리자 기능은 RBAC와 audit log를 필수로 한다.
- 요청/응답 로그에는 아이 이름과 민감 입력을 마스킹한다.

## 9. 관측성과 운영
- 모든 요청에 `request_id`, `user_id`, `story_id`, `job_id`, `provider`, `agent`를 연결한다.
- metrics: latency, error rate, retry count, safety rejection, token cost, queue lag
- alerts: provider error spike, safety rejection spike, cost budget, queue backlog
- readiness는 DB/Redis/provider 설정/마이그레이션 상태를 확인한다.

## 10. 배포 구조
- Local: FastAPI, PostgreSQL, Redis, worker를 Docker Compose로 실행
- Staging: 운영과 같은 provider 설정, 낮은 quota, synthetic test
- Production: API/worker 분리 배포, autoscaling, migration job, backup
- CI: lint, type check, unit/integration test, prompt regression, image-less smoke test

## 11. 확장 고려
- 이미지 생성 프롬프트와 실제 삽화 생성 provider 분리
- TTS/오디오북 생성
- 다국어 번역과 문화권별 안전 정책
- 추천 시스템: 아이 관심사 기반 다음 이야기 제안
- 교육 리포트: 어휘, 가치, 독서 시간, 보호자 코멘트
