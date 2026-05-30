# Deeping v0.1.0 1차 배포 체크리스트

## 배포 범위
- Frontend: React/Vite SPA production build
- Backend: FastAPI API container
- Storage: v0.1.0은 기존 local static asset 구조 유지
- DB/Auth/Queue: 설정과 코드 기반은 준비되어 있으나 기본 runtime 필수 조건은 아님

## 필수 환경 변수

### Backend
- `APP_ENV=production`
- `APP_VERSION=0.1.0`
- `AUTH_REQUIRED=false`
- `PROJECTION_RENDERER=trimesh`
- `AWS_REGION=ap-northeast-2`

Blender projection을 운영 runtime에서 직접 켤 때만:
- `PROJECTION_RENDERER=blender`
- `BLENDER_EXECUTABLE=/path/to/blender`
- `BLENDER_RENDER_ENGINE=BLENDER_EEVEE_NEXT`
- `BLENDER_RENDER_TIMEOUT_SEC=180`

### Frontend
- `VITE_APP_ENV=production`
- `VITE_APP_VERSION=0.1.0`
- `VITE_API_BASE_URL=https://<api-domain>`
- `VITE_ENABLE_ADMIN=true`
- `VITE_ENABLE_ANALYTICS=false`
- `VITE_ENABLE_WEB_VITALS=true`

## 배포 전 검증
- [x] `backend` py_compile 통과
- [x] `backend` unittest 통과
- [x] `frontend` `yarn typecheck` 통과
- [x] `frontend` `yarn lint` 통과
- [x] `frontend` `yarn test` 통과
- [x] `frontend` `yarn build` 통과
- [x] `/health`가 `status=ok`, `version=0.1.0` 반환
- [x] `/api/models` 응답 확인
- [ ] frontend home route 로드 확인
- [ ] studio route에서 모델 선택, paint, preview 확인
- [ ] save 후 gallery에 artwork 표시 확인
- [ ] admin에서 `renderer=trimesh` processing 확인
- [ ] Blender runtime이 설치된 환경에서는 admin `renderer=blender` processing 별도 확인

## 1차 배포 순서
1. AWS Budget과 비용 알림을 먼저 켠다.
2. backend image를 build/push한다.
3. ECS Fargate API service를 `/health` check와 함께 배포한다.
4. API domain 또는 ALB endpoint를 확정한다.
5. frontend production build에 `VITE_API_BASE_URL`을 주입한다.
6. Amplify Hosting 또는 S3 + CloudFront로 frontend를 배포한다.
7. smoke test를 실행한다.
8. 문제가 있으면 frontend 이전 build 또는 backend 이전 task definition으로 rollback한다.

## v0.1.0 의도적 제한
- local static asset 기반이므로 다중 backend task에서 asset 상태가 공유되지 않는다.
- 운영 traffic을 받기 전 S3 asset storage 전환이 다음 우선순위다.
- RDS는 migration foundation만 준비되어 있으며 local registry가 fallback으로 남아 있다.
- 회원/권한/프리미엄 기능은 MVP 흐름을 막지 않는 수준의 foundation만 포함한다.
