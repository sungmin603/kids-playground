import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Axis } from '../../entities/model/types';
import { useStudioSessionStore } from '../../features/studio-session/store';
import { useModelProjectQuery } from '../../entities/model/hooks';
import { trackEvent } from '../../shared/lib/analytics';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { StudioLayout } from '../../widgets/studio-layout/StudioLayout';

export function StudioPage() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const modelSlug = params.modelSlug ?? '';
  const axisParam = normalizeAxis(searchParams.get('axis'));
  const restoreCanvasState = searchParams.get('resume') === '1';
  const { axis, setAxis, resetSession } = useStudioSessionStore();
  const projectQuery = useModelProjectQuery(modelSlug, axis);

  useEffect(() => {
    resetSession();
    setAxis(axisParam);
  }, [axisParam, resetSession, setAxis]);

  useEffect(() => {
    if (projectQuery.isError) {
      trackEvent('studio_open_failed', { modelSlug, axis });
    }
  }, [axis, modelSlug, projectQuery.isError]);

  if (projectQuery.isLoading) {
    return (
      <>
        <StudioHeading />
        <EmptyState title="Opening studio" message="Loading projection, mapping, and preview assets." />
      </>
    );
  }

  if (projectQuery.isError) {
    return (
      <>
        <StudioHeading />
        <EmptyState
          title="Studio could not open"
          message={projectQuery.error.message}
          action={
            <Button icon={<RefreshCw size={18} />} onClick={() => projectQuery.refetch()}>
              Retry
            </Button>
          }
        />
      </>
    );
  }

  const project = projectQuery.data;

  if (!project) {
    return (
      <>
        <StudioHeading />
        <EmptyState title="Studio unavailable" message="The backend returned an empty model payload." />
      </>
    );
  }

  if (!project.isReady) {
    return (
      <>
        <StudioHeading />
        <EmptyState
          title="This model is not ready"
          message="The backend has not marked the required projection and mapping assets as ready."
          action={<StatusBadge label={project.status} tone={project.status === 'error' ? 'error' : 'processing'} />}
        />
      </>
    );
  }

  return (
    <>
      <StudioHeading title={project.name} />
      <StudioLayout project={project} restoreCanvasState={restoreCanvasState} />
    </>
  );
}

function StudioHeading({ title = 'Studio' }: { title?: string }) {
  return (
    <section className="studio-nameplate">
      <h1>{title}</h1>
    </section>
  );
}

function normalizeAxis(value: string | null): Axis {
  if (value === 'side' || value === 'top') {
    return value;
  }

  return 'front';
}
