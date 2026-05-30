import { apiRequest } from '../../shared/api/http';
import { normalizeArtworkList, normalizeArtworkSummary } from './adapter';
import { ArtworkSummary } from './types';

export const artworkQueryKeys = {
  list: ['artworks'] as const,
  detail: (id: string) => ['artwork', id] as const,
};

export async function getArtworks(): Promise<ArtworkSummary[]> {
  const payload = await apiRequest<unknown>('/api/artworks');
  return normalizeArtworkList(payload);
}

export async function getArtwork(id: string): Promise<ArtworkSummary> {
  const payload = await apiRequest<unknown>(`/api/artworks/${encodeURIComponent(id)}`);
  return normalizeArtworkSummary(payload);
}
