import { useQuery } from '@tanstack/react-query';
import { getModelProject, getModels, modelQueryKeys } from './api';

export function useModelsQuery() {
  return useQuery({
    queryKey: modelQueryKeys.list,
    queryFn: getModels,
  });
}

export function useModelProjectQuery(slug: string, axis: string) {
  return useQuery({
    queryKey: modelQueryKeys.detail(slug, axis),
    queryFn: () => getModelProject(slug, axis),
    enabled: slug.length > 0,
  });
}
