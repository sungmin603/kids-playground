import { create } from 'zustand';
import { Axis } from '../../entities/model/types';

export type PaintTool = 'brush' | 'fill' | 'eraser' | 'eyedropper';
export type BrushTexture = 'marker' | 'paintbrush' | 'crayon' | 'spray';

type StudioSessionState = {
  axis: Axis;
  tool: PaintTool;
  color: string;
  size: number;
  opacity: number;
  brushTexture: BrushTexture;
  isDirty: boolean;
  previewTextureUrl?: string;
  previewRefreshToken: number;
  setAxis: (axis: Axis) => void;
  setTool: (tool: PaintTool) => void;
  setColor: (color: string) => void;
  setSize: (size: number) => void;
  setOpacity: (opacity: number) => void;
  setBrushTexture: (brushTexture: BrushTexture) => void;
  setDirty: (isDirty: boolean) => void;
  refreshPreview: (textureUrl?: string | null) => void;
  resetSession: () => void;
};

const initialState: Pick<
  StudioSessionState,
  'axis' | 'tool' | 'color' | 'size' | 'opacity' | 'isDirty' | 'previewTextureUrl' | 'previewRefreshToken'
  | 'brushTexture'
> = {
  axis: 'front',
  tool: 'brush',
  color: '#e75a3c',
  size: 28,
  opacity: 0.9,
  brushTexture: 'marker',
  isDirty: false,
  previewTextureUrl: undefined,
  previewRefreshToken: 0,
};

export const useStudioSessionStore = create<StudioSessionState>((set) => ({
  ...initialState,
  setAxis: (axis) => set({ axis }),
  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  setSize: (size) => set({ size }),
  setOpacity: (opacity) => set({ opacity }),
  setBrushTexture: (brushTexture) => set({ brushTexture }),
  setDirty: (isDirty) => set({ isDirty }),
  refreshPreview: (textureUrl) =>
    set((state) => ({
      previewTextureUrl: textureUrl === null ? undefined : (textureUrl ?? state.previewTextureUrl),
      previewRefreshToken: state.previewRefreshToken + 1,
    })),
  resetSession: () => set(initialState),
}));
