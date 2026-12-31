'use client';

import * as React from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  subtitleNode,
  onBack,
  children,
  footer,
  maxWidth = 'max-w-2xl',
  variant = 'center',
  theme = 'dark',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  subtitleNode?: React.ReactNode;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  variant?: 'center' | 'drawer';
  theme?: 'light' | 'dark';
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

  const isDark = theme !== 'light';

  if (variant === 'drawer') {
    return (
      <div className="fixed inset-0 z-50 flex justify-end">
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-[3px]"
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={cn(
            'relative z-10 flex h-full w-full max-w-lg flex-col shadow-2xl',
            isDark
              ? 'border-l border-[#27272A] bg-[#0B0B0C] text-white'
              : 'border-l-2 border-[#0B0B0C] bg-[#16161A] text-white'
          )}
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#27272A] bg-[#0B0B0C] px-4 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="gloomi-interactive flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white hover:bg-[#16161A] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold tracking-tight text-white truncate">
                  {title}
                </h2>
                {subtitleNode ? (
                  <div className="truncate">{subtitleNode}</div>
                ) : (
                  subtitle && <p className="mt-1 text-xs text-[#9CA3AF] truncate">{subtitle}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="gloomi-interactive flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#27272A] bg-[#16161A] text-[#9CA3AF] hover:border-[#F5C400] hover:text-[#F5C400] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto bg-[#0B0B0C] p-4 sm:p-6">{children}</div>
          {footer && (
            <div className="border-t border-[#27272A] bg-[#0B0B0C] p-4 sm:px-6 pb-safe">
              {footer}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-3xl sm:rounded-2xl border border-[#27272A] bg-[#16161A] text-white shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#27272A] bg-[#0B0B0C] px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-[#F5C400] truncate">{title}</h2>
            {subtitleNode ? (
              subtitleNode
            ) : (
              subtitle && <p className="mt-1 text-xs text-[#9CA3AF]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="gloomi-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#27272A] bg-[#16161A] text-[#9CA3AF] hover:border-[#F5C400] hover:text-[#F5C400] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && (
          <div className="border-t border-[#27272A] bg-[#0B0B0C] px-6 py-4 pb-safe">{footer}</div>
        )}
      </div>
    </div>
  );
}
