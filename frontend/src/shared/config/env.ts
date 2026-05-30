export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '',
  kidsBookApiBaseUrl:
    import.meta.env.VITE_KIDS_BOOK_API_BASE_URL?.replace(/\/$/, '') ?? (import.meta.env.DEV ? '/kids-book-api' : ''),
  appEnv: import.meta.env.VITE_APP_ENV ?? 'local',
  enableAdmin: import.meta.env.VITE_ENABLE_ADMIN !== 'false',
  enableAnalytics: import.meta.env.VITE_ENABLE_ANALYTICS === 'true',
  enableWebVitals: import.meta.env.VITE_ENABLE_WEB_VITALS !== 'false',
  cognitoLoginUrl: import.meta.env.VITE_COGNITO_LOGIN_URL ?? '',
  cognitoLogoutUrl: import.meta.env.VITE_COGNITO_LOGOUT_URL ?? '',
  appVersion: import.meta.env.VITE_APP_VERSION ?? 'dev',
};
