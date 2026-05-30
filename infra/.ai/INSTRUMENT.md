# 인프라 관측/운영 계획

## 목표
- 장애, 비용 증가, 보안 이벤트, 배포 실패를 빠르게 발견한다.
- backend/frontend/product 관측 지표와 AWS 리소스 지표를 연결한다.
- 상용 운영에서 "왜 사용자가 저장/미리보기/회원 기능을 못 쓰는지"를 추적 가능하게 만든다.

## 핵심 관측 대상

### Frontend
- CloudFront/Amplify 배포 상태
- 정적 asset 4xx/5xx
- cache hit ratio
- bundle size 증가
- route load 실패

### Backend API
- ALB target health
- ECS task running count
- API 4xx/5xx
- p50/p95/p99 latency
- request count by route
- auth failure
- permission denial
- save failure

### Worker
- SQS visible messages
- oldest message age
- job success/failure
- processing duration
- generated asset count
- missing source asset count

### Storage
- S3 bucket size
- S3 request count
- 4xx/5xx object access
- CloudFront data transfer
- lifecycle deletion count

### Database
- RDS CPU
- RDS memory/freeable memory
- connection count
- storage usage
- slow queries
- backup success

### 비용
- daily estimated charge
- service별 비용:
  - ECS/Fargate
  - ALB
  - RDS
  - S3
  - CloudFront
  - NAT Gateway
  - CloudWatch
  - WAF
- anomaly detection alert

## CloudWatch Dashboards

### Dashboard 1: Public Service Health
- CloudFront requests/errors
- frontend 4xx/5xx
- API request count
- API latency
- save success/failure

### Dashboard 2: Backend Runtime
- ECS CPU/memory
- task restart count
- ALB target health
- API 5xx
- log error count

### Dashboard 3: Projection Pipeline
- SQS queue depth
- oldest message age
- worker task count
- job success/failure
- average projection duration
- missing model/texture validation count

### Dashboard 4: Storage And Delivery
- S3 storage size
- S3 request count
- CloudFront data transfer
- CloudFront cache hit ratio
- top high-traffic asset prefixes

### Dashboard 5: Cost Guardrail
- month-to-date spend
- forecasted month-end spend
- cost by service
- NAT Gateway spend
- CloudWatch Logs ingestion
- data transfer spend

## 알람
- API 5xx rate threshold 초과
- ALB unhealthy target 발생
- ECS desired/running count 불일치
- worker queue age threshold 초과
- projection failure 연속 발생
- RDS storage 80% 초과
- RDS connection threshold 초과
- CloudWatch log ingestion 급증
- monthly budget 50/80/100% 도달
- NAT Gateway 비용 발생 또는 급증
- WAF blocked request spike

## 로그 정책
- request id를 frontend/backend/ALB 로그에 연결한다.
- raw image payload, base64 canvas, 사용자 artwork content는 로그에 남기지 않는다.
- user id, guest session id, role, model id, axis, job id는 구조화 필드로 남긴다.
- admin action은 audit log로 별도 보존한다.
- CloudWatch log retention:
  - dev: 7일
  - staging: 14일
  - production app log: 30일
  - audit/security log: S3 archive 장기 보관 검토

## 비용 방어
- AWS Budgets:
  - 50 USD
  - 100 USD
  - 300 USD
  - 500 USD
- Cost Anomaly Detection 활성화
- NAT Gateway 생성 시 태그와 알림 필수
- S3 lifecycle 미설정 bucket 경고
- CloudWatch log group retention 미설정 경고
- unattached EIP/public IPv4 점검
- idle ALB/ECS/RDS 리소스 월간 점검

## 배포 관측
- 배포 시작/성공/실패 이벤트 기록
- frontend release version
- backend image tag
- migration version
- smoke test 결과
- rollback 실행 여부

## 보안 관측
- CloudTrail 활성화
- IAM policy 변경 알림
- root user 사용 알림
- failed login spike
- Cognito suspicious auth event
- WAF blocked request spike
- S3 public access 변경 알림
- Secrets Manager secret access pattern 이상 징후
