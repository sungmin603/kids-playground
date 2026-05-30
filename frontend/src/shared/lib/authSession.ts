const TOKEN_KEY = 'deeping:auth-token';
const CLAIMS_KEY = 'deeping:auth-claims';

export type AuthClaims = {
  sub?: string;
  email?: string;
  exp?: number;
  'cognito:groups'?: string[];
};

export function getAuthToken() {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    const claims = decodeClaims(token);
    if (claims.exp && claims.exp * 1000 < Date.now()) {
      clearAuthSession();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function getAuthClaims(): AuthClaims | null {
  try {
    const raw = window.localStorage.getItem(CLAIMS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthClaims;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string) {
  const claims = decodeClaims(token);
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(CLAIMS_KEY, JSON.stringify(claims));
}

export function clearAuthSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(CLAIMS_KEY);
}

export function getAuthStateLabel() {
  const claims = getAuthClaims();
  return claims?.email ?? (claims?.sub ? 'Member' : 'Guest');
}

function decodeClaims(token: string): AuthClaims {
  const payload = token.split('.')[1];
  if (!payload) return {};
  const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(window.atob(padded)) as AuthClaims;
}
