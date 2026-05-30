import { apiRequest } from '../../shared/api/http';
import { normalizeModelList, normalizeModelProject, normalizeSavePaintResult } from './adapter';
import { ModelProject, ModelSummary, ProjectionRenderer, SavePaintResult } from './types';

export const modelQueryKeys = {
  list: ['models'] as const,
  detail: (slug: string, axis: string) => ['model', slug, axis] as const,
};

export async function getModels(): Promise<ModelSummary[]> {
  const payload = await apiRequest<unknown>('/api/models');
  return normalizeModelList(payload);
}

export async function getModelProject(slug: string, axis: string): Promise<ModelProject> {
  const payload = await apiRequest<unknown>(`/api/models/${encodeURIComponent(slug)}?axis=${encodeURIComponent(axis)}`);
  return normalizeModelProject(payload, slug, axis);
}

export async function savePaint(slug: string, axis: string, imageDataUrl: string, canvasStateDataUrl?: string): Promise<SavePaintResult> {
  const body = new FormData();
  body.append('axis', axis);
  body.append('image', imageDataUrl);

  if (canvasStateDataUrl) {
    body.append('canvas_state', canvasStateDataUrl);
  }

  const payload = await apiRequest<unknown>(`/api/models/${encodeURIComponent(slug)}/save_paint`, {
    method: 'POST',
    body,
    headers: {},
    timeoutMs: 30_000,
  });

  return normalizeSavePaintResult(payload);
}

export async function resetPaint(slug: string, axis: string) {
  const body = new FormData();
  body.append('axis', axis);

  return apiRequest<unknown>(`/api/models/${encodeURIComponent(slug)}/reset_paint`, {
    method: 'POST',
    body,
    headers: {},
    timeoutMs: 30_000,
  });
}

export async function processModel(sourcePath: string, axis: string, renderer: ProjectionRenderer = 'trimesh'): Promise<unknown> {
  const body = new FormData();
  body.append('source_path', sourcePath);
  body.append('axis', axis);
  body.append('renderer', renderer);

  return apiRequest<unknown>('/api/models/process', {
    method: 'POST',
    body,
    headers: {},
    timeoutMs: renderer === 'blender' ? 240_000 : 120_000,
  });
}
