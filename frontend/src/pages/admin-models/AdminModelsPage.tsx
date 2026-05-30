import { ChangeEvent, useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Axis, ProjectionRenderer } from '../../entities/model/types';
import { getPreferredAxis, setStoredAxis } from '../../entities/model/defaultAxis';
import { useModelsQuery } from '../../entities/model/hooks';
import { modelQueryKeys, processModel } from '../../entities/model/api';
import { getModelStatusLabel, getModelStatusTone } from '../../entities/model/status';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Panel } from '../../shared/ui/Panel';
import { StatusBadge } from '../../shared/ui/StatusBadge';

export function AdminModelsPage() {
  const modelsQuery = useModelsQuery();
  const models = modelsQuery.data ?? [];
  const queryClient = useQueryClient();
  const [defaultAxisMap, setDefaultAxisMap] = useState<Record<string, Axis>>({});
  const [rendererMap, setRendererMap] = useState<Record<string, ProjectionRenderer>>({});
  const [extractErrorMap, setExtractErrorMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const sourceModels = modelsQuery.data ?? [];
    setDefaultAxisMap(
      Object.fromEntries(sourceModels.map((model) => [model.slug, getPreferredAxis(model)])),
    );
    setRendererMap((current) => ({
      ...Object.fromEntries(sourceModels.map((model) => [model.slug, current[model.slug] ?? 'trimesh'])),
    }));
  }, [modelsQuery.data]);

  const extractMutation = useMutation({
    mutationFn: ({ sourcePath, axis, renderer }: { sourcePath: string; axis: Axis; renderer: ProjectionRenderer }) => processModel(sourcePath, axis, renderer),
    onSuccess: async (_, variables) => {
      setExtractErrorMap((current) => {
        const next = { ...current };
        delete next[variables.sourcePath];
        return next;
      });
      await queryClient.invalidateQueries({ queryKey: modelQueryKeys.list });
    },
  });

  return (
    <>
      <section className="page-heading">
        <p className="eyebrow">Admin</p>
        <h1>Model settings</h1>
        <p>Set the default view that opens when a child taps a model card.</p>
      </section>

      {modelsQuery.isLoading ? (
        <EmptyState title="Loading model status" message="Fetching backend model readiness." />
      ) : modelsQuery.isError ? (
        <EmptyState title="Admin data unavailable" message={modelsQuery.error.message} />
      ) : (
        <Panel title="Models">
          <div className="model-grid">
            {models.map((model) => (
              <article key={model.slug} className="model-card">
                <div className="model-card__content">
                  <StatusBadge label={getModelStatusLabel(model.status, model.isReady)} tone={getModelStatusTone(model.status, model.isReady)} />
                  <h2>{model.name}</h2>
                  <p>{model.slug}</p>
                  <label className="admin-field">
                    Default axis
                    <select
                      className="admin-select"
                      value={defaultAxisMap[model.slug] ?? 'front'}
                      onChange={(event) => handleAxisChange(model.slug, event)}
                    >
                      <option value="front">Front</option>
                      <option value="side">Side</option>
                      <option value="top">Top</option>
                    </select>
                  </label>
                  <label className="admin-field">
                    Renderer
                    <select
                      className="admin-select"
                      value={rendererMap[model.slug] ?? 'trimesh'}
                      onChange={(event) => handleRendererChange(model.slug, event)}
                    >
                      <option value="trimesh">Trimesh</option>
                      <option value="blender">Blender</option>
                    </select>
                  </label>
                  <div className="admin-actions">
                    <Button
                      icon={extractMutation.isPending && extractMutation.variables?.sourcePath === model.sourcePath ? <Loader2 className="spin" size={18} /> : undefined}
                      variant="secondary"
                      onClick={() => handleExtract(model.slug, model.sourcePath)}
                      disabled={!model.sourcePath || extractMutation.isPending}
                    >
                      {extractMutation.isPending && extractMutation.variables?.sourcePath === model.sourcePath ? 'Extracting' : `Extract with ${rendererLabel(rendererMap[model.slug])}`}
                    </Button>
                  </div>
                  {model.sourcePath ? null : <p className="model-card__error">Source model path is missing.</p>}
                  {model.sourcePath && extractErrorMap[model.sourcePath] ? <p className="model-card__error">{extractErrorMap[model.sourcePath]}</p> : null}
                </div>
              </article>
            ))}
          </div>
        </Panel>
      )}
    </>
  );

  function handleAxisChange(slug: string, event: ChangeEvent<HTMLSelectElement>) {
    const axis = event.target.value as Axis;
    setStoredAxis(slug, axis);
    setDefaultAxisMap((current) => ({ ...current, [slug]: axis }));
  }

  function handleRendererChange(slug: string, event: ChangeEvent<HTMLSelectElement>) {
    const renderer = event.target.value as ProjectionRenderer;
    setRendererMap((current) => ({ ...current, [slug]: renderer }));
  }

  function handleExtract(slug: string, sourcePath?: string) {
    if (!sourcePath) return;

    const axis = defaultAxisMap[slug] ?? 'front';
    const renderer = rendererMap[slug] ?? 'trimesh';
    setExtractErrorMap((current) => {
      const next = { ...current };
      delete next[sourcePath];
      return next;
    });

    extractMutation.mutate(
      { sourcePath, axis, renderer },
      {
        onError: (error) => {
          setExtractErrorMap((current) => ({
            ...current,
            [sourcePath]: error instanceof Error ? error.message : 'Extraction failed.',
          }));
        },
      },
    );
  }
}

function rendererLabel(renderer: ProjectionRenderer = 'trimesh') {
  return renderer === 'blender' ? 'Blender' : 'Trimesh';
}
