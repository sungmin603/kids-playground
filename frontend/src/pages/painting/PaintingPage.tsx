import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useModelsQuery } from '../../entities/model/hooks';
import { trackEvent } from '../../shared/lib/analytics';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ModelSelector } from '../../widgets/model-selector/ModelSelector';
import { GalleryPage } from '../gallery/GalleryPage';

export function PaintingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'gallery' ? 'gallery' : 'models';
  const modelsQuery = useModelsQuery();
  const models = modelsQuery.data ?? [];

  useEffect(() => {
    if (modelsQuery.isSuccess) {
      trackEvent('model_list_loaded', { count: models.length });
    }
  }, [models.length, modelsQuery.isSuccess]);

  return (
    <>
      <section className="page-heading page-heading--compact">
        <p className="eyebrow">3D Painting</p>
        <h1>{view === 'gallery' ? 'Saved paintings.' : 'Choose a model.'}</h1>
        <div className="service-subnav" role="tablist" aria-label="3D Painting views">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'models'}
            onClick={() => setSearchParams({})}
          >
            Models
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'gallery'}
            onClick={() => setSearchParams({ view: 'gallery' })}
          >
            Gallery
          </button>
        </div>
      </section>

      {view === 'gallery' ? (
        <GalleryPage embedded />
      ) : modelsQuery.isLoading ? (
        <EmptyState title="Loading models" message="Getting the model cards ready." />
      ) : modelsQuery.isError ? (
        <EmptyState
          title="Models could not load"
          message={modelsQuery.error.message}
          action={
            <Button icon={<RefreshCw size={18} />} onClick={() => modelsQuery.refetch()}>
              Retry
            </Button>
          }
        />
      ) : models.length === 0 ? (
        <EmptyState title="No models are ready" message="Ready models will appear here." />
      ) : (
        <ModelSelector models={models} />
      )}
    </>
  );
}
