import { forwardRef, PointerEvent, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { BrushTexture, PaintTool } from '../studio-session/store';

export type PaintCanvasHandle = {
  clear: () => void;
  undo: () => void;
  redo: () => void;
  exportDataUrl: () => string;
  exportTextureDataUrl: () => string;
};

type PaintCanvasProps = {
  backgroundUrl?: string;
  referenceUrl?: string;
  showReference?: boolean;
  initialCanvasStateUrl?: string;
  mappingUrl?: string;
  mappingJsonUrl?: string;
  baseTextureUrl?: string;
  imageSize: number;
  textureSize: number;
  uvMirrorPairs: Array<{ source: [number, number]; target: [number, number] }>;
  tool: PaintTool;
  color: string;
  size: number;
  opacity: number;
  brushTexture: BrushTexture;
  onColorPick: (color: string) => void;
  onToolChange: (tool: PaintTool) => void;
  onDirtyChange: (isDirty: boolean) => void;
  onHistoryChange: (history: { canUndo: boolean; canRedo: boolean }) => void;
  onPaintStart: () => void;
};

export const PaintCanvas = forwardRef<PaintCanvasHandle, PaintCanvasProps>(function PaintCanvas(
  {
    backgroundUrl,
    referenceUrl,
    showReference = false,
    initialCanvasStateUrl,
    mappingUrl,
    mappingJsonUrl,
    baseTextureUrl,
    imageSize,
    textureSize,
    uvMirrorPairs,
    tool,
    color,
    size,
    opacity,
    brushTexture,
    onColorPick,
    onToolChange,
    onDirtyChange,
    onHistoryChange,
    onPaintStart,
  },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const undoStack = useRef<ImageData[]>([]);
  const redoStack = useRef<ImageData[]>([]);
  const coverageMaskRef = useRef<HTMLCanvasElement | null>(null);
  const uvMapImageRef = useRef<HTMLImageElement | null>(null);
  const baseTextureImageRef = useRef<HTMLImageElement | null>(null);
  const projectionMappingRef = useRef<ProjectionMapping | null>(null);
  const backgroundImageRef = useRef<HTMLImageElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: imageSize, height: imageSize });
  const renderedBackgroundUrl = useMemo(() => (backgroundUrl ? withCacheBust(backgroundUrl) : undefined), [backgroundUrl]);
  const renderedReferenceUrl = useMemo(() => (referenceUrl ? withCacheBust(referenceUrl) : undefined), [referenceUrl]);

  const updateHistory = useCallback(() => {
    onHistoryChange({
      canUndo: undoStack.current.length > 0,
      canRedo: redoStack.current.length > 0,
    });
  }, [onHistoryChange]);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const snapshotForUndo = useCallback(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    undoStack.current.push(context.getImageData(0, 0, canvas.width, canvas.height));
    redoStack.current = [];
    updateHistory();
  }, [updateHistory]);

  const markDirty = useCallback(() => {
    onDirtyChange(true);
    updateHistory();
  }, [onDirtyChange, updateHistory]);

  const applyMask = useCallback(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const mask = coverageMaskRef.current;
    if (!canvas || !context || !mask) return;
    context.save();
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0, canvas.width, canvas.height);
    context.restore();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvasSize.width;
    canvas.height = canvasSize.height;
    clearCanvas();
    onHistoryChange({ canUndo: false, canRedo: false });
    onDirtyChange(false);
  }, [canvasSize.height, canvasSize.width, clearCanvas, onDirtyChange, onHistoryChange]);

  useEffect(() => {
    if (!backgroundUrl) {
      backgroundImageRef.current = null;
      return;
    }

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      backgroundImageRef.current = image;
    };
    image.src = withCacheBust(backgroundUrl);
  }, [backgroundUrl]);

  useEffect(() => {
    if (!baseTextureUrl) {
      baseTextureImageRef.current = null;
      return;
    }

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      baseTextureImageRef.current = image;
    };
    image.src = withCacheBust(baseTextureUrl);
  }, [baseTextureUrl]);

  useEffect(() => {
    if (!mappingUrl) {
      coverageMaskRef.current = null;
      uvMapImageRef.current = null;
      return;
    }

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      uvMapImageRef.current = image;
      coverageMaskRef.current = createCoverageMask(image, canvasSize.width, canvasSize.height);
      applyMask();
    };
    image.src = withCacheBust(mappingUrl);
  }, [applyMask, canvasSize.height, canvasSize.width, mappingUrl]);

  useEffect(() => {
    if (!mappingJsonUrl) {
      projectionMappingRef.current = null;
      return;
    }

    fetch(withCacheBust(mappingJsonUrl))
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        projectionMappingRef.current = isProjectionMapping(payload) ? payload : null;
      })
      .catch(() => {
        projectionMappingRef.current = null;
      });
  }, [mappingJsonUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !initialCanvasStateUrl) return;

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      clearCanvas();
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      onDirtyChange(false);
      onHistoryChange({ canUndo: false, canRedo: false });
    };
    image.src = withCacheBust(initialCanvasStateUrl);
  }, [canvasSize.height, canvasSize.width, clearCanvas, initialCanvasStateUrl, onDirtyChange, onHistoryChange]);

  useImperativeHandle(
    ref,
    () => ({
      clear() {
        snapshotForUndo();
        clearCanvas();
        markDirty();
      },
      undo() {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        const previous = undoStack.current.pop();
        if (!canvas || !context || !previous) return;
        redoStack.current.push(context.getImageData(0, 0, canvas.width, canvas.height));
        context.putImageData(previous, 0, 0);
        updateHistory();
        onDirtyChange(true);
      },
      redo() {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        const next = redoStack.current.pop();
        if (!canvas || !context || !next) return;
        undoStack.current.push(context.getImageData(0, 0, canvas.width, canvas.height));
        context.putImageData(next, 0, 0);
        updateHistory();
        onDirtyChange(true);
      },
      exportDataUrl() {
        const canvas = canvasRef.current;
        if (!canvas) return '';
        return canvas.toDataURL('image/png');
      },
      exportTextureDataUrl() {
        return remapToTextureDataUrl({
          canvas: canvasRef.current,
          uvMapImage: uvMapImageRef.current,
          baseTextureImage: baseTextureImageRef.current,
          projectionMapping: projectionMappingRef.current,
          textureSize,
          uvMirrorPairs,
        });
      },
    }),
    [clearCanvas, markDirty, onDirtyChange, snapshotForUndo, textureSize, updateHistory, uvMirrorPairs],
  );

  function getPoint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function beginStroke(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const context = canvas.getContext('2d');
    if (!context) return;

    if (tool === 'fill' || tool === 'eyedropper') {
      snapshotForUndo();
      const point = getPoint(event);
      if (tool === 'fill') {
        floodFill(point.x, point.y);
        markDirty();
      } else {
        pickColor(point.x, point.y);
      }
      return;
    }

    snapshotForUndo();
    onPaintStart();
    drawingRef.current = true;
    canvas.setPointerCapture(event.pointerId);
    const point = getPoint(event);

    context.beginPath();
    context.moveTo(point.x, point.y);
    drawTexturedPoint(context, point.x, point.y, { brushTexture, color, opacity, size, tool });
    context.beginPath();
    context.moveTo(point.x, point.y);
  }

  function continueStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    const point = getPoint(event);
    drawTexturedSegment(context, point.x, point.y, { brushTexture, color, opacity, size, tool });
  }

  function endStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);
    event.currentTarget.getContext('2d')?.closePath();
    applyMask();
    markDirty();
  }

  function floodFill(startX: number, startY: number) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const x0 = Math.floor(startX);
    const y0 = Math.floor(startY);
    if (x0 < 0 || x0 >= canvas.width || y0 < 0 || y0 >= canvas.height) return;

    const composite = document.createElement('canvas');
    composite.width = canvas.width;
    composite.height = canvas.height;
    const compositeContext = composite.getContext('2d');
    if (!compositeContext) return;
    if (backgroundImageRef.current) {
      compositeContext.drawImage(backgroundImageRef.current, 0, 0, canvas.width, canvas.height);
    }
    compositeContext.drawImage(canvas, 0, 0);

    const source = compositeContext.getImageData(0, 0, canvas.width, canvas.height).data;
    const fillData = context.getImageData(0, 0, canvas.width, canvas.height);
    const fill = fillData.data;
    const startIndex = (y0 * canvas.width + x0) * 4;
    const target = [source[startIndex], source[startIndex + 1], source[startIndex + 2], source[startIndex + 3]];
    const replacement = hexToRgb(color);

    const visited = new Uint8Array(canvas.width * canvas.height);
    const stack = [x0 + y0 * canvas.width];
    const tolerance = 28;

    while (stack.length > 0) {
      const position = stack.pop();
      if (position === undefined || visited[position]) continue;
      visited[position] = 1;
      const index = position * 4;
      if (!matchesColor(source, index, target, tolerance)) continue;
      fill[index] = replacement[0];
      fill[index + 1] = replacement[1];
      fill[index + 2] = replacement[2];
      fill[index + 3] = Math.round(opacity * 255);
      const x = position % canvas.width;
      const y = Math.floor(position / canvas.width);
      if (x > 0) stack.push(position - 1);
      if (x < canvas.width - 1) stack.push(position + 1);
      if (y > 0) stack.push(position - canvas.width);
      if (y < canvas.height - 1) stack.push(position + canvas.width);
    }

    context.putImageData(fillData, 0, 0);
    applyMask();
  }

  function pickColor(x: number, y: number) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const composite = document.createElement('canvas');
    composite.width = canvas.width;
    composite.height = canvas.height;
    const compositeContext = composite.getContext('2d');
    if (!compositeContext) return;
    if (backgroundImageRef.current) {
      compositeContext.drawImage(backgroundImageRef.current, 0, 0, canvas.width, canvas.height);
    }
    compositeContext.drawImage(canvas, 0, 0);
    const data = compositeContext.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    onColorPick(rgbToHex(data[0], data[1], data[2]));
    onToolChange('brush');
  }

  return (
    <div className="paint-stage" aria-label="2D projection paint surface">
      {renderedBackgroundUrl ? (
        <img
          src={renderedBackgroundUrl}
          alt=""
          onLoad={(event) =>
            setCanvasSize({
              width: event.currentTarget.naturalWidth || 1024,
              height: event.currentTarget.naturalHeight || 1024,
            })
          }
        />
      ) : null}
      {renderedReferenceUrl && showReference ? <img className="paint-stage__reference" src={renderedReferenceUrl} alt="" /> : null}
      <canvas
        ref={canvasRef}
        aria-label="Paint canvas"
        onPointerDown={beginStroke}
        onPointerMove={continueStroke}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
      />
    </div>
  );
});

type ProjectionMapping = {
  pixels?: Array<{ pixel: number; texels: Array<[number, number]> }>;
};

function withCacheBust(url: string) {
  if (url.startsWith('data:')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
}

function createCoverageMask(image: HTMLImageElement, width: number, height: number) {
  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = height;
  const context = mask.getContext('2d');
  if (!context) return mask;
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const covered = pixels.data[index + 3] > 128;
    pixels.data[index] = 255;
    pixels.data[index + 1] = 255;
    pixels.data[index + 2] = 255;
    pixels.data[index + 3] = covered ? 255 : 0;
  }
  context.putImageData(pixels, 0, 0);
  return mask;
}

function remapToTextureDataUrl({
  canvas,
  uvMapImage,
  baseTextureImage,
  projectionMapping,
  textureSize,
  uvMirrorPairs,
}: {
  canvas: HTMLCanvasElement | null;
  uvMapImage: HTMLImageElement | null;
  baseTextureImage: HTMLImageElement | null;
  projectionMapping: ProjectionMapping | null;
  textureSize: number;
  uvMirrorPairs: Array<{ source: [number, number]; target: [number, number] }>;
}) {
  if (!canvas) return '';
  const paintContext = canvas.getContext('2d');
  if (!paintContext) return '';
  const paintData = paintContext.getImageData(0, 0, canvas.width, canvas.height).data;

  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = textureSize;
  textureCanvas.height = textureSize;
  const textureContext = textureCanvas.getContext('2d');
  if (!textureContext) return '';

  if (baseTextureImage) {
    textureContext.drawImage(baseTextureImage, 0, 0, textureSize, textureSize);
  } else {
    textureContext.fillStyle = '#ffffff';
    textureContext.fillRect(0, 0, textureSize, textureSize);
  }

  const textureImage = textureContext.getImageData(0, 0, textureSize, textureSize);
  const basePixels = new Uint8ClampedArray(textureImage.data);
  const texturePixels = textureImage.data;

  if (projectionMapping?.pixels?.length) {
    for (const entry of projectionMapping.pixels) {
      const paintIndex = entry.pixel * 4;
      if (paintData[paintIndex + 3] < 10) continue;
      for (const [tx, ty] of entry.texels) {
        writeTexturePixel(texturePixels, textureSize, tx, ty, paintData, paintIndex);
      }
    }
  } else if (uvMapImage) {
    const uvCanvas = document.createElement('canvas');
    uvCanvas.width = canvas.width;
    uvCanvas.height = canvas.height;
    const uvContext = uvCanvas.getContext('2d');
    if (uvContext) {
      uvContext.drawImage(uvMapImage, 0, 0, canvas.width, canvas.height);
      const uvData = uvContext.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let y = 0; y < canvas.height; y += 1) {
        for (let x = 0; x < canvas.width; x += 1) {
          const paintIndex = (y * canvas.width + x) * 4;
          if (uvData[paintIndex + 3] < 128 || paintData[paintIndex + 3] < 10) continue;
          const tx = (uvData[paintIndex] << 1) | ((uvData[paintIndex + 2] >> 7) & 1);
          const ty = (uvData[paintIndex + 1] << 1) | ((uvData[paintIndex + 2] >> 6) & 1);
          writeTexturePixel(texturePixels, textureSize, tx, ty, paintData, paintIndex);
        }
      }
    }
  } else {
    textureContext.drawImage(canvas, 0, 0, textureSize, textureSize);
    return textureCanvas.toDataURL('image/png');
  }

  for (const { source, target } of uvMirrorPairs) {
    const sx = Math.min(Math.round(source[0] * (textureSize - 1)), textureSize - 1);
    const sy = Math.min(Math.round((1 - source[1]) * (textureSize - 1)), textureSize - 1);
    const tx = Math.min(Math.round(target[0] * (textureSize - 1)), textureSize - 1);
    const ty = Math.min(Math.round((1 - target[1]) * (textureSize - 1)), textureSize - 1);
    const sourceIndex = (sy * textureSize + sx) * 4;
    const targetIndex = (ty * textureSize + tx) * 4;
    const changed =
      texturePixels[sourceIndex + 3] > 0 &&
      (texturePixels[sourceIndex] !== basePixels[sourceIndex] ||
        texturePixels[sourceIndex + 1] !== basePixels[sourceIndex + 1] ||
        texturePixels[sourceIndex + 2] !== basePixels[sourceIndex + 2] ||
        texturePixels[sourceIndex + 3] !== basePixels[sourceIndex + 3]);
    if (changed) {
      texturePixels[targetIndex] = texturePixels[sourceIndex];
      texturePixels[targetIndex + 1] = texturePixels[sourceIndex + 1];
      texturePixels[targetIndex + 2] = texturePixels[sourceIndex + 2];
      texturePixels[targetIndex + 3] = 255;
    }
  }

  textureContext.putImageData(textureImage, 0, 0);
  return textureCanvas.toDataURL('image/png');
}

function writeTexturePixel(
  texturePixels: Uint8ClampedArray,
  textureSize: number,
  x: number,
  y: number,
  paintData: Uint8ClampedArray,
  paintIndex: number,
) {
  const safeX = Math.min(Math.max(Math.round(x), 0), textureSize - 1);
  const safeY = Math.min(Math.max(Math.round(y), 0), textureSize - 1);
  const textureIndex = (safeY * textureSize + safeX) * 4;
  const alpha = paintData[paintIndex + 3] / 255;
  texturePixels[textureIndex] = paintData[paintIndex] * alpha + texturePixels[textureIndex] * (1 - alpha);
  texturePixels[textureIndex + 1] = paintData[paintIndex + 1] * alpha + texturePixels[textureIndex + 1] * (1 - alpha);
  texturePixels[textureIndex + 2] = paintData[paintIndex + 2] * alpha + texturePixels[textureIndex + 2] * (1 - alpha);
  texturePixels[textureIndex + 3] = 255;
}

function drawTexturedPoint(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  options: { brushTexture: BrushTexture; color: string; opacity: number; size: number; tool: PaintTool },
) {
  context.save();
  applyBrushStyle(context, options);

  if (options.tool === 'eraser' || options.brushTexture === 'marker') {
    context.beginPath();
    context.arc(x, y, options.size / 2, 0, Math.PI * 2);
    context.fill();
  } else if (options.brushTexture === 'paintbrush') {
    for (let index = 0; index < 4; index += 1) {
      context.globalAlpha = options.opacity * (0.18 + index * 0.08);
      context.beginPath();
      context.arc(x + jitter(2), y + jitter(2), (options.size * (0.35 + index * 0.08)) / 2, 0, Math.PI * 2);
      context.fill();
    }
  } else if (options.brushTexture === 'crayon') {
    drawCrayonGrain(context, x, y, options);
  } else {
    drawSpray(context, x, y, options);
  }

  context.restore();
}

function drawTexturedSegment(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  options: { brushTexture: BrushTexture; color: string; opacity: number; size: number; tool: PaintTool },
) {
  context.save();
  applyBrushStyle(context, options);

  if (options.tool === 'eraser' || options.brushTexture === 'marker') {
    context.lineTo(x, y);
    context.stroke();
  } else if (options.brushTexture === 'paintbrush') {
    context.lineWidth = options.size * 0.75;
    context.globalAlpha = options.opacity * 0.65;
    context.lineTo(x, y);
    context.stroke();
    context.lineWidth = options.size * 0.28;
    context.globalAlpha = options.opacity * 0.38;
    context.beginPath();
    context.moveTo(x + jitter(options.size * 0.15), y + jitter(options.size * 0.15));
    context.lineTo(x + jitter(options.size * 0.3), y + jitter(options.size * 0.3));
    context.stroke();
  } else if (options.brushTexture === 'crayon') {
    drawCrayonGrain(context, x, y, options);
  } else {
    drawSpray(context, x, y, options);
  }

  context.restore();
}

function applyBrushStyle(
  context: CanvasRenderingContext2D,
  options: { brushTexture: BrushTexture; color: string; opacity: number; size: number; tool: PaintTool },
) {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = options.size;
  context.globalAlpha = options.opacity;
  context.globalCompositeOperation = options.tool === 'eraser' ? 'destination-out' : 'source-over';
  context.fillStyle = options.tool === 'eraser' ? 'rgba(0,0,0,1)' : options.color;
  context.strokeStyle = options.tool === 'eraser' ? 'rgba(0,0,0,1)' : options.color;
}

function drawCrayonGrain(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  options: { color: string; opacity: number; size: number },
) {
  context.globalAlpha = options.opacity * 0.42;
  context.fillStyle = options.color;
  const count = Math.max(10, Math.round(options.size * 0.7));
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * (options.size / 2);
    context.fillRect(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 1.8, 1.8);
  }
}

function drawSpray(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  options: { color: string; opacity: number; size: number },
) {
  context.globalAlpha = options.opacity * 0.55;
  context.fillStyle = options.color;
  const count = Math.max(14, Math.round(options.size * 0.8));
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * (options.size * 0.55);
    context.beginPath();
    context.arc(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, Math.max(1, options.size * 0.035), 0, Math.PI * 2);
    context.fill();
  }
}

function jitter(amount: number) {
  return (Math.random() - 0.5) * amount;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function matchesColor(data: Uint8ClampedArray, index: number, target: number[], tolerance: number) {
  return (
    Math.abs(data[index] - target[0]) <= tolerance &&
    Math.abs(data[index + 1] - target[1]) <= tolerance &&
    Math.abs(data[index + 2] - target[2]) <= tolerance &&
    Math.abs(data[index + 3] - target[3]) <= tolerance
  );
}

function isProjectionMapping(value: unknown): value is ProjectionMapping {
  return Boolean(value) && typeof value === 'object' && Array.isArray((value as ProjectionMapping).pixels);
}
