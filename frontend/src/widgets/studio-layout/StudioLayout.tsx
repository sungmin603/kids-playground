import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PaintCanvas, PaintCanvasHandle } from '../../features/paint-canvas/PaintCanvas';
import { useStudioSessionStore } from '../../features/studio-session/store';
import { getModelProject, modelQueryKeys, resetPaint, savePaint } from '../../entities/model/api';
import { artworkQueryKeys } from '../../entities/artwork/api';
import { ModelProject } from '../../entities/model/types';
import { trackEvent, markPerformance, measurePerformance } from '../../shared/lib/analytics';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { Button } from '../../shared/ui/Button';
import { Panel } from '../../shared/ui/Panel';
import { Toast, ToastMessage } from '../../shared/ui/Toast';
import { PaintToolbar } from '../paint-toolbar/PaintToolbar';
import { StudioStatusBar } from '../status-bar/StudioStatusBar';

const ViewerPanel = lazy(() =>
  import('../viewer-panel/ViewerPanel').then((module) => ({ default: module.ViewerPanel })),
);

type StudioLayoutProps = {
  project: ModelProject;
  restoreCanvasState?: boolean;
};

export function StudioLayout({ project, restoreCanvasState = false }: StudioLayoutProps) {
  const canvasRef = useRef<PaintCanvasHandle | null>(null);
  const queryClient = useQueryClient();
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pendingAction, setPendingAction] = useState<'clear' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [showReference, setShowReference] = useState(false);
  const [step, setStep] = useState<'paint' | 'preview'>('paint');
  const [sessionCanvasStateUrl, setSessionCanvasStateUrl] = useState<string | undefined>();
  const {
    axis,
    tool,
    color,
    size,
    opacity,
    brushTexture,
    isDirty,
    previewTextureUrl,
    previewRefreshToken,
    setTool,
    setColor,
    setSize,
    setOpacity,
    setBrushTexture,
    setDirty,
    refreshPreview,
  } = useStudioSessionStore();

  useEffect(() => {
    trackEvent('studio_opened', { modelSlug: project.slug, axis });
  }, [axis, project.slug]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      let imageDataUrl = '';
      let canvasStateDataUrl = '';

      try {
        markPerformance('paint_payload_generation_start');
        imageDataUrl = canvasRef.current?.exportTextureDataUrl() ?? '';
        canvasStateDataUrl = canvasRef.current?.exportDataUrl() ?? '';
        markPerformance('paint_payload_generation_end');
        measurePerformance('paint_payload_generation_time', 'paint_payload_generation_start', 'paint_payload_generation_end');
      } catch (error) {
        trackEvent('canvas_export_failed', {
          modelSlug: project.slug,
          axis,
          message: error instanceof Error ? error.message : 'Canvas export failed.',
        });
        throw error;
      }

      if (!imageDataUrl || !canvasStateDataUrl) {
        trackEvent('canvas_export_failed', { modelSlug: project.slug, axis, message: 'Paint canvas is not ready.' });
        throw new Error('Paint canvas is not ready.');
      }
      setSessionCanvasStateUrl(canvasStateDataUrl);
      markPerformance('paint_save_start');
      return savePaint(project.slug, axis, imageDataUrl, canvasStateDataUrl);
    },
    onMutate: () => setSaveStatus('saving'),
    onSuccess: async (result) => {
      const latestProject = await queryClient.fetchQuery({
        queryKey: modelQueryKeys.detail(project.slug, axis),
        queryFn: () => getModelProject(project.slug, axis),
      });
      const textureUrl = latestProject.paintedUrl ?? result.paintedUrl;
      refreshPreview(textureUrl);
      setDirty(false);
      setSaveStatus('saved');
      setStep('preview');
      setToast({ id: Date.now(), title: 'Painting saved', message: 'The 3D preview has been refreshed and added to Gallery.', tone: 'success' });
      markPerformance('paint_save_end');
      measurePerformance('paint_save_round_trip', 'paint_save_start', 'paint_save_end');
      trackEvent('paint_saved', { modelSlug: project.slug, axis, artworkId: result.artworkId });
      trackEvent('artwork_saved_to_gallery', { modelSlug: project.slug, axis, artworkId: result.artworkId });
      trackEvent('guest_artwork_convert_prompt_shown', { trigger: 'first_save', modelSlug: project.slug });
      trackEvent('viewer_texture_refreshed', { modelSlug: project.slug, axis });
      await queryClient.invalidateQueries({ queryKey: modelQueryKeys.detail(project.slug, axis) });
      await queryClient.invalidateQueries({ queryKey: artworkQueryKeys.list });
    },
    onError: () => {
      setSaveStatus('error');
      setToast({
        id: Date.now(),
        title: 'Save failed',
        message: 'Please check the backend connection and try again.',
        tone: 'error',
      });
      trackEvent('paint_save_failed', { modelSlug: project.slug, axis });
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => resetPaint(project.slug, axis),
    onSuccess: async () => {
      canvasRef.current?.clear();
      setSessionCanvasStateUrl(undefined);
      setDirty(false);
      refreshPreview(null);
      setSaveStatus('idle');
      setStep('paint');
      setToast({ id: Date.now(), title: 'Paint reset', message: 'Saved paint was cleared for this axis.', tone: 'success' });
      await queryClient.invalidateQueries({ queryKey: modelQueryKeys.detail(project.slug, axis) });
    },
    onError: () => {
      setToast({
        id: Date.now(),
        title: 'Reset failed',
        message: 'The saved paint could not be reset. Try again after checking the backend.',
        tone: 'error',
      });
    },
  });

  function handleClear() {
    setPendingAction('clear');
  }

  function confirmClear() {
    setPendingAction(null);
    trackEvent('paint_cleared', { modelSlug: project.slug, axis });
    resetMutation.mutate();
  }

  function handlePreview() {
    let textureUrl = '';
    try {
      textureUrl = canvasRef.current?.exportTextureDataUrl() ?? '';
    } catch (error) {
      trackEvent('canvas_export_failed', {
        modelSlug: project.slug,
        axis,
        source: 'preview',
        message: error instanceof Error ? error.message : 'Canvas export failed.',
      });
      return;
    }

    if (!textureUrl) {
      trackEvent('canvas_export_failed', { modelSlug: project.slug, axis, source: 'preview', message: 'Paint canvas is not ready.' });
      return;
    }
    setSessionCanvasStateUrl(canvasRef.current?.exportDataUrl());
    refreshPreview(textureUrl);
    setStep('preview');
  }

  return (
    <div className="studio-flow">
      {step === 'paint' ? (
        <div className="paint-workspace">
          <div className="paint-primary">
            <Panel
              title="Paint"
              action={
                project.referenceUrl ? (
                  <label className="toggle-control">
                    <input
                      checked={showReference}
                      onChange={(event) => setShowReference(event.target.checked)}
                      type="checkbox"
                    />
                    Reference
                  </label>
                ) : null
              }
            >
              <PaintCanvas
                key={`${project.slug}-${project.axis}`}
                ref={canvasRef}
                backgroundUrl={project.referenceUrl ?? project.projectionUrl}
                referenceUrl={project.projectionUrl}
                showReference={showReference}
                initialCanvasStateUrl={sessionCanvasStateUrl ?? (restoreCanvasState ? project.canvasStateUrl : undefined)}
                mappingUrl={project.mappingUrl}
                mappingJsonUrl={project.mapJsonUrl}
                baseTextureUrl={project.textureUrl}
                imageSize={project.imageSize}
                textureSize={project.textureSize}
                uvMirrorPairs={project.uvMirrorPairs}
                tool={tool}
                color={color}
                size={size}
                opacity={opacity}
                brushTexture={brushTexture}
                onColorPick={setColor}
                onToolChange={setTool}
                onDirtyChange={setDirty}
                onHistoryChange={setHistory}
                onPaintStart={() => trackEvent('paint_started', { modelSlug: project.slug, axis })}
              />
            </Panel>
          </div>
          <aside className="paint-sidebar" aria-label="Paint controls">
            <Panel>
              <PaintToolbar
                tool={tool}
                color={color}
                size={size}
                opacity={opacity}
                brushTexture={brushTexture}
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                isSaving={saveMutation.isPending}
                isResetting={resetMutation.isPending}
                onToolChange={setTool}
                onColorChange={setColor}
                onSizeChange={setSize}
                onOpacityChange={setOpacity}
                onBrushTextureChange={setBrushTexture}
                onUndo={() => canvasRef.current?.undo()}
                onRedo={() => canvasRef.current?.redo()}
                onClear={handleClear}
                onPreview={handlePreview}
                onSave={() => saveMutation.mutate()}
              />
            </Panel>
            <Panel>
              <StudioStatusBar axis={axis} isDirty={isDirty} saveStatus={saveStatus} />
            </Panel>
          </aside>
        </div>
      ) : (
        <div className="preview-stage">
          <div className="preview-actions">
            <Button icon={<ArrowLeft size={20} />} variant="secondary" onClick={() => setStep('paint')}>
              Paint more
            </Button>
          </div>
          <Suspense fallback={<div className="viewer__fallback panel">Loading 3D preview...</div>}>
            <ViewerPanel
              project={project}
              textureUrl={previewTextureUrl ?? project.paintedUrl}
              refreshToken={previewRefreshToken}
            />
          </Suspense>
          <Panel>
            <StudioStatusBar axis={axis} isDirty={isDirty} saveStatus={saveStatus} />
          </Panel>
        </div>
      )}
      <ConfirmDialog
        open={pendingAction === 'clear'}
        title="Clear painting?"
        message="This clears the current drawing and removes the saved paint for this model axis."
        confirmLabel="Clear"
        tone="danger"
        onCancel={() => setPendingAction(null)}
        onConfirm={confirmClear}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
