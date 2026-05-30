import { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { classNames } from '../lib/classNames';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  asLink?: string;
};

export function Button({ children, icon, variant = 'primary', className, asLink, ...props }: ButtonProps) {
  if (asLink) {
    return (
      <Link className={classNames('button', `button--${variant}`, className)} to={asLink}>
        {icon}
        <span>{children}</span>
      </Link>
    );
  }

  return (
    <button className={classNames('button', `button--${variant}`, className)} {...props}>
      {icon}
      <span>{children}</span>
    </button>
  );
}
