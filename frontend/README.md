# Deeping Frontend

React/Vite frontend for the Deeping POC. It includes 3D Painting, Gallery,
Story Maker, Story Theater, Printable Maker, Sticker Scene Maker, and Admin
model processing screens.

## Local Development

```powershell
yarn install
yarn dev --host 127.0.0.1 --port 5173
```

## Environment

Copy `.env.example` to `.env.local` for local work.

```text
VITE_APP_ENV=local
VITE_APP_VERSION=0.1.0
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_KIDS_BOOK_API_BASE_URL=http://127.0.0.1:8001
VITE_DEV_KIDS_BOOK_PROXY_TARGET=http://127.0.0.1:8001
VITE_ENABLE_ADMIN=true
VITE_ENABLE_ANALYTICS=false
VITE_ENABLE_WEB_VITALS=true
```

For AWS Amplify Hosting or S3 + CloudFront, set the API variables to the public
backend URLs.

When `VITE_KIDS_BOOK_API_BASE_URL` is empty during Vite development, the app
uses `/kids-book-api` and proxies it to `VITE_DEV_KIDS_BOOK_PROXY_TARGET`.

## Verification

```powershell
yarn typecheck
yarn lint
yarn test
yarn build
```

Production output is written to `dist/`.
