# AWS 배포 아키텍처 계획

## 목표
- 현재 `backend` FastAPI 서비스와 `frontend` React/Vite 정적 앱을 AWS 위에 상용 서비스로 배포한다.
- 3D 모델 원본, projection 결과물, 사용자가 저장한 artwork/texture를 안정적으로 저장하고 빠르게 제공한다.
- 이후 회원가입, 역할 기반 권한, 결제/프리미엄, 관리자 모델 업로드, 비동기 projection 처리까지 확장할 수 있는 구조를 우선한다.

## 현재 프로젝트 특성
- Frontend:
  - React + Vite 정적 SPA
  - Three.js/R3F 기반 3D viewer chunk가 큼
  - `/api`, `/static`을 backend에 요청
- Backend:
  - FastAPI + Uvicorn
  - 현재 로컬 파일 시스템의 `backend_drawing/algorithm/target_models`를 정적 파일 저장소처럼 사용
  - `trimesh`, `numpy`, `Pillow` 기반 3D projection 처리
  - projection 처리는 CPU/메모리를 쓰는 작업이며, 요청/응답 API 서버와 분리하는 것이 좋음
- 향후 요구:
  - 사용자 계정, guest/member/premium/admin role
  - artwork 저장/재개/공유
  - 관리자 모델 업로드와 검증
  - background job
  - 운영 관측/감사 로그

## 서비스 후보 검토

### Frontend 배포

#### 1. AWS Amplify Hosting
- 장점:
  - Git 연동, 빌드, 배포, HTTPS, CDN을 빠르게 구성할 수 있다.
  - Vite SPA 배포에 적합하다.
  - preview branch/환경 분리가 쉽다.
- 단점:
  - 대규모 트래픽에서는 S3 + CloudFront보다 단가 제어가 덜 직접적이다.
  - backend API와 인증/권한이 커지면 별도 인프라와의 경계가 필요하다.
- 추천도:
  - 초기 상용 베타에 추천.

#### 2. S3 + CloudFront + ACM + Route 53
- 장점:
  - 가장 표준적인 정적 SPA 배포 방식.
  - CloudFront 캐시 정책, 보안 헤더, WAF 연결을 세밀하게 제어할 수 있다.
  - 비용 예측과 최적화가 쉽다.
- 단점:
  - CI/CD, invalidation, SPA fallback 설정을 직접 구성해야 한다.
- 추천도:
  - 장기 운영/상용 production에 추천.

### Backend API 배포

#### 1. ECS Fargate + Application Load Balancer
- 장점:
  - Docker 기반 FastAPI 배포에 적합하다.
  - 서버 관리 없이 container 단위로 확장 가능하다.
  - projection worker를 같은 ECS cluster 안에서 분리 운영하기 좋다.
  - 향후 SQS background job, RDS, S3, CloudWatch와 잘 맞는다.
- 단점:
  - ALB, VPC, IAM, 로그, 배포 파이프라인 구성이 필요하다.
  - 항상 켜두는 API task는 트래픽이 작아도 기본 비용이 발생한다.
- 추천도:
  - 상용 API 기본안으로 추천.

#### 2. AWS App Runner
- 장점:
  - container/web service 배포가 ECS보다 쉽다.
  - 자동 HTTPS와 간단한 배포 경험이 좋다.
- 단점:
  - background worker, VPC, 세밀한 네트워크/배포 전략은 ECS보다 제약이 있다.
  - projection worker 분리, SQS 처리, 내부 네트워크 확장이 커지면 ECS가 낫다.
- 추천도:
  - 빠른 MVP에는 검토 가능. 장기 표준안은 ECS가 더 적합.

#### 3. EC2 단일 서버 + Docker Compose
- 장점:
  - 가장 저렴하고 단순하게 시작 가능하다.
  - 현재 로컬 구조를 옮기기 쉽다.
- 단점:
  - 장애 조치, 배포 자동화, 보안 패치, 스케일링을 직접 관리해야 한다.
  - 상용 서비스 운영 리스크가 커진다.
- 추천도:
  - 내부 테스트/소규모 파일럿에는 가능하지만, 상용 기본안으로는 비추천.

#### 4. Lambda + API Gateway
- 장점:
  - 요청이 적은 API에는 비용 효율적일 수 있다.
- 단점:
  - native dependency, CPU heavy projection, 긴 처리 시간, 큰 이미지 payload에 불리하다.
  - projection 처리에는 적합하지 않다.
- 추천도:
  - 인증 webhook, 간단한 notification 등 보조 기능에만 검토.

### 데이터 저장소

#### 1. S3
- 용도:
  - 원본 GLB/GLTF/texture package
  - projection 결과물
  - painted texture
  - canvas state
  - thumbnails/export files
- 추천:
  - 현재 `algorithm/target_models` 로컬 파일 의존을 S3 storage abstraction으로 이전한다.
  - CloudFront를 붙여 public/read asset을 빠르게 제공한다.

#### 2. RDS PostgreSQL
- 용도:
  - 사용자, role, permission, entitlement
  - model metadata
  - asset metadata
  - artwork/draft/share link
  - processing job 상태
  - audit log index
- 추천:
  - 상용화 시 파일 존재 여부를 source of truth로 쓰지 말고 DB를 기준으로 전환한다.

#### 3. ElastiCache Redis
- 용도:
  - rate limit
  - session/cache
  - job progress cache
- 추천:
  - 초기에는 생략 가능. 트래픽/권한/작업 상태가 복잡해질 때 도입한다.

### 인증/권한

#### Cognito
- 용도:
  - 회원가입, 로그인, 이메일 인증, 비밀번호 재설정
  - social login
  - JWT 기반 API 인증
- 한계:
  - 제품 role/permission/entitlement는 Cognito group만으로 끝내지 말고 DB 권한 모델과 조합하는 것이 좋다.
- 추천:
  - Cognito는 identity provider로 사용하고, backend DB에서 `UserRole`, `Permission`, `Entitlement`, `Subscription`을 관리한다.

### 비동기 처리

#### SQS + ECS Worker
- 용도:
  - 모델 projection processing
  - thumbnail/export generation
  - validation report generation
- 추천:
  - API 서버는 job submit/status만 담당하고, CPU heavy 처리는 worker로 분리한다.

#### EventBridge Scheduler
- 용도:
  - cleanup, lifecycle, stale draft 삭제, billing sync, periodic validation

### 운영/보안
- CloudWatch Logs/Metrics/Alarms:
  - API latency/error
  - processing job success/failure
  - save failure
  - auth failure
- AWS WAF:
  - CloudFront 또는 ALB 앞단 보호
  - rate-based rule, managed rule
- ACM:
  - HTTPS 인증서
- Route 53:
  - DNS
- Secrets Manager 또는 SSM Parameter Store:
  - DB password, JWT 설정, external API key
- ECR:
  - backend/worker Docker image 저장
- CloudTrail:
  - AWS 계정/API 감사

## 추천 아키텍처

### 초기 상용 베타
```text
사용자
  -> Route 53
  -> CloudFront
       -> Frontend: Amplify Hosting 또는 S3 정적 SPA
       -> API: ALB -> ECS Fargate FastAPI
       -> Assets: S3 model/artwork bucket

ECS FastAPI
  -> RDS PostgreSQL
  -> S3
  -> Cognito JWT 검증
  -> SQS job submit

SQS
  -> ECS Fargate Worker
       -> S3에서 원본 model/texture 읽기
       -> projection 생성
       -> S3에 결과 저장
       -> RDS job/model 상태 갱신
```

### Production 확장안
```text
CloudFront + WAF
  -> S3 frontend static
  -> ALB API origin
  -> S3 asset origin

Private subnets
  -> ECS API service 2개 이상
  -> ECS Worker service 또는 scheduled worker
  -> RDS PostgreSQL Multi-AZ
  -> VPC endpoints for S3/ECR/CloudWatch where cost-effective

Observability
  -> CloudWatch dashboards/alarms
  -> CloudTrail
  -> Sentry 또는 OpenTelemetry collector 선택 검토
```

## 우선 결정
- Frontend 초기 배포는 빠른 운영을 위해 Amplify Hosting을 우선 검토한다.
- 장기 production은 S3 + CloudFront로 전환 가능하게 build artifact 구조를 표준화한다.
- Backend는 ECS Fargate를 기본안으로 한다.
- Projection 처리는 API 요청에서 분리해 SQS + ECS Worker로 이동한다.
- 정적/생성 asset은 S3로 이전하고, backend local disk는 임시 작업 공간으로만 사용한다.
- DB는 PostgreSQL/RDS를 기본으로 한다.

## 가격 출처
- AWS Amplify Pricing: https://aws.amazon.com/amplify/pricing/
- AWS Fargate Pricing: https://aws.amazon.com/fargate/pricing/
- Elastic Load Balancing Pricing: https://aws.amazon.com/elasticloadbalancing/pricing/
- Amazon S3 Pricing: https://aws.amazon.com/s3/pricing/
- Amazon CloudFront FAQ/Pricing: https://aws.amazon.com/cloudfront/faqs/
- Amazon Cognito Pricing: https://aws.amazon.com/cognito/pricing/
- Amazon Route 53 Pricing: https://aws.amazon.com/route53/pricing/
- AWS WAF Pricing: https://aws.amazon.com/waf/pricing/
- Amazon CloudWatch Pricing: https://aws.amazon.com/cloudwatch/pricing/
- Amazon VPC Pricing: https://aws.amazon.com/vpc/pricing/
