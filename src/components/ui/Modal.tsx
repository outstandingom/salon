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
  theme = 'light',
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

  const isDark = theme === 'dark';

  if (variant === 'drawer') {
    return (
      <div className="fixed inset-0 z-50 flex justify-end">
        <div
          className={cn(
            'fixed inset-0 backdrop-blur-[2px]',
            isDark ? 'bg-black/80' : 'bg-[#0A0A0A]/65'
          )}
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={cn(
            'relative z-10 flex h-full w-full max-w-lg flex-col shadow-2xl',
            isDark
              ? 'border-l border-white/10 bg-[#0A0A0A] text-white'
              : 'border-l-2 border-[#0A0A0A] bg-[#F7F7F5] text-[#0A0A0A]'
          )}
        >
          <div
            className={cn(
              'flex items-center justify-between gap-3 px-4 py-4 sm:px-5',
              isDark
                ? 'border-b border-white/10 bg-[#0A0A0A] text-white'
                : 'border-b-[1.5px] border-[#0A0A0A] bg-[#0A0A0A] text-white'
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-200 transition hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <div className="min-w-0">
                <h2
                  className={cn(
                    'font-display font-bold tracking-tight truncate',
                    isDark ? 'text-[19px] text-white' : 'text-lg text-[#FACC15]'
                  )}
                >
                  {title}
                </h2>
                {subtitleNode ? (
                  <div className="truncate">{subtitleNode}</div>
                ) : (
                  subtitle && (
                    <p
                      className={cn(
                        'mt-0.5 text-xs truncate',
                        isDark ? 'text-neutral-400' : 'text-neutral-300'
                      )}
                    >
                      {subtitle}
                    </p>
                  )
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className={cn(
                'flex shrink-0 items-center justify-center transition cursor-pointer',
                isDark
                  ? 'h-10 w-10 rounded-full border border-white/15 bg-[#161616] text-neutral-300 hover:border-[#FACC15] hover:text-[#FACC15]'
                  : 'h-9 w-9 rounded-xl border border-[#FACC15]/40 bg-[#1A1A1A] text-[#FACC15] hover:bg-[#FACC15] hover:text-[#0A0A0A]'
              )}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className={cn('flex-1 overflow-y-auto', isDark ? 'bg-[#0A0A0A] px-4 py-5 sm:px-5' : 'p-5')}>
            {children}
          </div>
          {footer && (
            <div
              className={cn(
                'pb-safe',
                isDark
                  ? 'border-t border-white/10 bg-[#0A0A0A] px-4 py-4 sm:px-5'
                  : 'border-t-[1.5px] border-[#0A0A0A] bg-white px-5 py-3.5'
              )}
            >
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
        className={cn(
          'fixed inset-0 backdrop-blur-[2px]',
          isDark ? 'bg-black/80' : 'bg-[#0A0A0A]/65'
        )}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden',
          isDark
            ? 'border border-white/15 bg-[#121212] text-white shadow-[0_0_40px_rgba(0,0,0,0.8)]'
            : 'border-[1.5px] border-[#0A0A0A] bg-white shadow-[6px_6px_0px_#0A0A0A]',
          maxWidth
        )}
      >
        <div
          className={cn(
            'flex items-start justify-between gap-3 px-5 py-4 text-white',
            isDark ? 'border-b border-white/10 bg-[#0E0E0E]' : 'border-b-[1.5px] border-[#0A0A0A] bg-[#0A0A0A]'
          )}
        >
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-[#FACC15] truncate">{title}</h2>
            {subtitleNode ? (
              subtitleNode
            ) : (
              subtitle && <p className={cn('mt-0.5 text-xs', isDark ? 'text-neutral-400' : 'text-neutral-300')}>{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className={cn(
              'flex shrink-0 items-center justify-center transition cursor-pointer',
              isDark
                ? 'h-9 w-9 rounded-full border border-white/15 bg-[#1A1A1A] text-neutral-300 hover:border-[#FACC15] hover:text-[#FACC15]'
                : 'h-9 w-9 rounded-xl border border-[#FACC15]/40 bg-[#1A1A1A] text-[#FACC15] hover:bg-[#FACC15] hover:text-[#0A0A0A]'
            )}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div
            className={cn(
              'px-5 py-3.5 pb-safe',
              isDark ? 'border-t border-white/10 bg-[#0E0E0E]' : 'border-t-[1.5px] border-[#E5E5E0] bg-[#F7F7F5]'
            )}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
