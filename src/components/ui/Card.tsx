import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  interactive = false,
  dark = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean; dark?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl overflow-hidden',
        dark
          ? 'bg-[#0A0A0A] text-white border-[1.5px] border-[#FACC15] shadow-[3px_3px_0px_#FACC15] transition-all duration-150'
          : 'g-card',
        interactive && !dark && 'g-card-interactive',
        interactive && dark && 'hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#FACC15]',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 py-4 border-b border-[var(--g-divider)]', className)} {...props} />;
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}

export type BadgeVariant =
  | 'yellow'
  | 'black'
  | 'outline'
  | 'open'
  | 'closed'
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

const badgeClasses: Record<BadgeVariant, string> = {
  yellow: 'bg-[#FACC15] text-[#0A0A0A] border-[#0A0A0A]',
  black: 'bg-[#0A0A0A] text-[#FACC15] border-[#FACC15]',
  outline: 'bg-[var(--g-surface)] text-[var(--g-text)] border-[var(--g-border)]',
  open: 'bg-[#FACC15] text-[#0A0A0A] border-[#0A0A0A]',
  closed: 'bg-[#171717] text-[#E5E5E5] border-[var(--g-border-subtle)]',
  pending: 'bg-[var(--g-warn-bg)] text-[var(--g-warn-text)] border-[var(--g-warn-border)]',
  confirmed: 'bg-[#22C55E] text-[#0A0A0A] border-[#0A0A0A]',
  completed: 'bg-[#0A0A0A] text-[#FFFFFF] border-[var(--g-border)]',
  cancelled: 'bg-[var(--g-danger-bg)] text-[var(--g-danger-text)] border-[var(--g-danger-border)]',
};

export function Badge({
  className,
  variant = 'yellow',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider leading-tight whitespace-nowrap',
        badgeClasses[variant],
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-[var(--g-skeleton)]', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'g-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)] shadow-[2.5px_2.5px_0px_var(--g-shadow)]">
        {icon}
      </div>
      <h3 className="font-display text-lg font-bold text-[var(--g-text)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-[var(--g-text-muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
