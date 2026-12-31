'use client';

import * as React from 'react';
import { Loader2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'danger' | 'yellow-outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  success?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#F5C400] text-[#0B0B0C] border border-[#F5C400] hover:bg-[#E0B200] hover:shadow-[0_0_24px_rgba(245,196,0,0.3)]',
  dark:
    'bg-[#16161A] text-white border border-[#27272A] hover:border-[#F5C400]/60 hover:bg-[#1E1E24]',
  outline:
    'bg-[#16161A] text-white border border-[#27272A] hover:border-[#F5C400]/70 hover:text-[#F5C400]',
  'yellow-outline':
    'bg-[#F5C400]/10 text-[#F5C400] border border-[#F5C400]/60 hover:bg-[#F5C400] hover:text-[#0B0B0C] hover:shadow-[0_0_20px_rgba(245,196,0,0.25)]',
  ghost:
    'bg-transparent text-[#9CA3AF] border border-transparent hover:bg-white/8 hover:text-white',
  danger:
    'bg-[#EF4444]/15 text-[#FCA5A5] border border-[#EF4444]/50 hover:bg-[#EF4444] hover:text-white',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-xs font-bold rounded-xl gap-2',
  md: 'h-11 px-4 text-sm font-bold rounded-xl gap-2',
  lg: 'h-12 px-6 text-sm font-extrabold rounded-2xl gap-2',
  icon: 'h-10 w-10 rounded-xl justify-center p-0',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      success = false,
      fullWidth = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'gloomi-interactive inline-flex items-center justify-center whitespace-nowrap cursor-pointer select-none disabled:opacity-50 disabled:pointer-events-none',
          success
            ? 'bg-[#22C55E] text-[#0B0B0C] border border-[#22C55E] shadow-[0_0_24px_rgba(34,197,94,0.35)]'
            : variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {!loading && success && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
