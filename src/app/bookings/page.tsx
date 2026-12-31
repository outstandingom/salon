'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarCheck, Clock, MapPin, Scissors, Store, User, Phone, RefreshCw } from 'lucide-react';
import type { Booking, BookingStatus } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { Card, Badge, EmptyState, Skeleton, type BadgeVariant } from '@/components/ui/Card';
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

function statusBadgeVariant(status: BookingStatus): BadgeVariant {
  if (status === 'confirmed') return 'confirmed';
  if (status === 'completed') return 'completed';
  if (status === 'cancelled') return 'cancelled';
  return 'pending';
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

  const loadBookings = React.useCallback(async (silent = false) => {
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

      const { data, error } = await query.order('booking_date', { ascending: false }).order('booking_time', { ascending: false });
      if (error) throw error;
      setBookings((data as Booking[]) ?? []);
      hasLoadedRef.current = true;
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load bookings', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [appUser, viewMode, toast]);

  React.useEffect(() => {
    if (!authLoading) void loadBookings(hasLoadedRef.current);
  }, [authLoading, loadBookings]);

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
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<CalendarCheck className="h-6 w-6" />}
          title="Sign in to view your bookings"
          description="Track upcoming salon appointments, token payments, or manage incoming bookings for your salon."
          action={
            <Link href="/login">
              <Button variant="primary">Login to Continue</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border-2 border-[#0A0A0A] bg-[#0A0A0A] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#0A0A0A]">
            {viewMode === 'owner' ? 'Salon Owner View' : 'Customer View'}
          </span>
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
            {viewMode === 'owner' ? 'Incoming Salon Bookings' : 'My Appointments'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {partner && (
            <div className="flex rounded-xl border border-[#FACC15]/50 bg-[#1A1A1A] p-1">
              <button
                type="button"
                onClick={() => setViewMode('customer')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                  viewMode === 'customer' ? 'bg-[#FACC15] text-[#0A0A0A]' : 'text-neutral-300'
                )}
              >
                <User className="h-3.5 w-3.5" /> Customer
              </button>
              <button
                type="button"
                onClick={() => setViewMode('owner')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                  viewMode === 'owner' ? 'bg-[#FACC15] text-[#0A0A0A]' : 'text-neutral-300'
                )}
              >
                <Store className="h-3.5 w-3.5" /> Salon
              </button>
            </div>
          )}
          <Button type="button" variant="yellow-outline" size="sm" onClick={() => void loadBookings(true)}>
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Completed' },
            { id: 'cancelled', label: 'Cancelled' },
            { id: 'all', label: 'All Bookings' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'rounded-full border-[1.5px] px-4 py-1.5 text-xs font-bold transition cursor-pointer',
              tab === t.id
                ? 'border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A]'
                : 'border-[#0A0A0A]/25 bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Scissors className="h-6 w-6" />}
          title={`No ${tab === 'all' ? '' : tab} bookings`}
          description={
            viewMode === 'customer'
              ? 'Book your next haircut or grooming session in seconds.'
              : 'When customers book your salon services, they will appear right here.'
          }
          action={
            viewMode === 'customer' ? (
              <Link href="/">
                <Button variant="primary">Browse Salons</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((booking) => {
            const firstSvc =
              booking.booking_services?.[0]?.salon_services?.service_name ||
              booking.booking_services?.[0]?.service_name_snapshot ||
              'Salon Appointment';
            return (
              <Card key={booking.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#0A0A0A]/10 bg-[#F7F7F5] px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Badge variant={statusBadgeVariant(booking.status)}>
                      {booking.status.replace('_', ' ')}
                    </Badge>
                    <span className="font-mono text-xs font-bold text-[#0A0A0A]">
                      {shortBookingId(booking.id)}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#737373]">
                    Booked {formatBookingDate(booking.created_at)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-3">
                    <img
                      src={booking.salons?.image_url || DEFAULT_SALON_IMAGE}
                      alt={booking.salons?.name || 'Salon'}
                      className="h-36 w-full rounded-xl border-[1.5px] border-[#0A0A0A] object-cover md:h-28"
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-5">
                    <h3 className="font-display text-lg font-bold text-[#0A0A0A]">{firstSvc}</h3>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#404040]">
                      <MapPin className="h-3.5 w-3.5 text-[#CA8A04]" />
                      {booking.salons?.name || 'Salon'} · {booking.salons?.city || ''}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0A]">
                      <Clock className="h-3.5 w-3.5 text-[#CA8A04]" />
                      {formatBookingDate(booking.booking_date, true)} at {formatTime(booking.booking_time)}
                    </div>
                    <div className="text-xs text-[#525252]">
                      Stylist: <strong className="text-[#0A0A0A]">{booking.barbers?.name || 'Any Available'}</strong>
                      {viewMode === 'owner' && (
                        <>
                          {' '}· Client: <strong className="text-[#0A0A0A]">{booking.customer_name}</strong> ({booking.customer_phone})
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 md:col-span-4 md:items-end">
                    <div className="md:text-right">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">Total</div>
                      <div className="font-mono text-xl font-bold text-[#0A0A0A]">{formatINR(booking.total_amount)}</div>
                      {Number(booking.token_amount) > 0 && (
                        <div className="text-[11px] font-semibold text-[#CA8A04]">
                          Token: {formatINR(booking.token_amount)}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 md:justify-end">
                      <Button variant="dark" size="sm" onClick={() => setDetailBooking(booking)}>
                        Details
                      </Button>
                      {viewMode === 'customer' && ['pending', 'pending_payment', 'confirmed'].includes(booking.status) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPendingAction({ booking, status: 'cancelled' })}
                        >
                          Cancel
                        </Button>
                      )}
                      {viewMode === 'customer' && booking.status === 'completed' && (
                        <Button variant="primary" size="sm" onClick={() => router.push('/')}>
                          Book Again
                        </Button>
                      )}
                    </div>

                    {viewMode === 'owner' && (
                      <div className="flex flex-wrap gap-1.5 md:justify-end">
                        {(['pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={booking.status === st}
                            onClick={() => setPendingAction({ booking, status: st })}
                            className={cn(
                              'rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer',
                              booking.status === st
                                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FACC15] cursor-default'
                                : 'border-[#0A0A0A]/30 bg-white text-[#0A0A0A] hover:bg-[#FEF9C3]'
                            )}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Booking Details Modal */}
      <Modal
        open={Boolean(detailBooking)}
        onClose={() => setDetailBooking(null)}
        title={`Booking ${detailBooking ? shortBookingId(detailBooking.id) : ''}`}
        subtitle={detailBooking?.salons?.name}
      >
        {detailBooking && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <Badge variant={statusBadgeVariant(detailBooking.status)}>
                {detailBooking.status.replace('_', ' ')}
              </Badge>
              <span className="font-mono text-xs text-[#525252]">
                {detailBooking.total_duration_minutes} mins session
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#0A0A0A]/15 bg-[#F7F7F5] p-3.5 text-xs space-y-1">
                <div className="font-bold uppercase tracking-wider text-[#0A0A0A]">Appointment</div>
                <div>{formatBookingDate(detailBooking.booking_date, true)} at {formatTime(detailBooking.booking_time)}</div>
                <div>Barber: <strong>{detailBooking.barbers?.name || 'Any Available'}</strong></div>
                <div>Address: {detailBooking.salons?.address}, {detailBooking.salons?.city}</div>
              </div>
              <div className="rounded-xl border border-[#0A0A0A]/15 bg-[#F7F7F5] p-3.5 text-xs space-y-1">
                <div className="font-bold uppercase tracking-wider text-[#0A0A0A]">Client</div>
                <div><strong>{detailBooking.customer_name}</strong></div>
                <div className="flex items-center gap-1"><Phone className="h-3 w-3" /> {detailBooking.customer_phone}</div>
                {detailBooking.customer_email && <div>{detailBooking.customer_email}</div>}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border-[1.5px] border-[#0A0A0A]">
              {(detailBooking.booking_services ?? []).map((item, idx) => (
                <div key={idx} className="flex items-center justify-between border-b border-[#0A0A0A]/10 bg-white px-4 py-2.5 text-xs last:border-b-0">
                  <span className="font-semibold text-[#0A0A0A]">
                    {item.salon_services?.service_name || item.service_name_snapshot || 'Service'}
                  </span>
                  <span className="font-mono font-bold">{formatINR(item.price)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-3 text-sm font-bold text-white">
                <span>Total Amount</span>
                <span className="font-mono text-[#FACC15]">{formatINR(detailBooking.total_amount)}</span>
              </div>
            </div>

            {detailBooking.token_utr && (
              <div className="rounded-xl border border-[#0A0A0A] bg-[#FEF9C3] px-4 py-2.5 text-xs">
                <strong>Token Paid:</strong> {formatINR(detailBooking.token_amount)} · <strong>UTR:</strong>{' '}
                <span className="font-mono font-bold">{detailBooking.token_utr}</span>
              </div>
            )}

            {detailBooking.special_instructions && (
              <div className="rounded-xl border border-[#0A0A0A]/15 bg-[#F7F7F5] px-4 py-3 text-xs text-[#404040]">
                <strong className="text-[#0A0A0A]">Notes:</strong> {detailBooking.special_instructions}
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
            <Button variant="outline" onClick={() => setPendingAction(null)}>
              Keep As Is
            </Button>
            <Button variant="primary" loading={updating} onClick={confirmStatusUpdate}>
              Confirm Update
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#404040]">
          Update booking{' '}
          <strong className="font-mono text-[#0A0A0A]">
            {pendingAction ? shortBookingId(pendingAction.booking.id) : ''}
          </strong>{' '}
          to <strong className="uppercase text-[#0A0A0A]">{pendingAction?.status}</strong>?
        </p>
      </Modal>
    </div>
  );
}
