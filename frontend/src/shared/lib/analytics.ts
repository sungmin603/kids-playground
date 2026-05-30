import { env } from '../config/env';
import { getGuestSession, getUserState } from './guestSession';

type AnalyticsPayload = Record<string, string | number | boolean | null | undefined>;

export function trackEvent(name: string, payload: AnalyticsPayload = {}) {
  if (!env.enableAnalytics) {
    return;
  }

  const guestSession = getGuestSession();

  window.dispatchEvent(
    new CustomEvent('deeping:analytics', {
      detail: {
        name,
        payload: {
          route: window.location.pathname,
          userState: getUserState(),
          guestSessionId: guestSession.id,
          apiBaseUrlMode: env.apiBaseUrl ? 'configured' : 'same-origin',
          ...payload,
          appEnv: env.appEnv,
          appVersion: env.appVersion,
        },
      },
    }),
  );
}

export function trackException(error: Error, payload: AnalyticsPayload = {}) {
  trackEvent('frontend_exception', {
    message: error.message,
    name: error.name,
    ...payload,
  });
}

export function markPerformance(name: string) {
  if (typeof window !== 'undefined' && 'performance' in window) {
    performance.mark(name);
  }
}

export function measurePerformance(name: string, startMark: string, endMark: string) {
  if (typeof window === 'undefined' || !('performance' in window)) {
    return;
  }

  try {
    const measure = performance.measure(name, startMark, endMark);
    trackEvent('performance_measure_recorded', {
      name,
      durationMs: Math.round(measure.duration),
    });
  } catch {
    // Missing marks should not interrupt user actions.
  }
}
