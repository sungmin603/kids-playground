import { Axis } from '../model/types';

export type ArtworkSummary = {
  id: string;
  title: string;
  modelSlug: string;
  modelName: string;
  axis: Axis;
  status: string;
  visibility: 'private' | 'unlisted' | 'public' | 'classroom' | string;
  paintedUrl?: string;
  canvasStateUrl?: string;
  createdAt: string;
  updatedAt: string;
};
