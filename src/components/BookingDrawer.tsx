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

function SectionHeading({ label }: { label: string }) {
  return (
    <div className="mb-3.5 flex items-center gap-2.5">
      <span className="shrink-0 text-xs font-bold uppercase tracking-[0.12em] text-[var(--g-text)]">
        {label}
      </span>
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#0A0A0A] bg-[#FACC15]"
      />
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-gradient-to-r from-[#FACC15] to-transparent"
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

      toast('Booking submitted! Redirecting to My Bookings...', 'success');
      onClose();
      router.push('/bookings');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const copyUpi = () => {
    if (!salon.upi_id) return;
    navigator.clipboard?.writeText(salon.upi_id);
    toast('UPI ID copied!', 'info');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="drawer"
      onBack={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
      title={`Book at ${salon.name}`}
      subtitleNode={
        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-neutral-300">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
          <span className="truncate">
            {salon.city} · {formatTime(salon.opening_time)} – {formatTime(salon.closing_time)}
          </span>
        </span>
      }
      footer={
        <div className="space-y-2.5">
          {step >= 2 && step < 4 && selectedServices.length > 0 && (
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="text-[var(--g-text-muted)]">
                {selectedServices.length} service{selectedServices.length > 1 ? 's' : ''} · {totalDuration} mins
              </span>
              <span className="font-mono font-bold text-[var(--g-badge-text)]">{formatINR(totalAmount)}</span>
            </div>
          )}

          {step < 4 ? (
            <button
              type="button"
              disabled={loadingData}
              onClick={handleNext}
              className="g-btn-primary flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold disabled:opacity-55 cursor-pointer"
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
              onClick={handleConfirm}
              className="h-[52px] rounded-2xl text-[15px] font-bold"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              Confirm Booking
            </Button>
          )}
        </div>
      }
    >
      {/* 4-Step Pill Stepper with 3D Card Border */}
      <div className="g-card mb-6 flex items-center justify-between gap-1 rounded-2xl p-1.5">
        {STEPS.map((s, idx) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <React.Fragment key={s.id}>
              <div
                className={cn(
                  'flex flex-1 flex-col items-center justify-center rounded-xl py-2 px-1.5 text-center transition',
                  active && 'border-[1.5px] border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_var(--g-shadow-primary-btn)]',
                  done && 'border border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)]',
                  !active && !done && 'text-[var(--g-text-muted)]'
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
                <span aria-hidden="true" className="h-px w-2.5 shrink-0 bg-[var(--g-divider)]" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step 1: Barber */}
      {step === 1 && (
        <div>
          <SectionHeading label="Choose your stylist / barber" />

          {loadingData ? (
            <div className="space-y-3">
              <div className="h-24 animate-pulse rounded-2xl border border-[var(--g-border)] bg-[var(--g-skeleton)]" />
              <div className="h-24 animate-pulse rounded-2xl border border-[var(--g-border)] bg-[var(--g-skeleton)]" />
            </div>
          ) : barbers.length === 0 ? (
            <div className="g-card-tint flex items-center gap-3.5 rounded-2xl p-4">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] text-[#FACC15]">
                <UserCheck className="h-6 w-6" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]">
                  <Check className="h-3 w-3" strokeWidth={3.5} />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-[15px] font-bold text-[var(--g-text)]">
                    Any available stylist
                  </span>
                  <span className="rounded-md border border-[#0A0A0A] bg-[#FACC15] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0A0A0A]">
                    Recommended
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--g-text-muted)]">
                  This salon hasn&apos;t added individual barbers yet. Click Continue to pick your services.
                </p>
              </div>

              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]">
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
                      'flex w-full items-center gap-3.5 rounded-2xl p-3.5 text-left cursor-pointer',
                      selected ? 'g-card-tint' : 'g-card g-card-interactive'
                    )}
                  >
                    <img
                      src={barber.image_url || DEFAULT_BARBER_IMAGE}
                      alt={barber.name}
                      className="h-14 w-14 shrink-0 rounded-xl border-[1.5px] border-[var(--g-border)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[var(--g-text)] truncate">
                          {barber.name}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--g-border)] bg-[#0A0A0A] px-2 py-0.5 text-[11px] font-bold text-[#FACC15]">
                          <Star className="h-3 w-3 fill-[#FACC15]" />
                          {Number(barber.rating ?? 4.5).toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--g-text-muted)]">
                        {barber.specialization || 'General Stylist'} · {barber.experience_years} yrs exp
                      </p>
                    </div>
                    <div
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] transition',
                        selected
                          ? 'border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]'
                          : 'border-[var(--g-border)] bg-transparent'
                      )}
                    >
                      {selected && <Check className="h-4 w-4" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <PromoAdBanner className="mt-5" />
        </div>
      )}

      {/* Step 2: Services */}
      {step === 2 && (
        <div>
          <SectionHeading
            label={`Select services (${selectedServices.length}/${MAX_SERVICES_PER_BOOKING})`}
          />

          {services.length === 0 ? (
            <div className="g-card rounded-2xl p-6 text-center text-xs text-[var(--g-text-muted)]">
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
                      'flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left cursor-pointer',
                      checked ? 'g-card-tint' : 'g-card g-card-interactive'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] transition',
                          checked
                            ? 'border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]'
                            : 'border-[var(--g-border)] bg-transparent'
                        )}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[var(--g-text)]">{svc.service_name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-[var(--g-text-muted)]">
                          <Clock className="h-3 w-3" /> {svc.estimated_time_minutes} mins
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border-[1.5px] border-[var(--g-border)] bg-[#0A0A0A] px-2.5 py-1 font-mono text-xs font-bold text-[#FACC15]">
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
            <SectionHeading label="Preferred date" />

            <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5">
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
                      'flex shrink-0 flex-col items-center rounded-xl px-3.5 py-2 text-center cursor-pointer',
                      active ? 'g-pill-active font-bold' : 'g-pill font-semibold'
                    )}
                  >
                    <span className="text-xs leading-tight">{d.label}</span>
                    <span
                      className={cn(
                        'mt-0.5 font-mono text-[10px] leading-none',
                        active ? 'text-[#0A0A0A]/80' : 'text-[var(--g-text-muted)]'
                      )}
                    >
                      {d.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FACC15]" />
              <input
                id="booking-date"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedTime(null);
                }}
                className="h-12 w-full rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-input-bg)] pl-10 pr-4 text-sm font-semibold text-[var(--g-text)] shadow-[2px_2px_0px_var(--g-shadow)] focus:bg-[var(--g-input-focus-bg)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <SectionHeading label={`Available slots (${totalDuration} min)`} />

            <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-[var(--g-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-[var(--g-border)] bg-[var(--g-surface)]" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--g-badge-text)]">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#0A0A0A] bg-[#FACC15]" />
                Selected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-[var(--g-divider)] bg-[var(--g-surface-alt)]" />
                Booked
              </span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-11 animate-pulse rounded-xl border border-[var(--g-border)] bg-[var(--g-skeleton)]"
                  />
                ))}
              </div>
            ) : timeSlots.length === 0 ? (
              <div className="g-card rounded-2xl p-5 text-center text-xs font-semibold text-[var(--g-text-muted)]">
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
                        'h-11 rounded-xl font-mono text-xs font-bold cursor-pointer',
                        slot.booked &&
                          'cursor-not-allowed border border-[var(--g-divider)] bg-[var(--g-surface-alt)] text-[var(--g-text-muted)] opacity-55 line-through',
                        !slot.booked && !selected && 'g-pill',
                        selected && 'g-pill-active font-extrabold'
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
          <SectionHeading label="Booking summary" />

          <div className="g-card rounded-2xl p-4">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--g-text-muted)]">Stylist</span>
                <span className="font-semibold text-[var(--g-text)]">{selectedBarber?.name || 'Any Available'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--g-text-muted)]">Date &amp; Time</span>
                <span className="font-mono font-bold text-[var(--g-badge-text)]">
                  {selectedDate} · {formatTime(selectedTime)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--g-text-muted)]">Duration</span>
                <span className="font-semibold text-[var(--g-text)]">{totalDuration} mins</span>
              </div>
              <div className="mt-2 space-y-1.5 border-t border-[var(--g-divider)] pt-2.5">
                {selectedServices.map((s) => (
                  <div key={s.id} className="flex justify-between gap-2">
                    <span className="truncate text-[var(--g-text-secondary)]">{s.service_name}</span>
                    <span className="font-mono font-bold text-[var(--g-text)]">{formatINR(s.price)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between border-t border-[var(--g-divider)] pt-2.5 text-sm font-bold text-[var(--g-text)]">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(totalAmount)}</span>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] px-3 py-2.5 text-xs">
              <span className="rounded-md border border-[#0A0A0A] bg-[#FACC15] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
                20%
              </span>
              <span className="text-[var(--g-text)]">
                UPI Token Now: <strong className="text-[var(--g-badge-text)]">{formatINR(tokenAmount)}</strong> · Pay{' '}
                <span className="text-[var(--g-text-secondary)]">{formatINR(remainingAmount)} at Salon</span>
              </span>
            </div>
          </div>

          <div className="g-card-tint space-y-2.5 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--g-badge-text)]">
              <QrCode className="h-4 w-4 text-[#FACC15]" /> Pay Token via UPI
            </div>
            <p className="text-xs leading-relaxed text-[var(--g-text-secondary)]">
              Transfer <strong className="text-[var(--g-text)]">{formatINR(tokenAmount)}</strong> to the salon&apos;s UPI ID below, then enter your UTR / Transaction Reference ID.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-input-bg)] px-3.5 py-2.5">
              <span className="break-all font-mono text-xs font-bold text-[var(--g-badge-text)]">
                {salon.upi_id || 'Pay at salon / ask merchant'}
              </span>
              {salon.upi_id && (
                <button
                  type="button"
                  onClick={copyUpi}
                  className="g-btn-primary inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="booking-utr"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--g-text)]"
            >
              UPI UTR / Reference Number <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="booking-utr"
              placeholder="e.g. 412345678901"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              className="h-12 w-full rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-input-bg)] px-3.5 font-mono text-sm font-semibold text-[var(--g-text)] placeholder:text-[var(--g-text-muted)] shadow-[2px_2px_0px_var(--g-shadow)] focus:bg-[var(--g-input-focus-bg)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="booking-notes"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--g-text)]"
            >
              Special Instructions (Optional)
            </label>
            <textarea
              id="booking-notes"
              placeholder="Any style preference, beard trim note, etc."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="min-h-[88px] w-full rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-input-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--g-text)] placeholder:text-[var(--g-text-muted)] shadow-[2px_2px_0px_var(--g-shadow)] focus:bg-[var(--g-input-focus-bg)] focus:outline-none"
            />
          </div>

          <PromoAdBanner className="mt-5" />
        </div>
      )}
    </Modal>
  );
}
