import { env } from '../config/env';
import { getAuthToken } from '../lib/authSession';
import { getGuestSession } from '../lib/guestSession';

export type ApiErrorShape = {
  status: number;
  message: string;
  details?: unknown;
  requestId?: string | null;
};

export class ApiError extends Error {
  status: number;
  details?: unknown;
  requestId?: string | null;

  constructor(error: ApiErrorShape) {
    super(error.message);
    this.name = 'ApiError';
    this.status = error.status;
    this.details = error.details;
    this.requestId = error.requestId;
  }
}

type RequestOptions = RequestInit & {
  timeoutMs?: number;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 18_000);
  const requestId = createRequestId();
  const guestSession = getGuestSession();
  const authToken = getAuthToken();

  try {
    const response = await fetch(`${env.apiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'X-Request-Id': requestId,
        'X-Guest-Session-Id': guestSession.id,
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...options.headers,
      },
    });

    const responseRequestId = response.headers.get('x-request-id') ?? requestId;
    const contentType = response.headers.get('content-type') ?? '';
    const payload = contentType.includes('application/json') ? await response.json() : await response.text();

    if (!response.ok) {
      throw new ApiError({
        status: response.status,
        message: extractMessage(payload) ?? `Request failed with ${response.status}`,
        details: payload,
        requestId: responseRequestId,
      });
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError({ status: 408, message: 'The request timed out.' });
    }

    throw new ApiError({
      status: 0,
      message: error instanceof Error ? error.message : 'Network request failed.',
      details: error,
    });
  } finally {
    window.clearTimeout(timeout);
  }
}

function extractMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return typeof payload === 'string' ? payload : null;
  }

  const record = payload as Record<string, unknown>;
  if (record.error && typeof record.error === 'object') {
    const nestedMessage = (record.error as Record<string, unknown>).message;
    if (typeof nestedMessage === 'string') return nestedMessage;
  }
  const message = record.message ?? record.error ?? record.detail;
  return typeof message === 'string' ? message : null;
}

function createRequestId() {
  if ('crypto' in window && 'randomUUID' in window.crypto) {
    return window.crypto.randomUUID();
  }

  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
