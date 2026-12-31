'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export function Label({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn(
        'mb-2 block text-xs font-bold uppercase tracking-wider text-[#9CA3AF]',
        className
      )}
      {...props}
    >
      {children}
      {required && <span className="ml-1 text-[#F5C400]">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="mt-2 text-xs font-semibold text-[#FCA5A5]">{message}</p>;
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-11 w-full rounded-xl border bg-[#0B0B0C] px-4 text-sm font-medium text-white placeholder:text-[#9CA3AF]/65 transition-colors [color-scheme:dark]',
      'focus:border-[#F5C400] focus:outline-none',
      hasError ? 'border-[#EF4444] bg-[#EF4444]/10' : 'border-[#27272A] hover:border-[#F5C400]/50',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'min-h-[96px] w-full rounded-xl border bg-[#0B0B0C] px-4 py-2 text-sm font-medium text-white placeholder:text-[#9CA3AF]/65 transition-colors',
      'focus:border-[#F5C400] focus:outline-none',
      hasError ? 'border-[#EF4444] bg-[#EF4444]/10' : 'border-[#27272A] hover:border-[#F5C400]/50',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }
>(({ className, hasError, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-11 w-full rounded-xl border bg-[#0B0B0C] px-4 text-sm font-medium text-white transition-colors [color-scheme:dark]',
      'focus:border-[#F5C400] focus:outline-none',
      hasError ? 'border-[#EF4444] bg-[#EF4444]/10' : 'border-[#27272A] hover:border-[#F5C400]/50',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';
