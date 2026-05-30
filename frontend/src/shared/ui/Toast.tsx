import { X } from 'lucide-react';
import { IconButton } from './IconButton';

export type ToastMessage = {
  id: number;
  title: string;
  message?: string;
  tone?: 'success' | 'error' | 'neutral';
};

type ToastProps = {
  toast: ToastMessage | null;
  onDismiss: () => void;
};

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) {
    return null;
  }

  return (
    <aside className={`toast toast--${toast.tone ?? 'neutral'}`} role="status" aria-live="polite">
      <div>
        <strong>{toast.title}</strong>
        {toast.message ? <p>{toast.message}</p> : null}
      </div>
      <IconButton label="Dismiss notification" icon={<X size={16} />} onClick={onDismiss} />
    </aside>
  );
}
