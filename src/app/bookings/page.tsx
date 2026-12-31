'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarCheck,
  Check,
  Clock,
  MapPin,
  Phone,
  RefreshCw,
  Scissors,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import type { Booking, BookingStatus } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { PromoAdBanner } from '@/components/PromoAdBanner';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  cn,
  DEFAULT_SALON_IMAGE,
  formatBookingDate,
  formatINR,
  formatTime,
  isMerchant,
  shortBookingId,
} from '@/lib/utils';

type TabFilter = 'upcoming' | 'completed' | 'cancelled' | 'all';

function bookingOtpCode(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % 9000;
  }
  return String(1000 + Math.abs(hash));
}

function formatRelativeBookingDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const clean = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const tmr = new Date(now);
  tmr.setDate(tmr.getDate() + 1);
  const tomorrowStr = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;
  if (clean === todayStr) return 'Today';
  if (clean === tomorrowStr) return 'Tomorrow';
  return formatBookingDate(dateStr, true);
}

function getMapsUrl(booking: Booking): string {
  const query = [booking.salons?.name, booking.salons?.address, booking.salons?.city]
    .filter(Boolean)
    .join(' ')
    .trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || 'Salon')}`;
}

export default function BookingsPage() {
  const router = useRouter();
  const { authUser, appUser, session, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const partner = isMerchant(appUser);
  const [viewMode, setViewMode] = React.useState<'customer' | 'owner'>('customer');
  const [tab, setTab] = React.useState<TabFilter>('upcoming');
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [refreshedFeedback, setRefreshedFeedback] = React.useState(false);
  const hasLoadedRef = React.useRef(false);

  const [detailBooking, setDetailBooking] = React.useState<Booking | null>(null);
  const [pendingAction, setPendingAction] = React.useState<{ booking: Booking; status: BookingStatus } | null>(null);
  const [updating, setUpdating] = React.useState(false);

  React.useEffect(() => {
    if (partner) setViewMode('owner');
  }, [partner]);

  const loadBookings = React.useCallback(
    async (silent = false) => {
      if (!appUser) {
        setLoading(false);
        return;
      }
      if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      try {
        let query = supabase.from('bookings').select(`
          *,
          salons(id, name, address, city, image_url, contact_phone, upi_id),
          barbers(id, name, specialization, experience_years, image_url, rating),
          booking_services(
            id,
            service_id,
            service_name_snapshot,
            quantity,
            price,
            salon_services(service_name, price, estimated_time_minutes)
          )
        `);

        if (viewMode === 'customer') {
          query = query.eq('customer_id', appUser.id);
        } else {
          const { data: salons } = await supabase.from('salons').select('id').eq('user_id', appUser.id);
          const ids = (salons ?? []).map((s) => s.id);
          if (ids.length === 0) {
            setBookings([]);
            hasLoadedRef.current = true;
            setLoading(false);
            setRefreshing(false);
            return;
          }
          query = query.in('salon_id', ids);
        }

        const { data, error } = await query
          .order('booking_date', { ascending: false })
          .order('booking_time', { ascending: false });
        if (error) throw error;
        setBookings((data as Booking[]) ?? []);
        hasLoadedRef.current = true;
        if (silent) {
          setRefreshedFeedback(true);
          window.setTimeout(() => setRefreshedFeedback(false), 1400);
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to load bookings', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [appUser, viewMode, toast]
  );

  React.useEffect(() => {
    if (!authLoading) void loadBookings(hasLoadedRef.current);
  }, [authLoading, loadBookings]);

  const upcomingCount = React.useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return bookings.filter(
      (b) => ['pending', 'pending_payment', 'confirmed'].includes(b.status) && b.booking_date >= today
    ).length;
  }, [bookings]);

  const filtered = React.useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return bookings.filter((b) => {
      if (tab === 'upcoming') {
        return ['pending', 'pending_payment', 'confirmed'].includes(b.status) && b.booking_date >= today;
      }
      if (tab === 'completed') return b.status === 'completed';
      if (tab === 'cancelled') return b.status === 'cancelled';
      return true;
    });
  }, [bookings, tab]);

  const confirmStatusUpdate = async () => {
    if (!pendingAction) return;
    setUpdating(true);
    try {
      const res = await fetch('/api/bookings/status', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          booking_id: pendingAction.booking.id,
          status: pendingAction.status,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Error updating booking');

      const updatedId = pendingAction.booking.id;
      const nextStatus = pendingAction.status;
      const notified = json.pushSent > 0 ? ' (push notification sent)' : '';
      toast(`Booking updated to ${nextStatus.toUpperCase()}${notified}`, 'success');
      setBookings((prev) =>
        prev.map((b) => (b.id === updatedId ? { ...b, status: nextStatus } : b))
      );
      setPendingAction(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error updating booking', 'error');
    } finally {
      setUpdating(false);
    }
  };

  if (!authLoading && !authUser) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-4 py-14 text-white">
        <div className="mx-auto max-w-md rounded-3xl border border-dashed border-[#27272A] bg-[#16161A] px-6 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5C400]/45 bg-[#F5C400]/10 text-[#F5C400]">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">Sign in to view your bookings</h2>
          <p className="mt-1.5 text-sm text-neutral-400">
            Track upcoming salon appointments, OTP check-in codes, and UPI token payments.
          </p>
          <div className="mt-5">
            <Link href="/login">
              <Button type="button" variant="primary">Login to Continue</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: TabFilter; label: string }[] = [
    { id: 'upcoming', label: `Upcoming (${upcomingCount})` },
    { id: 'completed', label: 'Completed' },
    { id: 'cancelled', label: 'Cancelled' },
    { id: 'all', label: 'All Bookings' },
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white">
      <div className="mx-auto max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl">
        {/* Top Dark Header Card */}
        <div className="mb-5 rounded-3xl border border-[#27272A] bg-[#16161A] p-5 sm:p-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C400]/45 bg-[#F5C400]/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5C400] shadow-[0_0_18px_rgba(245,196,0,0.16)]">
            <Sparkles className="h-3.5 w-3.5" />
            {viewMode === 'owner' ? 'Salon Owner View' : 'Customer View'}
          </span>

          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white">
            {viewMode === 'owner' ? 'Incoming Salon Bookings' : 'My Appointments'}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadBookings(true)}
              className={cn(
                'gloomi-interactive inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer',
                refreshedFeedback
                  ? 'border-[#22C55E] bg-[#22C55E] text-[#0B0B0C]'
                  : 'border-[#F5C400]/55 bg-[#16161A] text-[#F5C400] hover:bg-[#F5C400] hover:text-[#0B0B0C]'
              )}
            >
              {refreshedFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  Refreshed
                </>
              ) : (
                <>
                  <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
                  Refresh
                </>
              )}
            </button>

            {partner && (
              <div className="flex rounded-xl border border-[#27272A] bg-[#16161A] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('customer')}
                  className={cn(
                    'gloomi-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer',
                    viewMode === 'customer' ? 'bg-[#F5C400] text-[#0B0B0C]' : 'text-[#9CA3AF] hover:text-white'
                  )}
                >
                  <User className="h-3.5 w-3.5" /> Customer
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('owner')}
                  className={cn(
                    'gloomi-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer',
                    viewMode === 'owner' ? 'bg-[#F5C400] text-[#0B0B0C]' : 'text-[#9CA3AF] hover:text-white'
                  )}
                >
                  <Store className="h-3.5 w-3.5" /> Salon
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="mb-5 flex flex-wrap gap-2.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'gloomi-interactive rounded-full border px-4 py-2 text-xs cursor-pointer',
                  active
                    ? 'border-[#F5C400] bg-[#F5C400] font-bold text-[#0B0B0C] shadow-[0_0_16px_rgba(245,196,0,0.22)]'
                    : 'border-[#27272A] bg-[#16161A] font-semibold text-white hover:border-[#F5C400]/50'
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="space-y-4">
            <div className="h-60 animate-pulse rounded-3xl border border-[#27272A] bg-[#16161A]" />
            <div className="h-60 animate-pulse rounded-3xl border border-[#27272A] bg-[#16161A]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#27272A] bg-[#16161A] px-6 py-12 text-center">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5C400]/40 bg-[#F5C400]/10 text-[#F5C400]">
              <Scissors className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              No {tab === 'all' ? '' : tab} bookings
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-neutral-400">
              {viewMode === 'customer'
                ? 'Book your next haircut or grooming session in seconds.'
                : 'When customers book your salon services, they will appear right here.'}
            </p>
            {viewMode === 'customer' && (
              <div className="mt-5">
                <Link href="/">
                  <Button type="button" variant="primary" size="sm">
                    Browse Salons
                  </Button>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((booking) => {
              const serviceNames = (booking.booking_services ?? [])
                .map((item) => item.salon_services?.service_name || item.service_name_snapshot)
                .filter(Boolean)
                .join(' & ');
              const subtitle = serviceNames || 'Salon Appointment';
              const isUpcomingCard = ['confirmed', 'pending', 'pending_payment'].includes(booking.status);
              const total = Number(booking.total_amount ?? 0);
              const tokenPaid = Number(booking.token_amount ?? 0);
              const remaining = Math.max(0, total - tokenPaid);

              return (
                <article
                  key={booking.id}
                  className={cn(
                    'rounded-3xl border p-4 sm:p-5',
                    isUpcomingCard
                      ? 'border-[#F5C400]/35 bg-gradient-to-b from-[#17150F] via-[#131313] to-[#111111] shadow-[0_0_28px_rgba(245,196,0,0.08)]'
                      : 'border-[#27272A] bg-[#16161A]'
                  )}
                >
                  {/* Row 1: Status + OTP */}
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider',
                        booking.status === 'confirmed' && 'bg-[#22C55E] text-[#0B0B0C]',
                        (booking.status === 'pending' || booking.status === 'pending_payment') &&
                          'border border-[#F5C400]/45 bg-[#F5C400]/15 text-[#F5C400]',
                        booking.status === 'completed' &&
                          'border border-[#27272A] bg-white/10 text-white',
                        booking.status === 'cancelled' &&
                          'border border-[#EF4444]/40 bg-[#EF4444]/20 text-[#FCA5A5]'
                      )}
                    >
                      {booking.status === 'confirmed' && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      {booking.status.replace('_', ' ')}
                    </span>

                    <span className="rounded-lg border border-[#F5C400]/40 bg-[#1B1810] px-3 py-1 font-mono text-xs font-bold text-[#F5C400]">
                      OTP: {bookingOtpCode(booking.id)}
                    </span>
                  </div>

                  {/* Row 2: Thumbnail + Appointment Details */}
                  <div className="flex gap-3.5">
                    <img
                      src={booking.salons?.image_url || DEFAULT_SALON_IMAGE}
                      alt={booking.salons?.name || 'Salon'}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-[#27272A] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-lg font-bold leading-snug text-white">
                        {booking.salons?.name || 'Salon'}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-neutral-300 sm:text-sm">{subtitle}</p>
                      <div className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#F5C400]">
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>
                          {formatRelativeBookingDate(booking.booking_date)}, {formatTime(booking.booking_time)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-neutral-400">
                        {booking.total_duration_minutes || 30} min Precision Slot · Zero Wait
                      </p>
                      <p className="mt-1 truncate text-xs text-neutral-400">
                        {viewMode === 'owner'
                          ? `Client: ${booking.customer_name} (${booking.customer_phone})`
                          : [booking.salons?.address, booking.salons?.city].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>

                  {/* Row 3: UPI Token Summary Bar */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#F5C400]/30 bg-[#1D190F] px-3.5 py-2.5 text-xs">
                    <span className="rounded-md bg-[#F5C400]/20 px-2 py-0.5 font-mono text-[11px] font-bold text-[#F5C400]">
                      20%
                    </span>
                    <span className="text-neutral-200">
                      UPI Token Paid: <strong className="text-white">{formatINR(tokenPaid)}</strong> · Pay{' '}
                      <span className="text-neutral-300">{formatINR(remaining)} at Salon</span>
                    </span>
                  </div>

                  {/* Row 4: Navigate + View Details */}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <a
                      href={getMapsUrl(booking)}
                      target="_blank"
                      rel="noreferrer"
                      className="gloomi-interactive flex h-11 items-center justify-center gap-2 rounded-xl border border-[#27272A] bg-[#0B0B0C] text-sm font-semibold text-white hover:border-[#F5C400]/60 hover:text-[#F5C400]"
                    >
                      <MapPin className="h-4 w-4 text-neutral-400" />
                      Navigate
                    </a>
                    <button
                      type="button"
                      onClick={() => setDetailBooking(booking)}
                      className="gloomi-interactive flex h-11 items-center justify-center rounded-xl bg-[#F5C400] text-sm font-bold text-[#0B0B0C] hover:bg-[#E0B200] hover:shadow-[0_0_20px_rgba(245,196,0,0.3)] cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>

                  {/* Contextual Secondary Actions */}
                  {viewMode === 'customer' &&
                    ['pending', 'pending_payment', 'confirmed'].includes(booking.status) && (
                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setPendingAction({ booking, status: 'cancelled' })}
                          className="text-xs font-semibold text-neutral-400 underline decoration-white/20 underline-offset-4 transition hover:text-[#FCA5A5] cursor-pointer"
                        >
                          Cancel Booking
                        </button>
                      </div>
                    )}

                  {viewMode === 'customer' && booking.status === 'completed' && (
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => router.push('/')}
                        className="text-xs font-bold text-[#F5C400] underline decoration-[#F5C400]/40 underline-offset-4 hover:text-[#FEF08A] cursor-pointer"
                      >
                        Book Again
                      </button>
                    </div>
                  )}

                  {viewMode === 'owner' && (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#27272A] pt-3">
                      {(['pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={booking.status === st}
                          onClick={() => setPendingAction({ booking, status: st })}
                          className={cn(
                            'gloomi-interactive rounded-lg border px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer',
                            booking.status === st
                              ? 'cursor-default border-[#F5C400] bg-[#F5C400] text-[#0B0B0C]'
                              : 'border-[#27272A] bg-[#0B0B0C] text-[#9CA3AF] hover:border-[#F5C400]/60 hover:text-white'
                          )}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom Promo Ad Banner matching mockup */}
        <PromoAdBanner className="mt-6" />
      </div>

      {/* Dark Booking Details Modal */}
      <Modal
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title={`Booking ${detailBooking ? shortBookingId(detailBooking.id) : ''}`}
        subtitle={detailBooking?.salons?.name}
        theme="dark"
      >
        {detailBooking && (
          <div className="space-y-4 text-sm text-neutral-200">
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider',
                  detailBooking.status === 'confirmed' && 'bg-[#22C55E] text-[#0B0B0C]',
                  (detailBooking.status === 'pending' || detailBooking.status === 'pending_payment') &&
                    'border border-[#F5C400]/45 bg-[#F5C400]/15 text-[#F5C400]',
                  detailBooking.status === 'completed' && 'border border-[#27272A] bg-white/10 text-white',
                  detailBooking.status === 'cancelled' && 'border border-[#EF4444]/40 bg-[#EF4444]/20 text-[#FCA5A5]'
                )}
              >
                {detailBooking.status.replace('_', ' ')}
              </span>
              <span className="rounded-lg border border-[#F5C400]/40 bg-[#1B1810] px-3 py-1 font-mono text-xs font-bold text-[#F5C400]">
                OTP: {bookingOtpCode(detailBooking.id)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1 rounded-xl border border-[#27272A] bg-[#16161A] p-3.5 text-xs">
                <div className="font-bold uppercase tracking-wider text-[#F5C400]">Appointment</div>
                <div className="text-white">
                  {formatBookingDate(detailBooking.booking_date, true)} at {formatTime(detailBooking.booking_time)}
                </div>
                <div>
                  Barber: <strong className="text-white">{detailBooking.barbers?.name || 'Any Available'}</strong>
                </div>
                <div className="text-neutral-400">
                  {detailBooking.salons?.address}, {detailBooking.salons?.city}
                </div>
              </div>
              <div className="space-y-1 rounded-xl border border-[#27272A] bg-[#16161A] p-3.5 text-xs">
                <div className="font-bold uppercase tracking-wider text-[#F5C400]">Client</div>
                <div>
                  <strong className="text-white">{detailBooking.customer_name}</strong>
                </div>
                <div className="flex items-center gap-1 text-neutral-300">
                  <Phone className="h-3 w-3" /> {detailBooking.customer_phone}
                </div>
                {detailBooking.customer_email && (
                  <div className="break-all text-neutral-400">{detailBooking.customer_email}</div>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#27272A]">
              {(detailBooking.booking_services ?? []).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between border-b border-[#27272A] bg-[#16161A] px-4 py-2.5 text-xs last:border-b-0"
                >
                  <span className="font-semibold text-white">
                    {item.salon_services?.service_name || item.service_name_snapshot || 'Service'}
                  </span>
                  <span className="font-mono font-bold text-neutral-200">{formatINR(item.price)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between bg-[#F5C400] px-4 py-3 text-sm font-bold text-[#0B0B0C]">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(detailBooking.total_amount)}</span>
              </div>
            </div>

            {detailBooking.token_utr && (
              <div className="rounded-xl border border-[#F5C400]/35 bg-[#1B170C] px-4 py-2.5 text-xs text-neutral-200">
                <strong className="text-[#F5C400]">Token Paid:</strong> {formatINR(detailBooking.token_amount)} ·{' '}
                <strong className="text-[#F5C400]">UTR:</strong>{' '}
                <span className="font-mono font-bold text-white">{detailBooking.token_utr}</span>
              </div>
            )}

            {detailBooking.special_instructions && (
              <div className="rounded-xl border border-[#27272A] bg-[#16161A] px-4 py-3 text-xs text-neutral-300">
                <strong className="text-white">Notes:</strong> {detailBooking.special_instructions}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Dark Confirm Status Change Modal */}
      <Modal
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title="Confirm status change"
        theme="dark"
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="yellow-outline" onClick={() => setPendingAction(null)}>
              Keep As Is
            </Button>
            <Button type="button" variant="primary" loading={updating} onClick={confirmStatusUpdate}>
              Confirm Update
            </Button>
          </div>
        }
      >
        <p className="text-sm text-neutral-300">
          Update booking{' '}
          <strong className="font-mono text-[#F5C400]">
            {pendingAction ? shortBookingId(pendingAction.booking.id) : ''}
          </strong>{' '}
          to <strong className="uppercase text-white">{pendingAction?.status}</strong>?
        </p>
      </Modal>
    </div>
  );
}
