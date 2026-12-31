'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export function Label({ className, required, children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label className={cn('mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#0A0A0A]', className)} {...props}>
      {children}
      {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs font-semibold text-[#DC2626]">{message}</p>;
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }>(
  ({ className, hasError, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-11 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-sm font-medium text-[#0A0A0A] placeholder:text-[#737373] transition-colors',
        'focus:border-[#0A0A0A] focus:bg-[#FEFCE8] focus:outline-none',
        hasError ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#0A0A0A]/25 hover:border-[#0A0A0A]/60',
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
        'min-h-[96px] w-full rounded-xl border-[1.5px] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0A0A0A] placeholder:text-[#737373] transition-colors',
        'focus:border-[#0A0A0A] focus:bg-[#FEFCE8] focus:outline-none',
        hasError ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#0A0A0A]/25 hover:border-[#0A0A0A]/60',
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
        'h-11 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-sm font-medium text-[#0A0A0A] transition-colors',
        'focus:border-[#0A0A0A] focus:bg-[#FEFCE8] focus:outline-none',
        hasError ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#0A0A0A]/25 hover:border-[#0A0A0A]/60',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';
