'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export function Label({ className, required, children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label className={cn('mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--g-text)]', className)} {...props}>
      {children}
      {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs font-semibold text-[#DC2626]">{message}</p>;
}

const fieldBase =
  'w-full rounded-xl border-[1.5px] bg-[var(--g-input-bg)] px-3.5 text-sm font-medium text-[var(--g-text)] placeholder:text-[var(--g-text-muted)] shadow-[2px_2px_0px_var(--g-shadow)] transition-all duration-150 focus:bg-[var(--g-input-focus-bg)] focus:border-[var(--g-border)] focus:outline-none focus:shadow-[3px_3px_0px_var(--g-shadow)]';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-11',
        fieldBase,
        hasError ? 'border-[#DC2626] bg-[var(--g-danger-bg)]' : 'border-[var(--g-border)]',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }>(
  ({ className, hasError, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'min-h-[96px] py-2.5',
        fieldBase,
        hasError ? 'border-[#DC2626] bg-[var(--g-danger-bg)]' : 'border-[var(--g-border)]',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }>(
  ({ className, hasError, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-11',
        fieldBase,
        hasError ? 'border-[#DC2626] bg-[var(--g-danger-bg)]' : 'border-[var(--g-border)]',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';
