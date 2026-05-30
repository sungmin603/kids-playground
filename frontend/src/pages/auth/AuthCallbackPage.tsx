import { useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { setAuthToken } from '../../shared/lib/authSession';
import { trackEvent } from '../../shared/lib/analytics';
import { EmptyState } from '../../shared/ui/EmptyState';

export function AuthCallbackPage() {
  const outcome = useMemo(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, '') || window.location.search.replace(/^\?/, ''));
    const token = params.get('id_token') ?? params.get('access_token');

    if (!token) {
      trackEvent('login_failed', { reason: 'missing_token' });
      return 'failed';
    }

    try {
      setAuthToken(token);
      trackEvent('login_completed');
      return 'done';
    } catch {
      trackEvent('login_failed', { reason: 'invalid_token_payload' });
      return 'failed';
    }
  }, []);

  if (outcome === 'done') {
    return <Navigate to="/gallery" replace />;
  }

  if (outcome === 'failed') {
    return <EmptyState title="Sign in could not finish" message="The authentication response was missing a valid token." />;
  }

  return <EmptyState title="Finishing sign in" message="Connecting your Deeping gallery." />;
}
