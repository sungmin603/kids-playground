import { Brush, Droplets, Eraser, Eye, PaintBucket, PenLine, Pipette, RotateCw, Save, SprayCan, Trash2, Undo2 } from 'lucide-react';
import { ReactNode } from 'react';
import { Button } from '../../shared/ui/Button';
import { IconButton } from '../../shared/ui/IconButton';
import { BrushTexture, PaintTool } from '../../features/studio-session/store';

type PaintToolbarProps = {
  tool: PaintTool;
  color: string;
  size: number;
  opacity: number;
  brushTexture: BrushTexture;
  canUndo: boolean;
  canRedo: boolean;
  isSaving: boolean;
  isResetting: boolean;
  onToolChange: (tool: PaintTool) => void;
  onColorChange: (color: string) => void;
  onSizeChange: (size: number) => void;
  onOpacityChange: (opacity: number) => void;
  onBrushTextureChange: (brushTexture: BrushTexture) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onPreview: () => void;
  onSave: () => void;
};

const COLORS = [
  '#e53935',
  '#fb8c00',
  '#fdd835',
  '#43a047',
  '#1e88e5',
  '#8e24aa',
  '#ec407a',
  '#6d4c41',
  '#ffffff',
  '#202124',
];

const BRUSH_TEXTURES: Array<{ value: BrushTexture; label: string; icon: ReactNode }> = [
  { value: 'marker', label: 'Pen', icon: <PenLine size={18} /> },
  { value: 'paintbrush', label: 'Brush', icon: <Brush size={18} /> },
  { value: 'crayon', label: 'Crayon', icon: <Droplets size={18} /> },
  { value: 'spray', label: 'Spray', icon: <SprayCan size={18} /> },
];

export function PaintToolbar({
  tool,
  color,
  size,
  opacity,
  brushTexture,
  canUndo,
  canRedo,
  isSaving,
  isResetting,
  onToolChange,
  onColorChange,
  onSizeChange,
  onOpacityChange,
  onBrushTextureChange,
  onUndo,
  onRedo,
  onClear,
  onPreview,
  onSave,
}: PaintToolbarProps) {
  return (
    <div className="toolbar" aria-label="Paint tools">
      <div className="toolbar__section">
        <p className="toolbar__label">Tools</p>
        <div className="tool-grid-large">
          {BRUSH_TEXTURES.map((item) => (
            <button
              aria-pressed={tool === 'brush' && brushTexture === item.value}
              className={`tool-tile ${tool === 'brush' && brushTexture === item.value ? 'is-active' : ''}`}
              key={item.value}
              onClick={() => {
                onBrushTextureChange(item.value);
                onToolChange('brush');
              }}
              type="button"
            >
              {item.icon}
              {item.label}
            </button>
          ))}
          <button className={`tool-tile ${tool === 'fill' ? 'is-active' : ''}`} onClick={() => onToolChange('fill')} type="button">
            <PaintBucket size={22} />
            Fill
          </button>
          <button className={`tool-tile ${tool === 'eraser' ? 'is-active' : ''}`} onClick={() => onToolChange('eraser')} type="button">
            <Eraser size={22} />
            Erase
          </button>
          <button className={`tool-tile ${tool === 'eyedropper' ? 'is-active' : ''}`} onClick={() => onToolChange('eyedropper')} type="button">
            <Pipette size={22} />
            Pick
          </button>
        </div>
      </div>
      <div className="toolbar__section">
        <p className="toolbar__label">Colors</p>
        <div className="color-palette" aria-label="Color palette">
          {COLORS.map((item) => (
            <button
              aria-label={`Choose ${item}`}
              aria-pressed={color.toLowerCase() === item}
              className="palette-swatch"
              key={item}
              onClick={() => onColorChange(item)}
              style={{ backgroundColor: item }}
              type="button"
            />
          ))}
          <label className="palette-swatch palette-swatch--custom" title="Custom color">
            <span className="sr-only">Custom color</span>
            <input type="color" value={color} onChange={(event) => onColorChange(event.target.value)} />
          </label>
        </div>
      </div>
      <div className="toolbar__row">
        <label className="toolbar__field">
          Size
          <input
            type="range"
            min="4"
            max="90"
            value={size}
            onChange={(event) => onSizeChange(Number(event.target.value))}
          />
        </label>
        <label className="toolbar__field">
          Opacity
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={opacity}
            onChange={(event) => onOpacityChange(Number(event.target.value))}
          />
        </label>
      </div>
      <div className="toolbar__row toolbar__row--actions">
        <IconButton label="Undo" icon={<Undo2 size={18} />} onClick={onUndo} disabled={!canUndo || isSaving} />
        <IconButton label="Redo" icon={<RotateCw size={18} />} onClick={onRedo} disabled={!canRedo || isSaving} />
        <Button icon={<Trash2 size={18} />} variant="secondary" onClick={onClear} disabled={isSaving || isResetting}>
          {isResetting ? 'Clearing' : 'Clear'}
        </Button>
        <Button icon={<Eye size={18} />} variant="secondary" onClick={onPreview} disabled={isResetting}>
          Preview
        </Button>
        <Button icon={<Save size={18} />} onClick={onSave} disabled={isSaving || isResetting}>
          {isSaving ? 'Saving' : 'Save'}
        </Button>
      </div>
    </div>
  );
}
