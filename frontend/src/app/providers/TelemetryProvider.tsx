import { ReactNode, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { env } from '../../shared/config/env';
import { getGuestSession } from '../../shared/lib/guestSession';
import { markPerformance, trackEvent, trackException } from '../../shared/lib/analytics';
import { startWebVitalsReporting } from '../../shared/lib/webVitals';

export function TelemetryProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const previousRouteRef = useRef<string | null>(null);

  useEffect(() => {
    const guestSession = getGuestSession();
    trackEvent('guest_session_started', {
      guestSessionAgeMs: Date.now() - guestSession.startedAt,
    });
    trackEvent('app_booted', {
      appVersion: env.appVersion,
      appEnv: env.appEnv,
      adminEnabled: env.enableAdmin,
    });

    const handleError = (event: ErrorEvent) => {
      trackException(event.error instanceof Error ? event.error : new Error(event.message), {
        source: 'window_error',
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      trackException(reason instanceof Error ? reason : new Error(String(reason)), {
        source: 'unhandled_rejection',
      });
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    const stopWebVitalsReporting = startWebVitalsReporting();

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      stopWebVitalsReporting();
    };
  }, []);

  useEffect(() => {
    const route = `${location.pathname}${location.search}`;
    markPerformance(`route_view:${route}`);
    trackEvent('route_viewed', {
      route,
      previousRoute: previousRouteRef.current,
    });
    previousRouteRef.current = route;
  }, [location.pathname, location.search]);

  return children;
}
