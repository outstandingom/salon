'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  MapPin,
  QrCode,
  Star,
  UserCheck,
} from 'lucide-react';
import type { Barber, BookedSlot, Salon, SalonService } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { PromoAdBanner } from '@/components/PromoAdBanner';
import { useToast } from '@/components/ui/Toast';
import {
  cn,
  DEFAULT_BARBER_IMAGE,
  formatINR,
  formatTime,
  MAX_SERVICES_PER_BOOKING,
  timeToMinutes,
  TOKEN_PERCENTAGE,
  validateUTR,
} from '@/lib/utils';

const STEPS = [
  { id: 1, num: '01', label: 'Barber' },
  { id: 2, num: '02', label: 'Services' },
  { id: 3, num: '03', label: 'Slot' },
  { id: 4, num: '04', label: 'Pay & Confirm' },
];

function DarkSectionHeading({ label }: { label: string }) {
  return (
    <div className="mb-3.5 flex items-center gap-2.5">
      <span className="shrink-0 text-xs font-bold uppercase tracking-[0.12em] text-neutral-200">
        {label}
      </span>
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full bg-[#F5C400] shadow-[0_0_8px_rgba(245,196,0,0.85)]"
      />
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-gradient-to-r from-[#F5C400]/50 to-transparent"
      />
    </div>
  );
}

export function BookingDrawer({
  salon,
  open,
  onClose,
}: {
  salon: Salon | null;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { appUser, authUser, session } = useAuth();
  const { toast } = useToast();

  const [step, setStep] = React.useState(1);
  const [barbers, setBarbers] = React.useState<Barber[]>([]);
  const [services, setServices] = React.useState<SalonService[]>([]);
  const [loadingData, setLoadingData] = React.useState(false);

  const [selectedBarber, setSelectedBarber] = React.useState<Barber | null>(null);
  const [selectedServices, setSelectedServices] = React.useState<SalonService[]>([]);
  const [selectedDate, setSelectedDate] = React.useState(() => new Date().toISOString().split('T')[0]);
  const [selectedTime, setSelectedTime] = React.useState<string | null>(null);
  const [bookedSlots, setBookedSlots] = React.useState<BookedSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = React.useState(false);

  const [utr, setUtr] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [copiedUpi, setCopiedUpi] = React.useState(false);
  const [confirmedSuccess, setConfirmedSuccess] = React.useState(false);

  const totalAmount = React.useMemo(
    () => selectedServices.reduce((sum, s) => sum + Number(s.price), 0),
    [selectedServices]
  );
  const totalDuration = React.useMemo(
    () => selectedServices.reduce((sum, s) => sum + Number(s.estimated_time_minutes), 0) || 30,
    [selectedServices]
  );
  const tokenAmount = Math.round(totalAmount * TOKEN_PERCENTAGE * 100) / 100;
  const remainingAmount = Math.max(0, Math.round((totalAmount - tokenAmount) * 100) / 100);

  const quickDates = React.useMemo(() => {
    const out: { value: string; label: string; sub: string }[] = [];
    const base = new Date();
    for (let i = 0; i < 4; i += 1) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label =
        i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' });
      const sub = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      out.push({ value, label, sub });
    }
    return out;
  }, [open]);

  React.useEffect(() => {
    if (!open || !salon) return;
    setStep(1);
    setSelectedBarber(null);
    setSelectedServices([]);
    setSelectedTime(null);
    setUtr('');
    setInstructions('');
    setSelectedDate(new Date().toISOString().split('T')[0]);

    let active = true;
    setLoadingData(true);
    Promise.all([
      supabase.from('barbers').select('*').eq('salon_id', salon.id).eq('is_active', true).order('name'),
      supabase.from('salon_services').select('*').eq('salon_id', salon.id).order('service_name'),
    ]).then(([bRes, sRes]) => {
      if (!active) return;
      setBarbers((bRes.data as Barber[]) ?? []);
      setServices((sRes.data as SalonService[]) ?? []);
      setLoadingData(false);
    });
    return () => {
      active = false;
    };
  }, [open, salon]);

  React.useEffect(() => {
    if (!open || !salon || !selectedBarber || !selectedDate || step !== 3) return;
    let active = true;
    setLoadingSlots(true);
    supabase
      .rpc('get_booked_slots', {
        p_salon_id: salon.id,
        p_barber_id: selectedBarber.id,
        p_booking_date: selectedDate,
      })
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          const fallback = await supabase
            .from('bookings')
            .select('booking_time, total_duration_minutes')
            .eq('salon_id', salon.id)
            .eq('barber_id', selectedBarber.id)
            .eq('booking_date', selectedDate)
            .in('status', ['pending', 'pending_payment', 'confirmed']);
          setBookedSlots((fallback.data as BookedSlot[]) ?? []);
        } else {
          setBookedSlots((data as BookedSlot[]) ?? []);
        }
        setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [open, salon, selectedBarber, selectedDate, step]);

  const timeSlots = React.useMemo(() => {
    if (!salon) return [];
    const openMin = timeToMinutes(salon.opening_time || '10:00');
    const closeMin = timeToMinutes(salon.closing_time || '20:00');
    const duration = totalDuration;
    const isSunday = new Date(`${selectedDate}T00:00:00`).getDay() === 0;
    if (salon.closed_on_sunday && isSunday) return [];

    const out: { value: string; booked: boolean }[] = [];
    for (let t = openMin; t <= closeMin - duration; t += 30) {
      const h = Math.floor(t / 60);
      const m = t % 60;
      const val = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const start = t;
      const end = t + duration;
      const conflict = bookedSlots.some((b) => {
        const bStart = timeToMinutes(b.booking_time);
        const bEnd = bStart + (Number(b.total_duration_minutes) || 30);
        return start < bEnd && end > bStart;
      });
      out.push({ value: val, booked: conflict });
    }
    return out;
  }, [salon, selectedDate, totalDuration, bookedSlots]);

  if (!salon) return null;

  const toggleService = (service: SalonService) => {
    setSelectedServices((prev) => {
      const exists = prev.some((s) => s.id === service.id);
      if (exists) return prev.filter((s) => s.id !== service.id);
      if (prev.length >= MAX_SERVICES_PER_BOOKING) {
        toast(`Maximum ${MAX_SERVICES_PER_BOOKING} services allowed per booking`, 'error');
        return prev;
      }
      return [...prev, service];
    });
  };

  const handleNext = () => {
    if (!authUser) {
      toast('Please login to book an appointment', 'info');
      router.push('/login');
      return;
    }
    if (step === 1 && !selectedBarber && barbers.length > 0) {
      toast('Please select a barber to continue', 'error');
      return;
    }
    if (step === 2 && selectedServices.length === 0) {
      toast('Select at least one service', 'error');
      return;
    }
    if (step === 3 && (!selectedDate || !selectedTime)) {
      toast('Pick a date and available time slot', 'error');
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleConfirm = async () => {
    if (!authUser || !appUser) {
      toast('Please sign in first', 'error');
      router.push('/login');
      return;
    }
    if (!selectedTime) {
      toast('Please pick a time slot', 'error');
      return;
    }
    if (!validateUTR(utr)) {
      toast('Enter a valid UTR / transaction reference (8–22 characters)', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          salon_id: salon.id,
          barber_id: selectedBarber?.id ?? null,
          service_ids: selectedServices.map((s) => s.id),
          booking_date: selectedDate,
          booking_time: selectedTime,
          token_utr: utr.trim(),
          special_instructions: instructions.trim() || null,
        }),
      });

      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Could not create booking');

      setConfirmedSuccess(true);
      toast('Booking submitted! Redirecting to My Bookings...', 'success');
      window.setTimeout(() => {
        setConfirmedSuccess(false);
        onClose();
        router.push('/bookings');
      }, 600);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const copyUpi = () => {
    if (!salon.upi_id) return;
    navigator.clipboard?.writeText(salon.upi_id);
    setCopiedUpi(true);
    toast('UPI ID copied!', 'info');
    window.setTimeout(() => setCopiedUpi(false), 1600);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="drawer"
      theme="dark"
      onBack={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
      title={`Book at ${salon.name}`}
      subtitleNode={
        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-neutral-400">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
          <span className="truncate">
            {salon.city} · {formatTime(salon.opening_time)} – {formatTime(salon.closing_time)}
          </span>
        </span>
      }
      footer={
        <div className="space-y-2.5">
          {step >= 2 && step < 4 && selectedServices.length > 0 && (
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="text-neutral-400">
                {selectedServices.length} service{selectedServices.length > 1 ? 's' : ''} · {totalDuration} mins
              </span>
              <span className="font-mono font-bold text-[#F5C400]">{formatINR(totalAmount)}</span>
            </div>
          )}

          {step < 4 ? (
            <button
              type="button"
              disabled={loadingData}
              onClick={handleNext}
              className="gloomi-interactive flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F5C400] text-[15px] font-bold text-[#0B0B0C] hover:bg-[#E0B200] hover:shadow-[0_0_24px_rgba(245,196,0,0.3)] disabled:opacity-55 cursor-pointer"
            >
              Continue
              <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
            </button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              success={confirmedSuccess}
              onClick={handleConfirm}
              className="h-12 rounded-2xl text-base font-extrabold"
            >
              {confirmedSuccess ? 'Booking Confirmed' : (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                  Confirm Booking
                </>
              )}
            </Button>
          )}
        </div>
      }
    >
      {/* 4-Step Dark Pill Stepper */}
      <div className="mb-6 flex items-center justify-between gap-1 rounded-2xl border border-[#27272A] bg-[#16161A] p-2">
        {STEPS.map((s, idx) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <React.Fragment key={s.id}>
              <div
                className={cn(
                  'flex flex-1 flex-col items-center justify-center rounded-xl py-2 px-1.5 text-center transition',
                  active && 'bg-[#F5C400] text-[#0B0B0C]',
                  done && 'bg-[#F5C400]/15 text-[#F5C400]',
                  !active && !done && 'text-[#9CA3AF]'
                )}
              >
                <span className="font-mono text-[10px] font-bold leading-none">
                  {done ? '✓' : s.num}
                </span>
                <span className="mt-1 text-[11px] font-bold leading-tight whitespace-nowrap">
                  {s.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <span aria-hidden="true" className="h-px w-2.5 shrink-0 bg-[#27272A]" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step 1: Barber */}
      {step === 1 && (
        <div>
          <DarkSectionHeading label="Choose your stylist / barber" />

          {loadingData ? (
            <div className="space-y-3">
              <div className="h-24 animate-pulse rounded-2xl border border-[#27272A] bg-[#16161A]" />
              <div className="h-24 animate-pulse rounded-2xl border border-[#27272A] bg-[#16161A]" />
            </div>
          ) : barbers.length === 0 ? (
            <div className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-[#F5C400] bg-gradient-to-br from-[#231E0E] via-[#17140B] to-[#12110C] p-4 shadow-[0_0_26px_rgba(245,196,0,0.18)]">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F5C400]/20 text-[#F5C400]">
                <UserCheck className="h-6 w-6" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#17140B] bg-[#F5C400] text-[#0B0B0C]">
                  <Check className="h-3 w-3" strokeWidth={3.5} />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-[15px] font-bold text-white">
                    Any available stylist
                  </span>
                  <span className="rounded-md bg-[#F5C400]/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F5C400]">
                    Recommended
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                  This salon hasn&apos;t added individual barbers yet. Click Continue to pick your services.
                </p>
              </div>

              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5C400] text-[#0B0B0C]">
                <Check className="h-4 w-4" strokeWidth={3} />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {barbers.map((barber) => {
                const selected = selectedBarber?.id === barber.id;
                return (
                  <button
                    key={barber.id}
                    type="button"
                    onClick={() => setSelectedBarber(barber)}
                    className={cn(
                      'gloomi-interactive flex w-full items-center gap-3.5 rounded-2xl border-[1.5px] p-4 text-left cursor-pointer',
                      selected
                        ? 'border-[#F5C400] bg-gradient-to-br from-[#231E0E] via-[#17140B] to-[#12110C] shadow-[0_0_24px_rgba(245,196,0,0.16)]'
                        : 'border-[#27272A] bg-[#16161A] hover:border-[#F5C400]/50'
                    )}
                  >
                    <img
                      src={barber.image_url || DEFAULT_BARBER_IMAGE}
                      alt={barber.name}
                      className="h-14 w-14 shrink-0 rounded-xl border border-[#27272A] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white truncate">
                          {barber.name}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#27272A] bg-[#1E1E24] px-2 py-0.5 text-[11px] font-bold text-[#F5C400]">
                          <Star className="h-3 w-3 fill-[#F5C400]" />
                          {Number(barber.rating ?? 4.5).toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-neutral-400">
                        {barber.specialization || 'General Stylist'} · {barber.experience_years} yrs exp
                      </p>
                    </div>
                    <div
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition',
                        selected
                          ? 'border-[#F5C400] bg-[#F5C400] text-[#0B0B0C]'
                          : 'border-[#27272A] bg-transparent'
                      )}
                    >
                      {selected && <Check className="h-4 w-4" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Promo banner matching mockup */}
          <PromoAdBanner className="mt-5" />
        </div>
      )}

      {/* Step 2: Services */}
      {step === 2 && (
        <div>
          <DarkSectionHeading
            label={`Select services (${selectedServices.length}/${MAX_SERVICES_PER_BOOKING})`}
          />

          {services.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#16161A] p-6 text-center text-xs text-neutral-400">
              No services available for this salon yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {services.map((svc) => {
                const checked = selectedServices.some((s) => s.id === svc.id);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => toggleService(svc)}
                    className={cn(
                      'gloomi-interactive flex w-full items-center justify-between gap-3 rounded-2xl border-[1.5px] px-4 py-4 text-left cursor-pointer',
                      checked
                        ? 'border-[#F5C400] bg-gradient-to-br from-[#231E0E] via-[#17140B] to-[#12110C] shadow-[0_0_22px_rgba(245,196,0,0.16)]'
                        : 'border-[#27272A] bg-[#16161A] hover:border-[#F5C400]/50'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition',
                          checked
                            ? 'border-[#F5C400] bg-[#F5C400] text-[#0B0B0C]'
                            : 'border-[#27272A] bg-transparent'
                        )}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">{svc.service_name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-neutral-400">
                          <Clock className="h-3 w-3" /> {svc.estimated_time_minutes} mins
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[#F5C400]/35 bg-[#1B1810] px-2.5 py-1 font-mono text-xs font-bold text-[#F5C400]">
                      {formatINR(svc.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <PromoAdBanner className="mt-5" />
        </div>
      )}

      {/* Step 3: Date & Slot */}
      {step === 3 && (
        <div className="space-y-5">
          <div>
            <DarkSectionHeading label="Preferred date" />

            <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1">
              {quickDates.map((d) => {
                const active = selectedDate === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.value);
                      setSelectedTime(null);
                    }}
                    className={cn(
                      'gloomi-interactive flex shrink-0 flex-col items-center rounded-xl border px-4 py-2 text-center cursor-pointer',
                      active
                        ? 'border-[#F5C400] bg-[#F5C400] font-bold text-[#0B0B0C] shadow-[0_0_16px_rgba(245,196,0,0.22)]'
                        : 'border-[#27272A] bg-[#16161A] font-semibold text-[#D1D5DB] hover:border-[#F5C400]/50'
                    )}
                  >
                    <span className="text-xs leading-tight">{d.label}</span>
                    <span
                      className={cn(
                        'mt-0.5 font-mono text-[10px] leading-none',
                        active ? 'text-[#0B0B0C]/80' : 'text-neutral-500'
                      )}
                    >
                      {d.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F5C400]" />
              <input
                id="booking-date"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedTime(null);
                }}
                className="h-12 w-full rounded-2xl border border-[#27272A] bg-[#16161A] pl-10 pr-4 text-sm font-semibold text-white [color-scheme:dark] focus:border-[#F5C400] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <DarkSectionHeading label={`Available slots (${totalDuration} min)`} />

            <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#27272A] bg-[#16161A]" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#F5C400]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#F5C400]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-500">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#27272A] bg-[#0B0B0C]" />
                Booked
              </span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-11 animate-pulse rounded-xl border border-[#27272A] bg-[#16161A]"
                  />
                ))}
              </div>
            ) : timeSlots.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#16161A] p-5 text-center text-xs font-semibold text-neutral-400">
                No slots available on this date (salon may be closed on Sundays).
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {timeSlots.map((slot) => {
                  const selected = selectedTime === slot.value;
                  return (
                    <button
                      key={slot.value}
                      type="button"
                      disabled={slot.booked}
                      onClick={() => setSelectedTime(slot.value)}
                      className={cn(
                        'gloomi-interactive h-11 rounded-xl border font-mono text-xs font-bold cursor-pointer',
                        slot.booked &&
                          'cursor-not-allowed border-[#27272A] bg-[#0B0B0C] text-neutral-600 line-through',
                        !slot.booked &&
                          !selected &&
                          'border-[#27272A] bg-[#16161A] text-neutral-200 hover:border-[#F5C400]/60 hover:text-white',
                        selected &&
                          'border-[#F5C400] bg-[#F5C400] font-extrabold text-[#0B0B0C] shadow-[0_0_16px_rgba(245,196,0,0.28)]'
                      )}
                    >
                      {formatTime(slot.value)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <PromoAdBanner className="mt-5" />
        </div>
      )}

      {/* Step 4: Pay & Confirm */}
      {step === 4 && (
        <div className="space-y-4">
          <DarkSectionHeading label="Booking summary" />

          <div className="rounded-2xl border border-[#27272A] bg-[#16161A] p-4 text-white">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Stylist</span>
                <span className="font-semibold text-white">{selectedBarber?.name || 'Any Available'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Date &amp; Time</span>
                <span className="font-mono font-semibold text-[#F5C400]">
                  {selectedDate} · {formatTime(selectedTime)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Duration</span>
                <span className="font-semibold text-white">{totalDuration} mins</span>
              </div>
              <div className="mt-2 space-y-1.5 border-t border-[#27272A] pt-2.5">
                {selectedServices.map((s) => (
                  <div key={s.id} className="flex justify-between gap-2">
                    <span className="truncate text-neutral-300">{s.service_name}</span>
                    <span className="font-mono text-white">{formatINR(s.price)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between border-t border-[#27272A] pt-2.5 text-sm font-bold">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(totalAmount)}</span>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-xl border border-[#F5C400]/35 bg-[#1D190F] px-3 py-2.5 text-xs">
              <span className="rounded-md bg-[#F5C400]/20 px-2 py-0.5 font-mono text-[11px] font-bold text-[#F5C400]">
                20%
              </span>
              <span className="text-neutral-200">
                UPI Token Now: <strong className="text-[#F5C400]">{formatINR(tokenAmount)}</strong> · Pay{' '}
                <span className="text-neutral-300">{formatINR(remainingAmount)} at Salon</span>
              </span>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-[#F5C400]/45 bg-[#1B170C] p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5C400]">
              <QrCode className="h-4 w-4" /> Pay Token via UPI
            </div>
            <p className="text-xs leading-relaxed text-neutral-300">
              Transfer <strong className="text-white">{formatINR(tokenAmount)}</strong> to the salon&apos;s UPI ID below, then enter your UTR / Transaction Reference ID.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#27272A] bg-[#0B0B0C] px-3.5 py-2.5">
              <span className="break-all font-mono text-xs font-bold text-[#F5C400]">
                {salon.upi_id || 'Pay at salon / ask merchant'}
              </span>
              {salon.upi_id && (
                <button
                  type="button"
                  onClick={copyUpi}
                  className={cn(
                    'gloomi-interactive inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer',
                    copiedUpi
                      ? 'bg-[#22C55E] text-[#0B0B0C]'
                      : 'bg-[#F5C400] text-[#0B0B0C] hover:bg-[#E0B200]'
                  )}
                >
                  {copiedUpi ? (
                    <>
                      <Check className="h-3 w-3" strokeWidth={3} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="booking-utr"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300"
            >
              UPI UTR / Reference Number <span className="text-[#F5C400]">*</span>
            </label>
            <input
              id="booking-utr"
              placeholder="e.g. 412345678901"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              className="h-12 w-full rounded-xl border border-[#27272A] bg-[#16161A] px-3.5 font-mono text-sm font-semibold text-white placeholder:text-neutral-500 focus:border-[#F5C400] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="booking-notes"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300"
            >
              Special Instructions (Optional)
            </label>
            <textarea
              id="booking-notes"
              placeholder="Any style preference, beard trim note, etc."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="min-h-[88px] w-full rounded-xl border border-[#27272A] bg-[#16161A] px-3.5 py-2.5 text-sm font-medium text-white placeholder:text-neutral-500 focus:border-[#F5C400] focus:outline-none"
            />
          </div>

          <PromoAdBanner className="mt-5" />
        </div>
      )}
    </Modal>
  );
}
