import { ButtonHTMLAttributes, ReactNode } from 'react';
import { classNames } from '../lib/classNames';

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
};

export function IconButton({ label, icon, variant = 'secondary', className, ...props }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      title={label}
      className={classNames('button', 'icon-button', `button--${variant}`, className)}
      {...props}
    >
      {icon}
    </button>
  );
}
