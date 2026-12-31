import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  interactive = false,
  dark: _dark,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean; dark?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#27272A] bg-[#16161A] text-white overflow-hidden transition-all duration-200',
        interactive && 'gloomi-interactive hover:border-[#F5C400]/55 hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)]',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-6 py-4 border-b border-[#27272A]', className)} {...props} />;
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6', className)} {...props} />;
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
  yellow: 'bg-[#F5C400] text-[#0B0B0C] border-[#F5C400]',
  black: 'bg-[#0B0B0C] text-[#F5C400] border-[#27272A]',
  outline: 'bg-[#16161A] text-[#9CA3AF] border-[#27272A]',
  open: 'bg-[#22C55E] text-[#0B0B0C] border-[#22C55E]',
  closed: 'bg-[#0B0B0C]/90 text-[#9CA3AF] border-[#27272A]',
  pending: 'bg-[#F5C400]/15 text-[#F5C400] border-[#F5C400]/45',
  confirmed: 'bg-[#22C55E] text-[#0B0B0C] border-[#22C55E]',
  completed: 'bg-white/10 text-white border-white/20',
  cancelled: 'bg-[#EF4444]/20 text-[#FCA5A5] border-[#EF4444]/40',
};

export function Badge({
  className,
  variant = 'yellow',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-bold uppercase tracking-wider leading-tight whitespace-nowrap',
        badgeClasses[variant],
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-[#1E1E24] border border-[#27272A]/60', className)} />;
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
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#27272A] bg-[#16161A] px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5C400]/40 bg-[#F5C400]/10 text-[#F5C400]">
        {icon}
      </div>
      <h3 className="font-display text-lg font-bold text-white">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-[#9CA3AF]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
