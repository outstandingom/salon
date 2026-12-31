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
        'rounded-2xl border-[1.5px] overflow-hidden transition-all duration-150',
        dark
          ? 'bg-[#0A0A0A] text-white border-[#262626]'
          : 'bg-white text-[#0A0A0A] border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A]',
        interactive && !dark && 'hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_#0A0A0A]',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 py-4 border-b border-[#E5E5E0]', className)} {...props} />;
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
  black: 'bg-[#0A0A0A] text-[#FACC15] border-[#0A0A0A]',
  outline: 'bg-white text-[#0A0A0A] border-[#0A0A0A]',
  open: 'bg-[#FACC15] text-[#0A0A0A] border-[#0A0A0A]',
  closed: 'bg-[#171717] text-[#E5E5E5] border-[#171717]',
  pending: 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]',
  confirmed: 'bg-[#FACC15] text-[#0A0A0A] border-[#0A0A0A]',
  completed: 'bg-[#0A0A0A] text-[#FFFFFF] border-[#0A0A0A]',
  cancelled: 'bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]',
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
  return <div className={cn('animate-pulse rounded-xl bg-[#EAEAE4]', className)} />;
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
        'flex flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[#0A0A0A]/30 bg-white px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#FEF9C3] text-[#0A0A0A]">
        {icon}
      </div>
      <h3 className="font-display text-lg font-bold text-[#0A0A0A]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#525252]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
