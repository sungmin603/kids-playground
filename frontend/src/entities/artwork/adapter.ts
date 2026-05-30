import { env } from '../../shared/config/env';
import { Axis } from '../model/types';
import { ArtworkSummary } from './types';

type AnyRecord = Record<string, unknown>;

export function normalizeArtworkList(payload: unknown): ArtworkSummary[] {
  const rows = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.items)
      ? payload.items
      : [];

  return rows.map(normalizeArtworkSummary);
}

export function normalizeArtworkSummary(raw: unknown): ArtworkSummary {
  const record = isRecord(raw) ? raw : {};
  const modelSlug = asString(record.model ?? record.modelSlug ?? record.model_slug, 'untitled-model');

  return {
    id: asString(record.id, 'unknown-artwork'),
    title: asString(record.title, `${toTitle(modelSlug)} painting`),
    modelSlug,
    modelName: toTitle(modelSlug),
    axis: normalizeAxis(record.axis),
    status: asString(record.status, 'saved'),
    visibility: asString(record.visibility, 'private'),
    paintedUrl: toAssetUrl(record.paintedUrl ?? record.painted_url),
    canvasStateUrl: toAssetUrl(record.canvasStateUrl ?? record.canvas_state_url),
    createdAt: asString(record.createdAt ?? record.created_at, ''),
    updatedAt: asString(record.updatedAt ?? record.updated_at, ''),
  };
}

function normalizeAxis(value: unknown): Axis {
  if (value === 'side' || value === 'top') return value;
  return 'front';
}

function toAssetUrl(value: unknown): string | undefined {
  const url = typeof value === 'string' && value.trim() ? value : undefined;
  if (!url) return undefined;
  if (/^(https?:)?\/\//.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/')) return env.apiBaseUrl ? `${env.apiBaseUrl}${url}` : url;
  return env.apiBaseUrl ? `${env.apiBaseUrl}/${url.replace(/^\//, '')}` : `/${url.replace(/^\//, '')}`;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function isRecord(value: unknown): value is AnyRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toTitle(value: string) {
  return value
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim();
}
