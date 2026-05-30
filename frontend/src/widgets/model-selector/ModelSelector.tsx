import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { Box } from 'lucide-react';
import { ModelSummary } from '../../entities/model/types';
import { getPreferredAxis } from '../../entities/model/defaultAxis';
import { getModelStatusLabel, getModelStatusTone } from '../../entities/model/status';
import { StatusBadge } from '../../shared/ui/StatusBadge';

type ModelSelectorProps = {
  models: ModelSummary[];
};

export function ModelSelector({ models }: ModelSelectorProps) {
  return (
    <div className="model-grid">
      {models.map((model) => (
        model.isReady ? (
          <Link
            key={model.slug}
            className="model-card model-card--clickable"
            to={`/studio/${encodeURIComponent(model.slug)}?axis=${getPreferredAxis(model)}&fresh=1`}
          >
            <ModelCardContent model={model} />
          </Link>
        ) : (
          <article key={model.slug} className="model-card" aria-disabled="true">
            <ModelCardContent model={model} />
          </article>
        )
      ))}
    </div>
  );
}

function ModelCardContent({ model }: { model: ModelSummary }) {
  const thumbnailUrl = useMemo(() => (model.thumbnailUrl ? withViewCacheBust(model.thumbnailUrl) : undefined), [model.thumbnailUrl]);

  return (
    <>
      <div className="model-card__media">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <div className="model-card__fallback">
            <Box size={42} aria-hidden />
          </div>
        )}
      </div>
      <div className="model-card__content">
        <h2>{model.name}</h2>
        {model.isReady ? null : (
          <>
            <StatusBadge label={getModelStatusLabel(model.status, model.isReady)} tone={getModelStatusTone(model.status, model.isReady)} />
            <p>This model is not ready yet.</p>
          </>
        )}
      </div>
    </>
  );
}

function withViewCacheBust(url: string) {
  if (url.startsWith('data:')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}view=${Date.now()}`;
}
