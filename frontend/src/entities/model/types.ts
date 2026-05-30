export type Axis = 'front' | 'side' | 'top';
export type ProjectionRenderer = 'trimesh' | 'blender';

export type ModelStatus = 'ready' | 'processing' | 'error' | 'inactive' | 'unknown';

export type ModelSummary = {
  slug: string;
  name: string;
  description?: string;
  thumbnailUrl?: string;
  assetVersion?: number;
  sourcePath?: string;
  defaultAxis?: Axis;
  status: ModelStatus;
  isReady: boolean;
  isPublic: boolean;
};

export type ModelProject = {
  slug: string;
  name: string;
  axis: Axis;
  projectionUrl?: string;
  referenceUrl?: string;
  modelUrl?: string;
  textureUrl?: string;
  paintedUrl?: string;
  canvasStateUrl?: string;
  assetVersion?: number;
  mappingUrl?: string;
  mapJsonUrl?: string;
  imageSize: number;
  textureSize: number;
  uvMirrorPairs: Array<{ source: [number, number]; target: [number, number] }>;
  status: ModelStatus;
  isReady: boolean;
};

export type SavePaintResult = {
  status: string;
  paintedUrl?: string;
  timestamp?: number;
  artworkId?: string;
};
