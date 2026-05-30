import { env } from '../../shared/config/env';
import { Axis, ModelProject, ModelStatus, ModelSummary, SavePaintResult } from './types';

type AnyRecord = Record<string, unknown>;

export function normalizeModelList(payload: unknown): ModelSummary[] {
  const rows = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.models)
      ? payload.models
      : isRecord(payload) && Array.isArray(payload.items)
        ? payload.items
        : [];

  return rows.map(normalizeModelSummary).filter((model) => model.isPublic);
}

export function normalizeModelSummary(raw: unknown): ModelSummary {
  if (typeof raw === 'string') {
    return {
      slug: raw,
      name: toTitle(raw),
      status: 'ready',
      isReady: true,
      isPublic: true,
    };
  }

  const record = isRecord(raw) ? raw : {};
  const slug = asString(record.slug ?? record.name ?? record.id ?? record.model_name, 'untitled-model');
  const processed = record.processed;
  const status = normalizeStatus(record.status ?? record.state ?? record.processing_status ?? (processed === false ? 'processing' : 'ready'));
  const active = record.active ?? record.enabled ?? record.visible ?? true;
  const ready = record.ready ?? record.is_ready ?? record.available ?? processed ?? status === 'ready';
  const assetVersion = asOptionalNumber(record.assetVersion ?? record.asset_version ?? record.processedAt ?? record.processed_at);
  const thumbnailUrl = toVersionedAssetUrl(
    record.thumbnailUrl ??
      record.thumbnail_url ??
      record.thumbnail ??
      record.reference_image ??
      record.projection_image ??
      record.painted_url,
    assetVersion,
  );

  return {
    slug,
    name: asString(record.displayName ?? record.display_name ?? record.title, toTitle(slug)),
    description: asOptionalString(record.description ?? record.summary),
    sourcePath: toAssetUrl(record.sourcePath ?? record.source_path ?? record.model_path),
    defaultAxis: normalizeAxis(record.defaultAxis ?? record.default_axis ?? record.axis),
    thumbnailUrl,
    assetVersion,
    status,
    isReady: Boolean(ready) && status !== 'error' && status !== 'inactive',
    isPublic: Boolean(active) && status !== 'inactive',
  };
}

export function normalizeModelProject(payload: unknown, requestedSlug: string, axis = 'front'): ModelProject {
  const record = isRecord(payload) ? payload : {};
  const assets = isRecord(record.assets) ? record.assets : {};
  const axes = isRecord(record.axes) ? record.axes : {};
  const axisAssets = isRecord(axes[axis]) ? (axes[axis] as AnyRecord) : {};
  const slug = asString(record.slug ?? record.name ?? record.model_name, requestedSlug);
  const projectAxis = normalizeAxis(record.axis ?? axis);
  const status = normalizeStatus(
    record.status ?? record.state ?? record.processing_status ?? (record.processed === false ? 'processing' : 'ready'),
  );
  const ready = record.ready ?? record.is_ready ?? record.processed ?? status === 'ready';
  const assetVersion = asOptionalNumber(record.assetVersion ?? record.asset_version ?? record.processedAt ?? record.processed_at);

  return {
    slug,
    name: asString(record.displayName ?? record.display_name ?? record.title, toTitle(slug)),
    axis: projectAxis,
    projectionUrl: toVersionedAssetUrl(
      axisAssets.projectionUrl ??
        axisAssets.projection_url ??
        assets[`projection_${axis}`] ??
        record.projectionUrl ??
        record.projection_url ??
        record.projection_image ??
        record.projection,
      assetVersion,
    ),
    referenceUrl: toVersionedAssetUrl(record.referenceUrl ?? record.reference_url ?? record.reference_image, assetVersion),
    modelUrl: toAssetUrl(record.modelUrl ?? record.model_url ?? record.model_path ?? record.glb_url ?? record.gltf_url ?? assets.model),
    textureUrl: toVersionedAssetUrl(
      record.textureUrl ??
        record.texture_url ??
        record.diffuse_texture_image ??
        record.original_texture_url ??
        record.painted_url ??
        assets.texture,
      assetVersion,
    ),
    paintedUrl: toAssetUrl(record.paintedUrl ?? record.painted_url),
    canvasStateUrl: toAssetUrl(record.canvasStateUrl ?? record.canvas_state_url),
    mappingUrl: toVersionedAssetUrl(
      axisAssets.mappingUrl ??
        axisAssets.mapping_url ??
        assets[`projmap_${axis}`] ??
        record.mappingUrl ??
        record.mapping_url ??
        record.projmap_image,
      assetVersion,
    ),
    mapJsonUrl: toVersionedAssetUrl(
      axisAssets.mapJsonUrl ??
        axisAssets.map_json_url ??
        axisAssets.mappingJsonUrl ??
        assets[`projection_mapping_${axis}`] ??
        record.mapJsonUrl ??
        record.mapping_json_url ??
        record.projection_mapping_data,
      assetVersion,
    ),
    imageSize: asNumber(record.imageSize ?? record.image_size, 1024),
    textureSize: asNumber(record.textureSize ?? record.texture_size ?? record.imageSize ?? record.image_size, 1024),
    uvMirrorPairs: normalizeUvPairs(record.uv_mirror_pairs),
    assetVersion,
    status,
    isReady: Boolean(ready) && status !== 'error' && status !== 'inactive',
  };
}

export function normalizeSavePaintResult(payload: unknown): SavePaintResult {
  const record = isRecord(payload) ? payload : {};

  return {
    status: asString(record.status, 'unknown'),
    paintedUrl: toAssetUrl(record.paintedUrl ?? record.painted_url),
    timestamp: typeof record.timestamp === 'number' ? record.timestamp : undefined,
    artworkId: asOptionalString(record.artworkId ?? record.artwork_id),
  };
}

function normalizeStatus(value: unknown): ModelStatus {
  const status = String(value ?? 'unknown').toLowerCase();
  if (['ready', 'complete', 'completed', 'available', 'ok'].includes(status)) return 'ready';
  if (['processing', 'pending', 'queued', 'running'].includes(status)) return 'processing';
  if (['error', 'failed', 'broken', 'invalid'].includes(status)) return 'error';
  if (['inactive', 'hidden', 'disabled'].includes(status)) return 'inactive';
  return 'unknown';
}

function toAssetUrl(value: unknown): string | undefined {
  const url = asOptionalString(value);
  if (!url) return undefined;
  if (/^(https?:)?\/\//.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/')) return env.apiBaseUrl ? `${env.apiBaseUrl}${url}` : url;
  return env.apiBaseUrl ? `${env.apiBaseUrl}/${url.replace(/^\//, '')}` : `/${url.replace(/^\//, '')}`;
}

function toVersionedAssetUrl(value: unknown, version?: number): string | undefined {
  const url = toAssetUrl(value);
  if (!url || !version || url.startsWith('data:')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${version}`;
}

function normalizeAxis(value: unknown): Axis {
  if (value === 'side' || value === 'top') {
    return value;
  }

  return 'front';
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asOptionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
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

function normalizeUvPairs(value: unknown): Array<{ source: [number, number]; target: [number, number] }> {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!isRecord(item) || !Array.isArray(item.source) || !Array.isArray(item.target)) {
      return [];
    }

    const source = item.source;
    const target = item.target;
    if (
      typeof source[0] !== 'number' ||
      typeof source[1] !== 'number' ||
      typeof target[0] !== 'number' ||
      typeof target[1] !== 'number'
    ) {
      return [];
    }

    return [{ source: [source[0], source[1]] as [number, number], target: [target[0], target[1]] as [number, number] }];
  });
}
