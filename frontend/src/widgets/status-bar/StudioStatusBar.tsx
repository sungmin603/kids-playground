import { StatusBadge } from '../../shared/ui/StatusBadge';

type StudioStatusBarProps = {
  axis: string;
  isDirty: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
};

export function StudioStatusBar({ axis, isDirty, saveStatus }: StudioStatusBarProps) {
  const label =
    saveStatus === 'saving'
      ? 'Saving'
      : saveStatus === 'saved'
        ? 'Saved'
        : saveStatus === 'error'
          ? 'Save failed'
          : isDirty
            ? 'Unsaved changes'
            : 'Clean session';

  const tone =
    saveStatus === 'error' ? 'error' : saveStatus === 'saved' ? 'success' : isDirty ? 'warning' : 'neutral';

  return (
    <div className="status-bar">
      <p>Axis: {axis}</p>
      <StatusBadge label={label} tone={tone} />
    </div>
  );
}
