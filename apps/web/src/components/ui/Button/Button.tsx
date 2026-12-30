import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends PropsWithChildren {
  /** `neutral` is the outlined second choice. */
  variant?: 'solid' | 'neutral';
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'solid',
  className,
  onClick,
  disabled,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={cn(
      variant === 'neutral' ? 'btn-outline' : 'btn',
      'disabled:cursor-not-allowed',
      className
    )}
  >
    {children}
  </button>
);

export default Button;
