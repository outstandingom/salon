import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AppUser, Salon } from '@/types/database';

export const TOKEN_PERCENTAGE = 0.2;
export const MAX_SERVICES_PER_BOOKING = 10;
export const DEFAULT_SALON_IMAGE =
  'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80';
export const DEFAULT_BARBER_IMAGE =
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function isMerchant(user: Pick<AppUser, 'role' | 'account_type'> | null | undefined): boolean {
  if (!user) return false;
  return (
    user.role === 'partner' ||
    user.account_type === 'merchant' ||
    user.account_type === 'salon_owner'
  );
}

export function timeToMinutes(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTime(timeStr?: string | null): string {
  if (!timeStr) return '—';
  const [hoursRaw, minutesRaw] = timeStr.split(':').map(Number);
  const hours = hoursRaw || 0;
  const minutes = minutesRaw || 0;
  const period = hours >= 12 ? 'PM' : 'AM';
  const formattedHours = hours % 12 || 12;
  return `${formattedHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatBookingDate(dateStr?: string | null, withWeekday = false): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    weekday: withWeekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function checkSalonOpen(salon: Pick<Salon, 'opening_time' | 'closing_time' | 'closed_on_sunday'>): boolean {
  const now = new Date();
  if (salon.closed_on_sunday && now.getDay() === 0) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  const open = timeToMinutes(salon.opening_time);
  const close = timeToMinutes(salon.closing_time);
  if (close <= open) return true;
  return current >= open && current < close;
}

export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateIndianPhone(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(phone.trim());
}

export function validateUPI(upi: string): boolean {
  return /^[a-zA-Z0-9.\-_]{2,49}@[a-zA-Z]{2,}$/.test(upi.trim());
}

export function validateUTR(utr: string): boolean {
  return /^[0-9A-Za-z]{8,22}$/.test(utr.trim());
}

export function passwordStrength(password: string): { score: number; label: 'Weak' | 'Fair' | 'Strong'; color: string } {
  let score = 0;
  if (password.length >= 8) score += 25;
  if (/[a-z]/.test(password)) score += 20;
  if (/[A-Z]/.test(password)) score += 20;
  if (/[0-9]/.test(password)) score += 20;
  if (/[^A-Za-z0-9]/.test(password)) score += 15;
  if (score < 50) return { score, label: 'Weak', color: 'bg-red-500' };
  if (score < 80) return { score, label: 'Fair', color: 'bg-amber-400' };
  return { score: Math.min(100, score), label: 'Strong', color: 'bg-emerald-500' };
}

export function getFriendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'Invalid email or password. Please try again.';
  if (lower.includes('email not confirmed')) return 'Please verify your email address before signing in.';
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('rate limit')) return 'Too many attempts. Please wait a moment and try again.';
  if (lower.includes('placeholder') || lower.includes('fetch failed')) {
    return 'Supabase is not configured yet. Add your NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.';
  }
  return message || 'Something went wrong. Please try again.';
}

export function shortBookingId(id: string): string {
  return `#ST${String(id).replace(/-/g, '').substring(0, 8).toUpperCase()}`;
}
