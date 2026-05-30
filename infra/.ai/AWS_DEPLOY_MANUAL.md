# AWS 배포 수동 구축 매뉴얼

## 문서 목적
이 문서는 AWS를 거의 처음 사용하는 운영자가 현재 `backend` FastAPI 서비스와 `frontend` React/Vite SPA를 AWS에 배포하기 위해 따라갈 수 있는 수동 구축 절차를 정리한다.

상용 운영의 기준 아키텍처는 다음 조합이다.

- Frontend 빠른 시작: AWS Amplify Hosting
- Frontend 장기 운영: S3 + CloudFront
- Backend API: ECS Fargate + Application Load Balancer
- 모델/이미지/사용자 산출물: S3
- DB: RDS PostgreSQL
- 인증: Cognito
- 무거운 projection 처리: SQS + ECS Fargate Worker

## 공식 문서 기준
이 매뉴얼은 2026-05-03 기준 AWS 공식 문서를 참고해 작성했다.

- Amplify Hosting: https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html
- Vite on Amplify: https://docs.amplify.aws/gen1/javascript/deploy-and-host/frameworks/deploy-vite-site/
- Amplify manual deploy: https://docs.aws.amazon.com/amplify/latest/userguide/manual-deploys.html
- CloudFront OAC for S3: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html
- CloudFront HTTPS to S3: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-https-cloudfront-to-s3-origin.html
- ECS with ALB: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/alb.html
- ECS service load balancing: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-load-balancing.html
- ALB health checks: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html
- ECR image push: https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-push.html
- ECS task execution role: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_execution_IAM_role.html
- RDS PostgreSQL getting started: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_GettingStarted.CreatingConnecting.PostgreSQL.html

## 0. 먼저 정할 것

### 권장 리전
한국 사용자가 주 대상이면 `ap-northeast-2` 서울 리전을 기본으로 둔다.

다만 CloudFront, Amplify Hosting, Cognito, Route 53, ACM 인증서 위치는 서비스 특성에 따라 글로벌 또는 별도 리전 규칙이 있다. CloudFront에 연결할 ACM 인증서는 보통 `us-east-1`에서 발급해야 한다.

### 이름 규칙 예시
서비스 이름을 임시로 `deeping`이라고 가정한다.

- frontend app: `deeping-frontend-prod`
- backend service: `deeping-api-prod`
- worker service: `deeping-worker-prod`
- ECR repo: `deeping-api`, `deeping-worker`
- S3 asset bucket: `deeping-prod-assets-{account_id}`
- S3 frontend bucket: `deeping-prod-frontend-{account_id}`
- RDS instance: `deeping-prod-postgres`
- ECS cluster: `deeping-prod`
- ALB: `deeping-api-prod-alb`
- domain: `app.example.com`, `api.example.com`, `assets.example.com`

### 환경 구분
처음부터 `dev`, `staging`, `prod`를 모두 만들 필요는 없다. 단, 이름과 변수는 나중에 분리할 수 있게 둔다.

- `dev`: 개인 개발 또는 내부 테스트
- `staging`: 배포 전 검증
- `prod`: 실제 사용자 서비스

## 1. AWS 계정 기본 준비

### 1.1 루트 계정 보안
1. AWS 계정을 만든다.
2. 루트 계정 MFA를 켠다.
3. 루트 계정은 결제, 계정 복구 외에는 사용하지 않는다.

### 1.2 관리자 IAM 사용자 또는 Identity Center 준비
소규모 시작이라면 IAM 사용자로도 가능하지만, 상용 운영은 AWS IAM Identity Center를 권장한다.

최소 준비:
- 관리자용 계정
- 개발자용 계정
- 배포용 계정 또는 CI/CD role

### 1.3 예산 알림 설정
AWS Billing 콘솔에서 월 예산을 만든다.

초기 추천:
- Budget 1: `50 USD`
- Budget 2: `150 USD`
- Budget 3: `300 USD`

이 알림은 실수로 켜둔 NAT Gateway, 큰 RDS, 불필요한 로그 저장 때문에 비용이 커지는 상황을 빨리 잡는 데 중요하다.

### 1.4 로컬 도구
개발 PC 또는 CI 서버에 다음 도구가 필요하다.

```powershell
aws --version
docker --version
node --version
yarn --version
```

AWS CLI는 다음처럼 로그인한다.

```powershell
aws configure
```

입력값:
- Access key
- Secret access key
- Default region: `ap-northeast-2`
- Output format: `json`

상용에서는 장기 Access key를 줄이고, GitHub Actions OIDC 또는 IAM Role 기반 배포로 옮긴다.

## 2. 전체 권장 구축 순서

1. Domain과 SSL 계획을 정한다.
2. S3 asset bucket을 만든다.
3. RDS PostgreSQL을 만든다.
4. backend Docker image를 ECR에 올린다.
5. ECS Fargate API 서비스를 ALB 뒤에 배포한다.
6. `api.example.com`을 ALB에 연결한다.
7. frontend를 Amplify Hosting으로 먼저 배포한다.
8. frontend의 API URL을 실제 backend URL로 설정한다.
9. 안정화 후 frontend를 S3 + CloudFront로 전환할지 결정한다.
10. projection 처리를 SQS + ECS Worker로 분리한다.

## 3. Frontend 배포 옵션 A: AWS Amplify Hosting

Amplify Hosting은 처음 AWS를 쓰는 경우 가장 빠르게 frontend를 띄우는 방법이다. 현재 frontend가 React/Vite SPA라 잘 맞는다.

### 3.1 적합한 경우
- 빠르게 운영 URL을 만들고 싶다.
- Git push 때 자동 배포되게 하고 싶다.
- 프론트엔드 preview branch가 필요하다.
- CloudFront, S3, invalidation을 직접 관리하고 싶지 않다.

### 3.2 사전 준비
frontend에서 production build가 되는지 확인한다.

```powershell
cd frontend
yarn install
yarn build
```

Vite 기본 build 결과물은 `frontend/dist`다.

### 3.3 환경 변수
frontend가 backend API를 호출할 때 사용할 base URL이 필요하다.

예시:

```text
VITE_API_BASE_URL=https://api.example.com
```

현재 코드가 상대 경로 `/api`만 사용한다면, CloudFront 또는 Amplify rewrite/proxy 전략을 따로 잡을 수 있다. 초기에 가장 단순한 방식은 frontend 코드에서 환경 변수 기반 API base URL을 지원하게 만드는 것이다.

### 3.4 Git 연결 배포
1. AWS Console에서 Amplify를 연다.
2. `Create new app`을 선택한다.
3. Git provider를 선택한다.
4. repository와 branch를 선택한다.
5. Monorepo라면 app root를 `frontend`로 지정한다.
6. build 설정을 확인한다.

권장 build 설정:

```yaml
version: 1
applications:
  - appRoot: frontend
    frontend:
      phases:
        preBuild:
          commands:
            - yarn install --frozen-lockfile
        build:
          commands:
            - yarn build
      artifacts:
        baseDirectory: dist
        files:
          - '**/*'
      cache:
        paths:
          - node_modules/**/*
```

7. Environment variables에 `VITE_API_BASE_URL`을 추가한다.
8. `Save and deploy`를 누른다.

### 3.5 SPA 라우팅 rewrite
React Router를 쓰는 SPA는 `/studio/...`, `/admin/...` 같은 URL로 바로 접근했을 때 `index.html`로 돌려야 한다.

Amplify Console의 Rewrites and redirects에서 다음 성격의 규칙을 둔다.

```text
Source address: 모든 SPA route
Target address: /index.html
Type: 200 rewrite
```

단, `/assets/*`, `.js`, `.css`, `.png`, `.json`, `.glb`, `.gltf` 같은 실제 파일 요청까지 전부 `index.html`로 보내면 안 된다. 정적 파일 확장자는 제외하는 규칙을 사용한다.

### 3.6 Custom domain 연결
1. Amplify App에서 Domain management로 이동한다.
2. `app.example.com`을 추가한다.
3. Route 53을 쓰는 경우 자동으로 DNS record를 만들 수 있다.
4. 외부 DNS를 쓰는 경우 Amplify가 안내하는 CNAME record를 DNS에 직접 추가한다.

### 3.7 운영 체크리스트
- [ ] `https://app.example.com` 접속 가능
- [ ] 새로고침해도 `/studio/...` route가 404가 아님
- [ ] backend API CORS 허용 origin에 frontend domain이 포함됨
- [ ] `VITE_API_BASE_URL`이 production API를 가리킴
- [ ] sourcemap 공개 여부 결정
- [ ] preview branch와 production branch 분리

## 4. Frontend 배포 옵션 B: S3 + CloudFront

S3 + CloudFront는 장기 운영에 적합한 정적 SPA 배포 방식이다. Amplify보다 설정은 많지만 비용과 캐시 정책을 더 직접 제어할 수 있다.

### 4.1 적합한 경우
- 비용과 캐시 정책을 직접 제어하고 싶다.
- WAF, 보안 헤더, CloudFront function 등을 세밀하게 붙이고 싶다.
- CI/CD를 직접 구성할 수 있다.

### 4.2 S3 bucket 생성
S3 콘솔에서 bucket을 만든다.

예시:

```text
deeping-prod-frontend-{account_id}
```

권장 설정:
- Region: `ap-northeast-2`
- Block all public access: 켬
- ACL: 비활성화
- Object Ownership: Bucket owner enforced
- Versioning: 켬
- Default encryption: SSE-S3 또는 SSE-KMS

CloudFront OAC를 사용할 것이므로 S3 bucket을 public website hosting으로 열지 않는다.

### 4.3 build 파일 업로드
로컬에서 build한다.

```powershell
cd frontend
yarn build
aws s3 sync dist s3://deeping-prod-frontend-{account_id} --delete
```

### 4.4 CloudFront distribution 생성
1. CloudFront 콘솔로 이동한다.
2. `Create distribution`을 선택한다.
3. Origin domain으로 S3 bucket을 선택한다.
4. S3 website endpoint가 아니라 일반 S3 bucket origin을 선택한다.
5. Origin access는 `Origin access control settings`를 선택한다.
6. 새 OAC를 만들고 `Sign requests`를 사용한다.
7. Viewer protocol policy는 `Redirect HTTP to HTTPS`로 둔다.
8. Default root object는 `index.html`로 둔다.

### 4.5 S3 bucket policy 연결
CloudFront가 생성 후 안내하는 bucket policy를 S3 bucket policy에 적용한다.

정책의 의도:
- public access는 막는다.
- 특정 CloudFront distribution만 `s3:GetObject`를 할 수 있게 한다.

### 4.6 SPA fallback 설정
CloudFront custom error responses에 다음을 추가한다.

```text
HTTP error code: 403
Response page path: /index.html
HTTP response code: 200
```

```text
HTTP error code: 404
Response page path: /index.html
HTTP response code: 200
```

이 설정은 `/studio/model-a`처럼 실제 파일이 아닌 SPA route를 새로고침해도 앱이 열리게 한다.

### 4.7 Cache policy
기본 HTML은 너무 오래 캐시하지 않는다.

권장:
- `/index.html`: 짧은 TTL
- `/assets/*`: 파일명에 hash가 있으면 긴 TTL
- 배포 후 CloudFront invalidation: `/*` 또는 `/index.html`

수동 invalidation:

```powershell
aws cloudfront create-invalidation --distribution-id DISTRIBUTION_ID --paths "/*"
```

### 4.8 Custom domain과 HTTPS
1. ACM에서 `app.example.com` 인증서를 발급한다.
2. CloudFront용 인증서는 `us-east-1`에서 만든다.
3. CloudFront distribution에 Alternate domain name을 추가한다.
4. Route 53에서 `app.example.com` A/AAAA Alias를 CloudFront로 연결한다.

### 4.9 운영 체크리스트
- [ ] S3 bucket public access가 막혀 있음
- [ ] CloudFront OAC가 S3 접근을 담당함
- [ ] `/`, `/painting`, `/studio/...`, `/admin/...` 새로고침 동작
- [ ] 배포 후 invalidation 자동화
- [ ] `index.html`과 hashed asset의 cache policy 분리

## 5. Backend 배포: ECS Fargate + ALB

FastAPI backend는 Docker image로 만든 뒤 ECR에 저장하고, ECS Fargate task로 실행한다. 외부 HTTPS 트래픽은 ALB가 받고 ECS task로 전달한다.

### 5.1 적합한 이유
- FastAPI + Python native dependency를 container로 묶기 쉽다.
- projection 처리에 CPU와 메모리가 필요하다.
- API task와 worker task를 나눌 수 있다.
- S3, RDS, SQS, CloudWatch와 운영 구조가 잘 맞는다.

### 5.2 backend가 준비해야 할 것
상용 배포 전 backend에 다음 설정을 추가하는 것이 좋다.

- `/health` endpoint
- 환경 변수 기반 설정
- `DATABASE_URL`
- `AWS_REGION`
- `S3_ASSET_BUCKET`
- `S3_ASSET_PREFIX`
- `COGNITO_USER_POOL_ID`
- `COGNITO_APP_CLIENT_ID`
- `CORS_ALLOWED_ORIGINS`
- `LOG_LEVEL`
- `STATIC_ASSET_BASE_URL`

현재 `/api/models`가 살아있는지로 health check를 임시 처리할 수 있지만, 상용에서는 `/health`를 별도로 둔다.

### 5.3 Dockerfile 예시
backend 폴더에 Dockerfile이 없다면 다음 형태를 기준으로 만든다.

```dockerfile
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
```

실제 entrypoint는 현재 backend 구조에 맞춰 검증해야 한다. `main.py`가 `create_app()` factory를 제공하므로 `--factory` 방식이 적합하다.

### 5.4 ECR repository 생성
ECR 콘솔에서 private repository를 만든다.

```text
deeping-api
```

CLI 예시:

```powershell
aws ecr create-repository --repository-name deeping-api --region ap-northeast-2
```

### 5.5 Docker image build and push
AWS account id를 확인한다.

```powershell
aws sts get-caller-identity
```

ECR 로그인:

```powershell
aws ecr get-login-password --region ap-northeast-2 | docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.ap-northeast-2.amazonaws.com
```

Build:

```powershell
cd backend
docker build -t deeping-api:latest .
```

Tag:

```powershell
docker tag deeping-api:latest ACCOUNT_ID.dkr.ecr.ap-northeast-2.amazonaws.com/deeping-api:latest
```

Push:

```powershell
docker push ACCOUNT_ID.dkr.ecr.ap-northeast-2.amazonaws.com/deeping-api:latest
```

운영에서는 `latest`만 쓰지 말고 git commit hash 또는 release tag를 같이 쓴다.

```text
deeping-api:2026-05-03-001
deeping-api:git-abcdef1
```

### 5.6 VPC 구성
초기 학습용과 상용 권장 구성을 구분한다.

#### 학습용 최소 구성
- Public subnet 2개
- ALB public
- ECS task public IP 할당
- RDS는 가능하면 private

장점은 단순함이다. 단점은 보안과 운영 확장성이 약하다.

#### 상용 권장 구성
- Public subnet 2개: ALB, NAT Gateway
- Private subnet 2개: ECS API task, ECS Worker task, RDS
- RDS subnet group: private subnet만 포함
- Security group으로 접근 제한
- 가능하면 VPC endpoint로 S3, ECR, CloudWatch 접근 최적화

NAT Gateway는 비용이 발생한다. 초기 비용을 줄이고 싶으면 public subnet의 ECS task + 엄격한 security group으로 시작할 수 있지만, production 기준은 private subnet이 더 낫다.

### 5.7 Security Group 설계

#### ALB security group
Inbound:
- `80` from `0.0.0.0/0`
- `443` from `0.0.0.0/0`

Outbound:
- ECS service security group의 `8000`

#### ECS API security group
Inbound:
- `8000` from ALB security group

Outbound:
- RDS `5432`
- HTTPS `443` to AWS services
- S3 endpoint 또는 internet egress

#### RDS security group
Inbound:
- `5432` from ECS API security group
- `5432` from ECS Worker security group

Outbound:
- 기본 허용

### 5.8 RDS PostgreSQL 생성
RDS 콘솔에서 PostgreSQL DB를 만든다.

초기 production 권장:
- Engine: PostgreSQL
- Template: Production 또는 Dev/Test
- DB instance class: `db.t4g.micro` 또는 `db.t4g.small`에서 시작
- Storage: gp3 20GB 이상
- Public access: No
- Multi-AZ: production에서는 켬, 비용 절감 pilot에서는 끔
- Backup retention: 7일 이상
- Deletion protection: production에서는 켬
- Master password: Secrets Manager 사용 권장

DB 접속 정보는 Secrets Manager에 저장한다.

예시 secret:

```json
{
  "username": "deeping_app",
  "password": "replace-me",
  "host": "deeping-prod-postgres.xxxxxx.ap-northeast-2.rds.amazonaws.com",
  "port": 5432,
  "dbname": "deeping"
}
```

backend의 `DATABASE_URL` 예시:

```text
postgresql+psycopg://deeping_app:PASSWORD@HOST:5432/deeping
```

### 5.9 S3 asset bucket 생성
모델 원본, projection 결과, painted texture, canvas state, thumbnail을 저장할 bucket을 만든다.

예시:

```text
deeping-prod-assets-{account_id}
```

권장 prefix:

```text
models/source/{model_id}/...
models/processed/{model_id}/{version}/...
artworks/{user_id}/{artwork_id}/...
jobs/{job_id}/...
exports/{artwork_id}/...
```

Bucket 설정:
- Block public access: 켬
- Versioning: 켬
- Encryption: 켬
- Lifecycle: 임시 job 파일은 7일 또는 30일 뒤 삭제

public asset은 S3를 직접 열지 말고 CloudFront 또는 pre-signed URL 전략을 쓴다.

### 5.10 IAM role

#### ECS task execution role
ECS agent가 ECR image pull, CloudWatch log write 등을 하려면 execution role이 필요하다.

기본 policy:
- `AmazonECSTaskExecutionRolePolicy`

Secrets Manager 값을 environment secret으로 주입하려면 secret read 권한도 추가한다.

#### ECS task role
애플리케이션 코드가 AWS API를 호출할 때 쓰는 role이다.

필요 권한:
- S3 read/write for asset bucket
- SQS send/receive/delete for job queue
- Secrets Manager read for DB/app secrets
- CloudWatch custom metrics put, 필요 시

task execution role과 task role을 혼동하지 않는다. application code 권한은 task role에 둔다.

### 5.11 ECS cluster 생성
ECS 콘솔에서 cluster를 만든다.

- Cluster name: `deeping-prod`
- Infrastructure: AWS Fargate

### 5.12 CloudWatch log group 생성
예시:

```text
/ecs/deeping-api-prod
/ecs/deeping-worker-prod
```

초기 retention:
- dev: 7일
- staging: 14일
- prod: 30일 이상

### 5.13 Task definition 생성
API task definition 예시:

- Launch type: Fargate
- OS/Architecture: Linux/x86_64 또는 Linux/ARM64
- CPU: 0.5 vCPU부터 시작
- Memory: 1GB부터 시작
- Container name: `api`
- Image: `ACCOUNT_ID.dkr.ecr.ap-northeast-2.amazonaws.com/deeping-api:TAG`
- Container port: `8000`
- Log driver: awslogs

Environment variables:

```text
APP_ENV=prod
AWS_REGION=ap-northeast-2
S3_ASSET_BUCKET=deeping-prod-assets-{account_id}
STATIC_ASSET_BASE_URL=https://assets.example.com
CORS_ALLOWED_ORIGINS=https://app.example.com
LOG_LEVEL=info
```

Secrets:

```text
DATABASE_URL=arn:aws:secretsmanager:...
COGNITO_USER_POOL_ID=arn:aws:secretsmanager:...
COGNITO_APP_CLIENT_ID=arn:aws:secretsmanager:...
```

### 5.14 Target group 생성
ALB target group을 만든다.

- Target type: `IP`
- Protocol: HTTP
- Port: `8000`
- VPC: ECS service와 동일 VPC
- Health check path: `/health`
- Success codes: `200`

아직 `/health`가 없다면 임시로 `/api/models`를 쓸 수 있다. 하지만 모델 파일 상태에 따라 실패할 수 있으므로 빠르게 `/health`를 추가하는 편이 좋다.

### 5.15 ALB 생성
Application Load Balancer를 만든다.

- Scheme: Internet-facing
- Listener: HTTP 80, HTTPS 443
- Subnets: public subnet 2개 이상
- Security group: ALB security group

HTTP 80 listener는 HTTPS 443으로 redirect한다.

HTTPS listener:
- ACM certificate 연결
- Default action: target group으로 forward

### 5.16 ECS service 생성
ECS cluster에서 service를 만든다.

- Launch type: Fargate
- Service name: `deeping-api-prod`
- Desired tasks:
  - pilot: 1
  - prod: 2 이상
- Deployment:
  - rolling update
- Networking:
  - private subnet 권장
  - ECS API security group
- Load balancing:
  - Application Load Balancer
  - target group 연결

배포 후 Target group health가 healthy인지 확인한다.

### 5.17 Domain 연결
Route 53에서 record를 만든다.

```text
api.example.com -> ALB alias
```

외부 DNS를 쓰면 ALB DNS name으로 CNAME을 만든다.

### 5.18 CORS 설정
backend가 frontend origin을 허용해야 한다.

허용 origin 예시:

```text
https://app.example.com
https://main.xxxxxx.amplifyapp.com
```

운영에서 `*`는 피한다. 특히 인증 cookie 또는 Authorization header를 쓰는 경우 origin을 명시한다.

### 5.19 ECS 배포 업데이트
새 image를 push한 뒤 ECS service를 업데이트한다.

```powershell
aws ecs update-service `
  --cluster deeping-prod `
  --service deeping-api-prod `
  --force-new-deployment
```

실제 운영에서는 task definition revision을 새로 만들고 service가 그 revision을 사용하게 한다.

### 5.20 운영 체크리스트
- [ ] ALB target group healthy
- [ ] `https://api.example.com/health` 응답 200
- [ ] `https://api.example.com/api/models` 응답 확인
- [ ] CloudWatch logs에 request log 출력
- [ ] ECS task restart loop 없음
- [ ] RDS 연결 성공
- [ ] S3 read/write 성공
- [ ] frontend에서 API 호출 성공
- [ ] CORS error 없음

## 6. Projection worker 분리

현재 projection은 API 요청 중 직접 처리될 수 있다. 상용에서는 긴 작업이 API 응답을 막지 않도록 worker로 분리한다.

### 6.1 권장 흐름
```text
Admin uploads model package
  -> API validates metadata
  -> API creates processing_jobs row
  -> API sends SQS message
  -> Worker receives message
  -> Worker downloads source assets from S3
  -> Worker runs projection
  -> Worker uploads generated assets to S3
  -> Worker updates DB job status and model version
```

### 6.2 SQS queue
Queue 예시:

```text
deeping-projection-prod
```

권장 설정:
- Visibility timeout: projection 평균 처리 시간보다 길게 설정
- Dead-letter queue: 사용
- Max receive count: 3 또는 5

### 6.3 Worker task definition
API와 같은 Docker image를 쓰되 command를 다르게 둘 수 있다.

예시:

```text
python -m workers.projection_worker
```

Worker environment:

```text
SQS_PROJECTION_QUEUE_URL=https://sqs.ap-northeast-2.amazonaws.com/...
S3_ASSET_BUCKET=deeping-prod-assets-{account_id}
DATABASE_URL=...
```

### 6.4 Worker service scaling
초기:
- Desired count: 1

성장 후:
- Queue depth 기준 auto scaling
- CPU/memory 기준 보조 scaling

## 7. 정적 asset 제공 방식

모델과 texture 파일은 사용자가 직접 받는 큰 파일이 될 수 있으므로 API 서버가 파일을 중계하지 않는 편이 좋다.

권장:
- 원본과 결과물은 S3에 저장
- 공개 asset은 CloudFront로 제공
- 비공개 artwork는 pre-signed URL 또는 인증된 API로 접근 제어

CloudFront domain 예시:

```text
https://assets.example.com/models/processed/...
```

DB에는 실제 URL 전체보다 bucket/key/version을 저장하는 것이 좋다. URL은 backend가 정책에 따라 생성한다.

## 8. Cognito 인증 연결 개요

초기에는 Cognito User Pool을 만든다.

권장:
- Email login
- Email verification
- Password policy 설정
- App client 생성
- Hosted UI 또는 frontend custom UI 선택

Backend는 Cognito JWT를 검증한다.

중요한 점:
- Cognito group만으로 모든 제품 권한을 표현하지 않는다.
- role, permission, subscription, quota는 DB에서 관리한다.
- Cognito는 identity provider로 두고, 제품 권한은 backend DB에서 최종 판단한다.

## 9. 운영 모니터링

최소 알람:
- ALB 5xx count
- ECS task stopped count
- ECS CPU/memory high
- Target group unhealthy host count
- RDS CPU/storage/connection high
- SQS oldest message age
- S3 4xx/5xx 증가
- CloudWatch log error keyword count

대시보드:
- API latency p50/p95
- API 4xx/5xx
- projection job success/failure
- save paint success/failure
- S3 storage size
- monthly estimated charge

## 10. 자주 나는 문제

### frontend는 뜨는데 API 호출이 실패한다
확인:
- `VITE_API_BASE_URL`이 올바른가
- backend CORS origin에 frontend domain이 있는가
- ALB target group이 healthy인가
- HTTPS certificate가 유효한가

### ALB target이 unhealthy다
확인:
- health check path가 실제 존재하는가
- container port가 `8000`인가
- ECS security group inbound가 ALB security group에서 열려 있는가
- task log에 startup error가 있는가

### ECS task가 image를 못 가져온다
확인:
- task execution role에 ECR pull 권한이 있는가
- private subnet이면 NAT Gateway 또는 VPC endpoint가 있는가
- ECR image tag가 실제 존재하는가

### RDS 연결이 안 된다
확인:
- RDS public access가 꺼져 있어도 ECS와 같은 VPC/private subnet에서 접근 가능한가
- RDS security group inbound가 ECS security group을 허용하는가
- DB username/password/host/port/dbname이 맞는가
- RDS subnet group이 올바른가

### S3 asset이 403이다
확인:
- CloudFront OAC가 설정되어 있는가
- S3 bucket policy가 CloudFront distribution ARN을 허용하는가
- S3 object key가 DB에 저장된 key와 같은가
- private asset인데 public URL을 만들고 있지 않은가

## 11. 초기 배포 최소 성공 기준

1. `https://api.example.com/health`가 200을 반환한다.
2. `https://api.example.com/api/models`가 정상 JSON을 반환한다.
3. `https://app.example.com`에서 모델 목록이 보인다.
4. paint 저장 후 S3에 결과 asset이 생긴다.
5. CloudWatch에서 request log와 error log를 볼 수 있다.
6. RDS에 user/model/artwork/job metadata가 저장된다.
7. projection 작업은 API 요청 시간과 분리되어 job 상태로 추적된다.

