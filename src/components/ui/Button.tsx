'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'danger' | 'yellow-outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#FACC15] text-[#0A0A0A] border-[1.5px] border-[#0A0A0A] shadow-[2.5px_2.5px_0px_#0A0A0A] hover:bg-[#EAB308] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0px_#0A0A0A]',
  dark:
    'bg-[#0A0A0A] text-[#FACC15] border-[1.5px] border-[#0A0A0A] shadow-[2.5px_2.5px_0px_#FACC15] hover:bg-[#1C1C1C] active:translate-x-[1px] active:translate-y-[1px]',
  outline:
    'bg-white text-[#0A0A0A] border-[1.5px] border-[#0A0A0A] hover:bg-[#FEF9C3] active:bg-[#FEF08A]',
  'yellow-outline':
    'bg-transparent text-[#FACC15] border-[1.5px] border-[#FACC15] hover:bg-[#FACC15] hover:text-[#0A0A0A]',
  ghost: 'bg-transparent text-[#0A0A0A] border border-transparent hover:bg-[#0A0A0A]/5',
  danger:
    'bg-[#DC2626] text-white border-[1.5px] border-[#0A0A0A] hover:bg-[#B91C1C]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs font-semibold rounded-lg gap-1.5',
  md: 'h-11 px-4.5 text-sm font-semibold rounded-xl gap-2',
  lg: 'h-12 px-6 text-sm font-bold rounded-xl gap-2',
  icon: 'h-10 w-10 rounded-xl justify-center p-0',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading = false, fullWidth = false, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 cursor-pointer select-none disabled:opacity-55 disabled:pointer-events-none',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
