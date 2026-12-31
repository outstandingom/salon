'use client';

import * as React from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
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
  theme = 'auto',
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
  theme?: 'auto' | 'light' | 'dark';
}) {
  const { theme: activeTheme } = useTheme();
  const resolvedTheme = theme === 'auto' ? activeTheme : theme;
  const isDark = resolvedTheme === 'dark';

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
        <div
          className={cn(
            'fixed inset-0 backdrop-blur-[2px]',
            isDark ? 'bg-black/80' : 'bg-[#0A0A0A]/60'
          )}
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          data-theme={resolvedTheme}
          className="relative z-10 flex h-full w-full max-w-lg flex-col border-l-2 border-[var(--g-border)] bg-[var(--g-bg)] text-[var(--g-text)] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] px-4 py-4 text-white sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Go back"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FACC15]/50 bg-[#141414] text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-[19px] font-bold tracking-tight text-[#FACC15] truncate">
                  {title}
                </h2>
                {subtitleNode ? (
                  <div className="truncate">{subtitleNode}</div>
                ) : (
                  subtitle && (
                    <p className="mt-0.5 text-xs text-neutral-300 truncate">{subtitle}</p>
                  )
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#FACC15] bg-[#141414] text-[#FACC15] shadow-[2px_2px_0px_#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto bg-[var(--g-bg)] px-4 py-5 sm:px-5">
            {children}
          </div>
          {footer && (
            <div className="border-t-[1.5px] border-[var(--g-border)] bg-[var(--g-surface)] px-4 py-4 pb-safe sm:px-5">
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
          isDark ? 'bg-black/80' : 'bg-[#0A0A0A]/60'
        )}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-theme={resolvedTheme}
        className={cn(
          'relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface)] text-[var(--g-text)] shadow-[5px_5px_0px_var(--g-shadow)] sm:rounded-2xl',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-[#FACC15] truncate">{title}</h2>
            {subtitleNode ? (
              subtitleNode
            ) : (
              subtitle && <p className="mt-0.5 text-xs text-neutral-300">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#FACC15] bg-[#141414] text-[#FACC15] shadow-[2px_2px_0px_#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto bg-[var(--g-bg)] p-5">{children}</div>
        {footer && (
          <div className="border-t-[1.5px] border-[var(--g-border)] bg-[var(--g-surface)] px-5 py-3.5 pb-safe">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
