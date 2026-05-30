import { Axis, ModelSummary } from './types';

const STORAGE_KEY = 'deeping:model-default-axis';

type AxisMap = Record<string, Axis>;

export function getPreferredAxis(model: Pick<ModelSummary, 'slug' | 'defaultAxis'>): Axis {
  return getStoredAxis(model.slug) ?? model.defaultAxis ?? 'front';
}

export function getStoredAxis(slug: string): Axis | null {
  if (typeof window === 'undefined') return null;

  const map = readAxisMap();
  return map[slug] ?? null;
}

export function setStoredAxis(slug: string, axis: Axis) {
  if (typeof window === 'undefined') return;

  const map = readAxisMap();
  map[slug] = axis;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

function readAxisMap(): AxisMap {
  if (typeof window === 'undefined') return {};

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).flatMap(([key, value]) =>
        value === 'front' || value === 'side' || value === 'top' ? [[key, value]] : [],
      ),
    ) as AxisMap;
  } catch {
    return {};
  }
}
