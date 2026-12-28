'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-2xl',
  variant = 'center',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  variant?: 'center' | 'drawer';
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  if (variant === 'drawer') {
    return (
      <div className="fixed inset-0 z-50 flex justify-end">
        <div className="fixed inset-0 bg-[#0A0A0A]/65 backdrop-blur-[2px]" onClick={onClose} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="relative z-10 flex h-full w-full max-w-lg flex-col border-l-2 border-[#0A0A0A] bg-[#F7F7F5] shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-[#0A0A0A] bg-[#0A0A0A] px-5 py-4 text-white">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-tight text-[#FACC15] truncate">{title}</h2>
              {subtitle && <p className="mt-0.5 text-xs text-neutral-300 truncate">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FACC15]/40 bg-[#1A1A1A] text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
          {footer && (
            <div className="border-t-[1.5px] border-[#0A0A0A] bg-white px-5 py-3.5 pb-safe">{footer}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="fixed inset-0 bg-[#0A0A0A]/65 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-3xl sm:rounded-2xl border-[1.5px] border-[#0A0A0A] bg-white shadow-[6px_6px_0px_#0A0A0A] overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-[#0A0A0A] bg-[#0A0A0A] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-[#FACC15] truncate">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-neutral-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FACC15]/40 bg-[#1A1A1A] text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="border-t-[1.5px] border-[#E5E5E0] bg-[#F7F7F5] px-5 py-3.5 pb-safe">{footer}</div>
        )}
      </div>
    </div>
  );
}
