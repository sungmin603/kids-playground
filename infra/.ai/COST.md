# AWS 예상 비용 계획

## 전제
- 기준일: 2026-05-03
- 가격은 AWS 공식 pricing page를 확인해 작성한 추정치다.
- 실제 비용은 리전, 트래픽, 이미지 크기, 로그량, NAT 사용량, 환율, 세금, free tier 적용 여부에 따라 달라진다.
- 아래 계산은 주로 AWS 공개 예시가 많은 `us-east-1` 기준 단가를 참고했다. 서울 리전(`ap-northeast-2`)은 서비스별로 더 비쌀 수 있으므로, 최종 배포 전 AWS Pricing Calculator로 재산정해야 한다.
- 원화 환산은 문서에 고정하지 않는다. USD 청구 후 카드사/세금/환율에 따라 달라지기 때문이다.

## 주요 단가 참고

### Frontend Hosting
- Amplify Hosting:
  - Standard build: 0.01 USD/min
  - CDN storage: 0.023 USD/GB-month
  - data transfer out: 0.15 USD/GB served
  - free tier: build 1,000분, storage 5GB, transfer 15GB 등 조건 존재

### Backend Compute
- Fargate Linux x86 US East 예시:
  - CPU: 0.000011244 USD/vCPU-second
  - Memory: 0.000001235 USD/GB-second
- 24시간 30.4일 실행 기준 대략:
  - 0.25 vCPU / 0.5GB task: 약 9 USD/month
  - 0.5 vCPU / 1GB task: 약 18 USD/month
  - 1 vCPU / 2GB task: 약 36 USD/month

### Load Balancer
- Application Load Balancer US East 예시:
  - hourly charge: 0.0225 USD/hour
  - LCU charge: 0.008 USD/LCU-hour
  - 낮은 트래픽에서도 보통 최소 22 USD/month 안팎을 잡는 것이 안전하다.

### Storage / CDN
- S3 Standard:
  - 소규모 구간에서 흔히 0.023 USD/GB-month 수준으로 산정한다.
  - request, lifecycle, retrieval, transfer 비용은 별도다.
- CloudFront:
  - 모든 고객에게 월 1TB data transfer out, 1,000만 HTTP/HTTPS requests free tier가 적용되는 항목이 있다.
  - free tier를 넘으면 지역/요청 유형별 단가가 붙는다.

### Auth
- Cognito:
  - Lite/Essentials tier는 직접 로그인/social identity 기준 10,000 MAU free tier가 있다.
  - Plus tier는 free tier가 없다.
  - SMS/SES email은 별도 과금이다.

### Monitoring / Security
- CloudWatch Logs:
  - logs ingestion은 예시상 0.50 USD/GB 수준으로 산정한다.
  - logs storage, Logs Insights query, custom metric, alarm은 별도다.
- WAF:
  - web ACL 5 USD/month
  - rule 1 USD/month
  - request 0.60 USD/million 수준의 기본 과금 예시가 있다.
- Route 53:
  - hosted zone: 첫 25개는 0.50 USD/zone-month
- Public IPv4:
  - public IPv4 address는 0.005 USD/IP-hour 과금 대상이 될 수 있다.

## 비용 시나리오

### 시나리오 A: 저비용 파일럿
목적:
- 내부 테스트, 소규모 베타, 빠른 검증
- 고가용성보다 비용 절감 우선

구성:
- Frontend: Amplify Hosting
- Backend: ECS Fargate API 1 task 또는 EC2 단일 서버
- DB: RDS PostgreSQL micro/small 또는 초기에는 managed DB 최소 사양
- Assets: S3
- CDN: Amplify 기본 CDN 또는 CloudFront
- Auth: Cognito Lite/Essentials
- Worker: 필요할 때만 실행하는 Fargate task 또는 수동 처리
- WAF/NAT/Multi-AZ는 초기 생략 가능

월 예상:
```text
Frontend Amplify             5 ~ 15 USD
Fargate API 0.5vCPU/1GB      18 USD
ALB                          22 ~ 30 USD
RDS PostgreSQL 최소 사양      15 ~ 40 USD
S3/ECR/CloudWatch             5 ~ 20 USD
Route 53/ACM                  1 ~ 2 USD
Cognito                       0 USD부터 시작 가능
예상 합계                     65 ~ 125 USD/month
```

주의:
- ALB가 항상 켜지는 고정 비용이므로 트래픽이 매우 적으면 비용에서 큰 비중을 차지한다.
- NAT Gateway를 넣으면 최소 30 USD/month 이상이 추가될 수 있으므로 파일럿에서는 피하는 것이 좋다.
- 단일 task는 장애 시 서비스가 잠시 중단될 수 있다.

### 시나리오 B: 초기 상용 Production 권장안
목적:
- 실제 사용자 대상 상용 운영
- API와 worker 분리
- DB/asset source of truth 정립

구성:
- Frontend: S3 + CloudFront 또는 Amplify Hosting
- Backend API: ECS Fargate service 2 tasks
- Worker: SQS + ECS Fargate worker 1 task 또는 on-demand worker
- DB: RDS PostgreSQL Single-AZ 또는 작은 Multi-AZ
- Storage: S3 model/artwork bucket
- CDN: CloudFront
- Auth: Cognito
- Logs/metrics: CloudWatch
- Security: WAF basic rule, least-privilege IAM

월 예상:
```text
Frontend hosting/CDN          5 ~ 40 USD
ECS API 2 tasks               36 ~ 75 USD
ECS worker                    5 ~ 40 USD
ALB                           22 ~ 40 USD
RDS PostgreSQL                40 ~ 160 USD
S3 assets/artworks            5 ~ 50 USD
CloudWatch                    10 ~ 40 USD
WAF basic                     10 ~ 30 USD
Route 53/ACM/ECR/Secrets       3 ~ 20 USD
예상 합계                     130 ~ 455 USD/month
```

주의:
- Multi-AZ RDS, NAT Gateway 2개, WAF managed rules를 넣으면 상단에 가까워진다.
- projection worker를 항상 켜지 않고 queue 기반으로 필요한 만큼 실행하면 비용을 줄일 수 있다.
- CloudFront free tier 안에 들어오면 CDN 비용은 매우 낮을 수 있다.

### 시나리오 C: 성장 단계
목적:
- 회원/프리미엄/공개 갤러리/관리자 운영이 본격화
- 안정성과 운영 관측 우선

구성:
- ECS API autoscaling
- ECS worker autoscaling
- RDS Multi-AZ + automated backup
- S3 lifecycle policy
- CloudFront + WAF
- Cognito + SES/SNS
- CloudWatch dashboards/alarms
- CI/CD pipeline
- staging/prod 분리

월 예상:
```text
Frontend/CDN/WAF              50 ~ 250 USD
ECS API/Worker                150 ~ 600 USD
RDS PostgreSQL                150 ~ 500 USD
S3/CloudFront data            50 ~ 500 USD
CloudWatch/Logs/Alarms        30 ~ 200 USD
NAT/VPC endpoints/Networking  70 ~ 250 USD
CI/CD/Secrets/ECR             10 ~ 80 USD
예상 합계                     510 ~ 2,380 USD/month
```

주의:
- 이미지/모델 asset 다운로드량이 비용을 크게 좌우한다.
- 공개 갤러리와 공유 링크가 늘면 CloudFront/S3 request와 transfer 비용이 증가한다.
- 로그를 과하게 남기면 CloudWatch 비용이 빠르게 증가한다.

## 비용 최적화 원칙
- 초기에는 NAT Gateway를 피하거나 최소화한다.
- S3 lifecycle로 오래된 guest draft와 임시 projection 파일을 정리한다.
- CloudFront cache policy를 적극 사용해 S3/API origin 부하를 줄인다.
- projection worker는 항상 켜두기보다 queue 기반 on-demand/scheduled 처리로 시작한다.
- RDS는 처음부터 과하게 키우지 말고 monitoring 후 확장한다.
- CloudWatch log retention을 7~30일로 제한하고 장기 보관은 S3 archive로 보낸다.
- 개발/staging 환경은 야간 중지 또는 scale-to-zero 전략을 검토한다.
- WAF managed rule은 필요한 것부터 단계적으로 켠다.
- AWS Budgets와 cost anomaly detection을 첫날부터 설정한다.

## 필수 비용 알림
- 월 50 USD, 100 USD, 300 USD, 500 USD budget threshold
- NAT Gateway 비용 발생 알림
- CloudWatch Logs 급증 알림
- S3/CloudFront data transfer 급증 알림
- RDS storage autoscaling 증가 알림
- WAF request 급증 알림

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
