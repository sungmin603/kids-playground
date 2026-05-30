# AI 동화책 생성 플랫폼 — SPEC

> 버전: v1.0-commercial-roadmap  
> 최종 수정: 2026-05-03  
> 상태: POC 이후 상용 서비스화 기준 명세

## 1. 제품 목적
부모와 아이가 간단한 입력만으로 안전하고 교육적인 한국어 맞춤 동화를 생성, 저장, 편집, 공유할 수 있는 LLM 기반 동화 제작 백엔드 서비스를 만든다. 핵심 가치는 “아이별 맞춤성”, “아동 안전성”, “반복 가능한 품질”, “운영 가능한 비용 구조”다.

## 2. 사용자와 시나리오
- 부모/보호자: 아이 이름, 나이, 관심사, 교훈을 넣어 잠자리 동화를 생성한다.
- 아이: 보호자 승인 하에 캐릭터, 배경, 선택지를 고르고 이어지는 이야기를 즐긴다.
- 운영자: 생성 품질, 안전성, 신고, 비용, 장애 상태를 모니터링한다.
- 콘텐츠 관리자: 금칙어, 연령별 문체, 교육 가치, 추천 프롬프트를 관리한다.

## 3. 현재 POC 범위
- `POST /story/generate`
- `GET /story/options`
- `GET /health`
- `GET /ready`
- 5단계 파이프라인: Planner, Structurer, Writer, Adapter, Reviewer
- 콘텐츠 안전 필터
- 에이전트별 토큰 사용량 및 비용 로그
- Anthropic/OpenAI/Gemini provider 설정 분리
- 스토리 요소 예시 데이터 YAML 관리

## 4. 상용 MVP 범위
- 사용자/아이 프로필 관리
- 동화 생성 요청, 진행 상태 조회, 결과 저장
- 동화 초안 수정, 페이지 단위 재생성, 버전 관리
- 강화된 아동 안전 필터와 보호자 승인 흐름
- 생성 이력, 즐겨찾기, 공유 링크
- 결제/구독 기반 사용량 제한
- 운영자용 생성 로그, 비용, 실패율, 신고 관리
- Docker 기반 배포와 DB/캐시/큐 구성

## 5. 핵심 입력 명세
### 5.1 생성 입력
- `child_name`: 1~20자
- `child_age`: 2~10
- `page_count`: 5~16, 기본 8
- `language`: 기본 `ko-KR`, 향후 `en-US` 등 확장
- `tone`: 따뜻함, 모험적, 유머러스, 차분함
- `reading_level`: 자동 또는 보호자 지정
- `world`, `character`, `conflict`, `narrative_flow`, `moral`
- `avoid_topics`: 보호자가 제외하고 싶은 주제
- `include_topics`: 아이 관심사
- `parent_note`: 보호자만 볼 수 있는 제작 메모

### 5.2 아이 프로필
- 이름/닉네임, 나이, 선호 주제, 민감 주제
- 읽기 수준, 문장 길이 선호, 반복 표현 선호
- 보호자 설정: 허용/차단 소재, 공유 허용 여부

## 6. 출력 명세
- `request_id`
- `story_id`
- `version_id`
- `status`: queued, running, needs_review, completed, rejected, failed
- `child_name`, `child_age`, `age_group`
- `blueprint`
- `pages`
  - `page_number`
  - `text`
  - `illustration_prompt`
  - `reading_level_notes`
  - `safety_annotations`
- `review`
  - `safety_score`
  - `educational_score`
  - `age_fit_score`
  - `issues`
- `pipeline_tokens`
- `cost_estimate`
- `retry_count`
- `created_at`, `updated_at`

## 7. 품질 요구사항
- 연령별 문장 길이, 어휘 수준, 갈등 강도, 결말 안정감을 통제한다.
- 모든 생성 결과는 구조화 JSON 스키마 검증을 통과해야 한다.
- Reviewer가 안전성, 연령 적합성, 교육성, 일관성, 중복 표현을 평가한다.
- 실패 페이지는 실패 사유를 Writer/Adapter에 전달해 부분 재생성한다.
- 같은 입력에 대해 지나친 품질 편차가 생기지 않도록 템플릿, rubric, regression set을 관리한다.

## 8. 안전 요구사항
- 아동 대상 서비스로서 폭력, 성적 내용, 자해, 혐오, 개인정보 유도, 의료/법률 조언, 공포 강도, 위험 행동 모방을 엄격히 제한한다.
- 보호자 승인 전 외부 공유를 막는다.
- 아이의 실제 개인정보는 최소 수집하고, 삭제 요청을 지원한다.
- 신고/차단/재검토 플로우를 제공한다.
- 운영자가 안전 정책과 금칙어를 코드 배포 없이 갱신할 수 있어야 한다.

## 9. API 확장 후보
- `POST /auth/signup`, `POST /auth/login`
- `GET /me`, `PATCH /me`
- `POST /children`, `GET /children`, `PATCH /children/{child_id}`
- `POST /stories`
- `GET /stories/{story_id}`
- `GET /stories`
- `POST /stories/{story_id}/regenerate`
- `PATCH /stories/{story_id}/pages/{page_no}`
- `POST /stories/{story_id}/approve`
- `POST /stories/{story_id}/share`
- `POST /stories/{story_id}/report`
- `GET /usage`
- `GET /admin/moderation`
- `GET /admin/metrics`

## 10. 비기능 요구사항
- API p95 응답: 동기 생성은 60초 이하, 장문 생성은 비동기 큐 처리
- 가용성: MVP 99.5%, 상용 99.9% 목표
- 비용: 요청당 예상 비용 기록 및 월 예산 알림
- 보안: 환경변수/비밀값 분리, API rate limit, audit log
- 관측성: structured log, trace id, metrics, alert
- 데이터: DB migration, 백업, 삭제/익명화 정책

## 11. 성공 지표
- 생성 완료율 95% 이상
- 안전 필터 통과 후 보호자 만족도 4.3/5 이상
- 페이지 단위 재생성 사용률과 재생성 후 승인율 추적
- LLM 실패율 2% 이하
- 월간 토큰 비용 예산 대비 오차 10% 이내
