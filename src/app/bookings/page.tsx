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
      <div className="min-h-screen bg-[var(--g-bg)] px-4 py-14 text-[var(--g-text)]">
        <div className="g-card-lg mx-auto max-w-md rounded-3xl px-6 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)] shadow-[2.5px_2.5px_0px_var(--g-shadow)]">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-[var(--g-text)]">Sign in to view your bookings</h2>
          <p className="mt-1.5 text-sm text-[var(--g-text-muted)]">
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
    <div className="min-h-screen bg-[var(--g-bg)] text-[var(--g-text)]">
      <div className="mx-auto max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl">
        {/* Top Header Card with 3D border */}
        <div className="g-card-lg mb-5 rounded-3xl p-5 sm:p-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--g-border)] bg-[var(--g-badge-bg)] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--g-badge-text)]">
            <Sparkles className="h-3.5 w-3.5 text-[#FACC15]" />
            {viewMode === 'owner' ? 'Salon Owner View' : 'Customer View'}
          </span>

          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[var(--g-text)]">
            {viewMode === 'owner' ? 'Incoming Salon Bookings' : 'My Appointments'}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadBookings(true)}
              className="g-btn-surface inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-[var(--g-badge-text)] cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
              Refresh
            </button>

            {partner && (
              <div className="flex rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-alt)] p-1 shadow-[2px_2px_0px_var(--g-shadow)]">
                <button
                  type="button"
                  onClick={() => setViewMode('customer')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                    viewMode === 'customer'
                      ? 'border border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]'
                      : 'text-[var(--g-text-muted)] hover:text-[var(--g-text)]'
                  )}
                >
                  <User className="h-3.5 w-3.5" /> Customer
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('owner')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                    viewMode === 'owner'
                      ? 'border border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]'
                      : 'text-[var(--g-text-muted)] hover:text-[var(--g-text)]'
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
                  'rounded-full px-4 py-2 text-xs cursor-pointer',
                  active ? 'g-pill-active font-bold' : 'g-pill font-semibold'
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
            <div className="h-60 animate-pulse rounded-3xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-skeleton)]" />
            <div className="h-60 animate-pulse rounded-3xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-skeleton)]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="g-card-lg rounded-3xl px-6 py-12 text-center">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)] shadow-[2px_2px_0px_var(--g-shadow)]">
              <Scissors className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--g-text)]">
              No {tab === 'all' ? '' : tab} bookings
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--g-text-muted)]">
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
                    'rounded-3xl p-4 sm:p-5',
                    isUpcomingCard ? 'g-card-tint' : 'g-card-lg'
                  )}
                >
                  {/* Row 1: Status + OTP */}
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider',
                        booking.status === 'confirmed' && 'border-[#0A0A0A] bg-[#22C55E] text-[#0A0A0A]',
                        (booking.status === 'pending' || booking.status === 'pending_payment') &&
                          'border-[var(--g-warn-border)] bg-[var(--g-warn-bg)] text-[var(--g-warn-text)]',
                        booking.status === 'completed' &&
                          'border-[var(--g-border)] bg-[#0A0A0A] text-white',
                        booking.status === 'cancelled' &&
                          'border-[var(--g-danger-border)] bg-[var(--g-danger-bg)] text-[var(--g-danger-text)]'
                      )}
                    >
                      {booking.status === 'confirmed' && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      {booking.status.replace('_', ' ')}
                    </span>

                    <span className="rounded-lg border-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] px-3 py-1 font-mono text-xs font-bold text-[#FACC15]">
                      OTP: {bookingOtpCode(booking.id)}
                    </span>
                  </div>

                  {/* Row 2: Thumbnail + Appointment Details */}
                  <div className="flex gap-3.5">
                    <img
                      src={booking.salons?.image_url || DEFAULT_SALON_IMAGE}
                      alt={booking.salons?.name || 'Salon'}
                      className="h-24 w-24 shrink-0 rounded-2xl border-[1.5px] border-[var(--g-border)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-lg font-bold leading-snug text-[var(--g-text)]">
                        {booking.salons?.name || 'Salon'}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-[var(--g-text-secondary)] sm:text-sm">{subtitle}</p>
                      <div className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--g-badge-text)]">
                        <Clock className="h-4 w-4 shrink-0 text-[#FACC15]" />
                        <span>
                          {formatRelativeBookingDate(booking.booking_date)}, {formatTime(booking.booking_time)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--g-text-muted)]">
                        {booking.total_duration_minutes || 30} min Precision Slot · Zero Wait
                      </p>
                      <p className="mt-1 truncate text-xs text-[var(--g-text-muted)]">
                        {viewMode === 'owner'
                          ? `Client: ${booking.customer_name} (${booking.customer_phone})`
                          : [booking.salons?.address, booking.salons?.city].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>

                  {/* Row 3: UPI Token Summary Bar */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface)] px-3.5 py-2.5 text-xs">
                    <span className="rounded-md border border-[#0A0A0A] bg-[#FACC15] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
                      20%
                    </span>
                    <span className="text-[var(--g-text-secondary)]">
                      UPI Token Paid: <strong className="text-[var(--g-text)]">{formatINR(tokenPaid)}</strong> · Pay{' '}
                      <span className="text-[var(--g-text)]">{formatINR(remaining)} at Salon</span>
                    </span>
                  </div>

                  {/* Row 4: Navigate + View Details */}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <a
                      href={getMapsUrl(booking)}
                      target="_blank"
                      rel="noreferrer"
                      className="g-btn-surface flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold"
                    >
                      <MapPin className="h-4 w-4 text-[#FACC15]" />
                      Navigate
                    </a>
                    <button
                      type="button"
                      onClick={() => setDetailBooking(booking)}
                      className="g-btn-primary flex h-11 items-center justify-center rounded-xl text-sm font-bold cursor-pointer"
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
                          className="text-xs font-semibold text-[var(--g-text-muted)] underline underline-offset-4 transition hover:text-[#DC2626] cursor-pointer"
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
                        className="text-xs font-bold text-[var(--g-text)] underline decoration-[#FACC15] decoration-2 underline-offset-4 hover:opacity-80 cursor-pointer"
                      >
                        Book Again
                      </button>
                    </div>
                  )}

                  {viewMode === 'owner' && (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--g-divider)] pt-3">
                      {(['pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={booking.status === st}
                          onClick={() => setPendingAction({ booking, status: st })}
                          className={cn(
                            'rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer',
                            booking.status === st ? 'g-pill-active cursor-default' : 'g-pill'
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

        {/* Bottom Promo Ad Banner */}
        <PromoAdBanner className="mt-6" />
      </div>

      {/* Booking Details Modal (follows active theme) */}
      <Modal
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title={`Booking ${detailBooking ? shortBookingId(detailBooking.id) : ''}`}
        subtitle={detailBooking?.salons?.name}
      >
        {detailBooking && (
          <div className="space-y-4 text-sm text-[var(--g-text-secondary)]">
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider',
                  detailBooking.status === 'confirmed' && 'border-[#0A0A0A] bg-[#22C55E] text-[#0A0A0A]',
                  (detailBooking.status === 'pending' || detailBooking.status === 'pending_payment') &&
                    'border-[var(--g-warn-border)] bg-[var(--g-warn-bg)] text-[var(--g-warn-text)]',
                  detailBooking.status === 'completed' && 'border-[var(--g-border)] bg-[#0A0A0A] text-white',
                  detailBooking.status === 'cancelled' && 'border-[var(--g-danger-border)] bg-[var(--g-danger-bg)] text-[var(--g-danger-text)]'
                )}
              >
                {detailBooking.status.replace('_', ' ')}
              </span>
              <span className="rounded-lg border-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] px-3 py-1 font-mono text-xs font-bold text-[#FACC15]">
                OTP: {bookingOtpCode(detailBooking.id)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="g-card space-y-1 rounded-xl p-3.5 text-xs">
                <div className="font-bold uppercase tracking-wider text-[var(--g-badge-text)]">Appointment</div>
                <div className="text-[var(--g-text)]">
                  {formatBookingDate(detailBooking.booking_date, true)} at {formatTime(detailBooking.booking_time)}
                </div>
                <div>
                  Barber: <strong className="text-[var(--g-text)]">{detailBooking.barbers?.name || 'Any Available'}</strong>
                </div>
                <div className="text-[var(--g-text-muted)]">
                  {detailBooking.salons?.address}, {detailBooking.salons?.city}
                </div>
              </div>
              <div className="g-card space-y-1 rounded-xl p-3.5 text-xs">
                <div className="font-bold uppercase tracking-wider text-[var(--g-badge-text)]">Client</div>
                <div>
                  <strong className="text-[var(--g-text)]">{detailBooking.customer_name}</strong>
                </div>
                <div className="flex items-center gap-1 text-[var(--g-text-secondary)]">
                  <Phone className="h-3 w-3 text-[#FACC15]" /> {detailBooking.customer_phone}
                </div>
                {detailBooking.customer_email && (
                  <div className="break-all text-[var(--g-text-muted)]">{detailBooking.customer_email}</div>
                )}
              </div>
            </div>

            <div className="g-card overflow-hidden rounded-xl">
              {(detailBooking.booking_services ?? []).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between border-b border-[var(--g-divider)] bg-[var(--g-surface)] px-4 py-2.5 text-xs last:border-b-0"
                >
                  <span className="font-semibold text-[var(--g-text)]">
                    {item.salon_services?.service_name || item.service_name_snapshot || 'Service'}
                  </span>
                  <span className="font-mono font-bold text-[var(--g-text)]">{formatINR(item.price)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t-[1.5px] border-[#0A0A0A] bg-[#FACC15] px-4 py-3 text-sm font-bold text-[#0A0A0A]">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(detailBooking.total_amount)}</span>
              </div>
            </div>

            {detailBooking.token_utr && (
              <div className="g-card-tint rounded-xl px-4 py-2.5 text-xs text-[var(--g-text)]">
                <strong className="text-[var(--g-badge-text)]">Token Paid:</strong> {formatINR(detailBooking.token_amount)} ·{' '}
                <strong className="text-[var(--g-badge-text)]">UTR:</strong>{' '}
                <span className="font-mono font-bold">{detailBooking.token_utr}</span>
              </div>
            )}

            {detailBooking.special_instructions && (
              <div className="g-card rounded-xl px-4 py-3 text-xs text-[var(--g-text-secondary)]">
                <strong className="text-[var(--g-text)]">Notes:</strong> {detailBooking.special_instructions}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Confirm Status Change Modal */}
      <Modal
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title="Confirm status change"
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPendingAction(null)}>
              Keep As Is
            </Button>
            <Button type="button" variant="primary" loading={updating} onClick={confirmStatusUpdate}>
              Confirm Update
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--g-text-secondary)]">
          Update booking{' '}
          <strong className="font-mono text-[var(--g-badge-text)]">
            {pendingAction ? shortBookingId(pendingAction.booking.id) : ''}
          </strong>{' '}
          to <strong className="uppercase text-[var(--g-text)]">{pendingAction?.status}</strong>?
        </p>
      </Modal>
    </div>
  );
}
