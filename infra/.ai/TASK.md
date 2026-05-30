# AWS 인프라 구축 작업 계획

## 목표
- 현재 로컬 개발 구조를 AWS 기반 상용 배포 구조로 이전한다.
- frontend, backend, asset storage, database, auth, background job, monitoring을 단계적으로 도입한다.
- 비용 폭탄을 피하면서도 이후 회원/권한/프리미엄/관리자 기능까지 확장 가능한 기반을 만든다.

## 현재 진행 스냅샷
- Last updated: 2026-05-06
- Status: v0.1.0 1차 배포 후보를 만들기 위한 문서와 산출물 준비가 진행되었다.
- 완료된 1차 배포 준비:
  - backend Dockerfile 작성
  - backend/frontend `.env.example` 작성
  - root `VERSION` 작성
  - `RELEASE_NOTES.md` 작성
  - `infra/.ai/RELEASE_CHECKLIST_V0_1.md` 작성
  - `/health`가 `APP_VERSION` 기반 version을 반환하도록 backend contract 정리
- v0.1.0 기본 배포 전략:
  - frontend: Amplify Hosting 또는 S3 + CloudFront 중 하나로 정적 SPA 배포
  - backend: ECS Fargate + ALB
  - asset: v0.1.0은 local static 유지, 다음 단계에서 S3 전환
  - DB/Auth/Queue: foundation은 있으나 v0.1.0 필수 runtime에서는 비활성 가능

## P0: 배포 전 정리
- [x] backend Dockerfile 작성
- [x] frontend production build 산출물 확인
- [x] 환경 변수 목록 정리
- [x] local file path 의존 목록 정리
- [ ] `algorithm/target_models`를 storage abstraction으로 감싸는 backend 설계 확정
- [ ] model source, generated projection, painted texture, canvas state의 저장 위치를 S3 기준으로 재정의
- [ ] dev/staging/prod 환경 이름과 AWS account/region 전략 결정
- [ ] 예상 비용 기준과 budget threshold 결정

## P1: AWS 기본 계정/보안 기반
- [ ] AWS Organizations 또는 단일 계정 운영 방식 결정
- [ ] IAM admin/user/ci 역할 분리
- [ ] MFA 강제
- [ ] CloudTrail 활성화
- [ ] AWS Budgets 설정
- [ ] Cost Anomaly Detection 설정
- [ ] Route 53 hosted zone 준비
- [ ] ACM 인증서 발급
- [ ] SSM Parameter Store 또는 Secrets Manager 사용 기준 결정

## P2: Frontend 배포
- [ ] 1차 방식 선택: Amplify Hosting 또는 S3 + CloudFront
- [ ] SPA fallback 설정
- [ ] `/api` origin routing 전략 결정
- [ ] `/static` 또는 `/assets` CloudFront behavior 분리
- [ ] security headers 설정
- [ ] cache policy 설정
- [ ] preview/staging 배포 전략 결정
- [ ] 배포 후 smoke test:
  - [ ] home route
  - [ ] model list route
  - [ ] studio route
  - [ ] static image/model asset load

### v0.1.0 로컬 산출물 확인
- [x] `frontend/dist/index.html` 생성 확인
- [x] hashed JS/CSS assets 생성 확인
- [x] `vendor-3d` chunk가 v0.1.0 예산인 1 MB 이하로 생성됨

## P3: Backend API 배포
- [ ] ECR repository 생성
- [ ] backend Docker image build/push
- [ ] ECS cluster 생성
- [ ] ECS task definition 작성
- [ ] ALB 생성
- [x] health check endpoint 추가 또는 지정
- [ ] CloudWatch log group 설정
- [ ] service autoscaling 최소/최대 값 설정
- [ ] API CORS 설정
- [ ] frontend에서 production API URL 연결
- [ ] 배포 후 smoke test:
  - [ ] `GET /api/models`
  - [ ] `GET /api/models/{name}`
  - [ ] `POST /api/models/{name}/save_paint`
  - [ ] static asset URL load

### v0.1.0 로컬 API contract 확인
- [x] `/health`가 `status=ok`, `service=deeping-backend`, `version=0.1.0` 반환
- [x] `/api/models` HTTP 200 응답 확인

## P4: S3 Asset Storage 전환
- [ ] S3 bucket 설계:
  - [ ] source model bucket/prefix
  - [ ] generated projection prefix
  - [ ] user artwork prefix
  - [ ] temporary job output prefix
- [ ] object key naming 규칙 정의
- [ ] public/private asset 정책 정의
- [ ] CloudFront origin access control 설정
- [ ] signed URL 필요 여부 결정
- [ ] lifecycle policy:
  - [ ] temporary job output 삭제
  - [ ] guest abandoned draft 삭제
  - [ ] old projection archive
- [ ] backend storage abstraction 구현
- [ ] local disk는 임시 작업 디렉토리로만 사용

## P5: Database 도입
- [ ] RDS PostgreSQL 생성
- [ ] migration 도구 선택
- [ ] 초기 schema:
  - [ ] users
  - [ ] roles
  - [ ] permissions
  - [ ] entitlements
  - [ ] models
  - [ ] model_assets
  - [ ] artworks
  - [ ] processing_jobs
  - [ ] audit_logs
- [ ] connection pooling 전략 결정
- [ ] backup retention 설정
- [ ] staging/prod migration 절차 작성

## P6: 인증/권한
- [ ] Cognito user pool 생성
- [ ] frontend auth redirect/callback 설정
- [ ] backend JWT 검증 middleware 작성
- [ ] guest session 전략 결정
- [ ] role/permission matrix backend 적용
- [ ] admin route 보호
- [ ] member artwork ownership 보호
- [ ] parent/child profile 확장 여지 반영

## P7: 비동기 Projection 처리
- [ ] SQS queue 생성
- [ ] processing job table 설계 적용
- [ ] API는 job submit만 담당하도록 변경
- [ ] ECS worker task definition 작성
- [ ] worker가 S3에서 원본 model package를 다운로드하도록 변경
- [ ] worker가 projection 결과를 S3에 업로드하도록 변경
- [ ] job status endpoint 추가
- [ ] 실패/재시도/중복 job 정책 작성
- [ ] admin frontend에서 job progress 표시

## P8: CI/CD
- [ ] GitHub Actions 또는 AWS CodePipeline 선택
- [ ] frontend build/test/deploy pipeline
- [ ] backend test/build/push/deploy pipeline
- [ ] migration 실행 단계 분리
- [ ] staging 배포 후 smoke test
- [ ] production approval gate
- [ ] rollback 절차 작성

## P9: 운영/보안
- [ ] CloudWatch dashboard:
  - [ ] API latency/error
  - [ ] ECS CPU/memory
  - [ ] RDS CPU/storage/connection
  - [ ] SQS queue age
  - [ ] save failure
  - [ ] projection failure
- [ ] alarms:
  - [ ] 5xx spike
  - [ ] API p95 latency
  - [ ] worker failure
  - [ ] RDS storage
  - [ ] monthly cost threshold
- [ ] WAF basic rule 적용
- [ ] rate limit 정책
- [ ] log retention 정책
- [ ] audit log 조회 절차

## P10: 비용 최적화
- [ ] NAT Gateway 필요 여부 재검토
- [ ] VPC endpoint로 S3/ECR/CloudWatch 비용 최적화 검토
- [ ] CloudFront cache hit ratio 확인
- [ ] S3 lifecycle 효과 확인
- [ ] RDS instance size right-sizing
- [ ] Fargate task size right-sizing
- [ ] worker on-demand/scheduled 처리 전환
- [ ] staging 야간 scale-down

## 추천 실행 순서
1. P0/P1: 배포 전 정리와 AWS 계정 보안
2. P2: frontend 먼저 배포
3. P3: backend API container 배포
4. P4/P5: S3/RDS 전환
5. P7: projection worker 분리
6. P6: auth/role 도입
7. P8/P9: CI/CD와 운영 관측 강화
8. P10: 비용 최적화

## 첫 번째 마일스톤 정의
- Amplify 또는 S3+CloudFront로 frontend 접근 가능
- ECS Fargate로 backend `GET /api/models` 응답 가능
- S3에서 projection/reference image 제공 가능
- RDS 없이도 기존 파일 기반 흐름을 cloud에서 smoke test 가능
- AWS Budget이 설정되어 예상 밖 비용을 조기에 감지 가능
