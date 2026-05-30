const STORAGE_KEY = 'deeping:guest-session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

type StoredGuestSession = {
  id: string;
  startedAt: number;
  expiresAt: number;
};

export function getGuestSession() {
  const now = Date.now();
  const current = readStoredSession();

  if (current && current.expiresAt > now) {
    return current;
  }

  const next: StoredGuestSession = {
    id: createSessionId(),
    startedAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  writeStoredSession(next);
  return next;
}

export function getUserState() {
  return 'guest';
}

function readStoredSession(): StoredGuestSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGuestSession>;
    if (!parsed.id || !parsed.startedAt || !parsed.expiresAt) return null;
    return {
      id: parsed.id,
      startedAt: parsed.startedAt,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredGuestSession) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable in privacy modes. Analytics should never block the app.
  }
}

function createSessionId() {
  if ('crypto' in window && 'randomUUID' in window.crypto) {
    return window.crypto.randomUUID();
  }

  return `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
