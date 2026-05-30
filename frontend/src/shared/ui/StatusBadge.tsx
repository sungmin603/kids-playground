type StatusBadgeProps = {
  label: string;
  tone?: 'ready' | 'success' | 'processing' | 'warning' | 'error' | 'neutral';
};

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return <span className={`status-badge status-badge--${tone}`}>{label}</span>;
}
