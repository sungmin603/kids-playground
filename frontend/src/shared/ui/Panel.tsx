import { ReactNode } from 'react';

type PanelProps = {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Panel({ title, action, children, className }: PanelProps) {
  return (
    <section className={`panel ${className ?? ''}`.trim()}>
      {(title || action) && (
        <div className="panel__header">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      )}
      <div className="panel__body">{children}</div>
    </section>
  );
}
