import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { useArtworksQuery } from '../../entities/artwork/hooks';
import { trackEvent } from '../../shared/lib/analytics';
import { getAuthClaims } from '../../shared/lib/authSession';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { StatusBadge } from '../../shared/ui/StatusBadge';

export function GalleryPage({ embedded = false }: { embedded?: boolean }) {
  const artworksQuery = useArtworksQuery();
  const artworks = artworksQuery.data ?? [];
  const authClaims = getAuthClaims();

  useEffect(() => {
    if (artworksQuery.isSuccess) {
      trackEvent('artwork_gallery_opened', { count: artworks.length });
    }
  }, [artworks.length, artworksQuery.isSuccess]);

  return (
    <>
      {!embedded ? (
        <section className="page-heading page-heading--compact">
          <p className="eyebrow">Gallery</p>
          <h1>Saved artwork.</h1>
          <p>
            {authClaims
              ? 'Artwork saved to your member account appears here.'
              : 'Guest artwork from this browser session appears here.'}
          </p>
        </section>
      ) : null}

      {artworksQuery.isLoading ? (
        <EmptyState title="Loading gallery" message="Getting your saved artwork ready." />
      ) : artworksQuery.isError ? (
        <EmptyState
          title="Gallery could not load"
          message={artworksQuery.error.message}
          action={
            <Button icon={<RefreshCw size={18} />} onClick={() => artworksQuery.refetch()}>
              Retry
            </Button>
          }
        />
      ) : artworks.length === 0 ? (
        <EmptyState title="No saved artwork yet" message="Save a 3D painting and it will appear here." action={<Button asLink="/painting">Start painting</Button>} />
      ) : (
        <div className="artwork-grid">
          {artworks.map((artwork) => (
            <article className="artwork-card" key={artwork.id}>
              <div className="artwork-card__media">
                {artwork.paintedUrl ? <img src={artwork.paintedUrl} alt="" /> : <div className="model-card__fallback" />}
              </div>
              <div className="artwork-card__content">
                <StatusBadge label={artwork.visibility} tone="neutral" />
                <h2>{artwork.title}</h2>
                <p>
                  {artwork.modelName} · {artwork.axis}
                </p>
                <p>{formatDate(artwork.updatedAt)}</p>
              </div>
              <div className="artwork-card__actions">
                <Button asLink={`/studio/${encodeURIComponent(artwork.modelSlug)}?axis=${artwork.axis}&resume=1`}>
                  Resume
                </Button>
                <Link to="/painting">Choose another model</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function formatDate(value: string) {
  if (!value) return 'Saved recently';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Saved recently';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
