import { ShieldAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { trackEvent } from '../../shared/lib/analytics';
import { Button } from '../../shared/ui/Button';

type PermissionDeniedPageProps = {
  feature?: string;
  reason?: string;
};

export function PermissionDeniedPage({
  feature = 'admin',
  reason = 'This area is not enabled for the current frontend environment.',
}: PermissionDeniedPageProps) {
  const location = useLocation();

  useEffect(() => {
    trackEvent('permission_denied_viewed', {
      feature,
      route: location.pathname,
      reason,
    });
  }, [feature, location.pathname, reason]);

  return (
    <section className="access-state" role="alert">
      <div className="access-state__icon">
        <ShieldAlert size={28} aria-hidden />
      </div>
      <p className="eyebrow">Access</p>
      <h1>Admin tools are unavailable.</h1>
      <p>{reason}</p>
      <Button asLink="/">Go home</Button>
      <Link to="/painting">Open 3D Painting</Link>
    </section>
  );
}
