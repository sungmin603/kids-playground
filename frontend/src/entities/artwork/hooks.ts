import { useQuery } from '@tanstack/react-query';
import { artworkQueryKeys, getArtwork, getArtworks } from './api';

export function useArtworksQuery() {
  return useQuery({
    queryKey: artworkQueryKeys.list,
    queryFn: getArtworks,
  });
}

export function useArtworkQuery(id: string) {
  return useQuery({
    queryKey: artworkQueryKeys.detail(id),
    queryFn: () => getArtwork(id),
    enabled: id.length > 0,
  });
}
