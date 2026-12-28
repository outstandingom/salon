'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, Copy, Star, Clock, Calendar, QrCode } from 'lucide-react';
import type { Barber, BookedSlot, Salon, SalonService } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input, Label, Textarea } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Card';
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
  { id: 1, label: 'Barber' },
  { id: 2, label: 'Services' },
  { id: 3, label: 'Slot' },
  { id: 4, label: 'Pay & Confirm' },
];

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
          // Fallback if RPC isn't created yet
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
      title={`Book at ${salon.name}`}
      subtitle={`${salon.city} · ${formatTime(salon.opening_time)} – ${formatTime(salon.closing_time)}`}
      footer={
        <div className="flex items-center justify-between gap-3">
          {step > 1 ? (
            <Button variant="outline" size="md" onClick={() => setStep((s) => s - 1)}>
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
          ) : (
            <div className="text-xs font-semibold text-[#525252]">
              {selectedServices.length > 0 && (
                <span>
                  {selectedServices.length} svc · <strong className="text-[#0A0A0A]">{formatINR(totalAmount)}</strong>
                </span>
              )}
            </div>
          )}

          {step < 4 ? (
            <Button variant="primary" size="md" onClick={handleNext} disabled={loadingData}>
              Continue
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="dark" size="md" loading={submitting} onClick={handleConfirm}>
              <Check className="h-4 w-4" />
              Confirm Booking
            </Button>
          )}
        </div>
      }
    >
      {/* Stepper */}
      <div className="mb-5 grid grid-cols-4 gap-1.5 rounded-2xl border-[1.5px] border-[#0A0A0A] bg-white p-1.5">
        {STEPS.map((s) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <div
              key={s.id}
              className={cn(
                'flex flex-col items-center justify-center rounded-xl py-2 px-1 text-center transition',
                active && 'bg-[#FACC15] text-[#0A0A0A]',
                done && 'bg-[#0A0A0A] text-[#FACC15]',
                !active && !done && 'text-[#737373]'
              )}
            >
              <span className="font-mono text-[10px] font-bold">
                {done ? '✓' : `0${s.id}`}
              </span>
              <span className="text-[11px] font-bold leading-tight">{s.label}</span>
            </div>
          );
        })}
      </div>

      {/* Step 1: Barber */}
      {step === 1 && (
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
            Choose your stylist / barber
          </div>
          {loadingData ? (
            <div className="space-y-2.5">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : barbers.length === 0 ? (
            <div className="rounded-2xl border-[1.5px] border-dashed border-[#0A0A0A]/30 bg-white p-5 text-center">
              <p className="text-sm font-semibold text-[#0A0A0A]">Any available stylist</p>
              <p className="mt-1 text-xs text-[#737373]">
                This salon hasn&apos;t added individual barbers yet. Click Continue to pick your services.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {barbers.map((barber) => {
                const selected = selectedBarber?.id === barber.id;
                return (
                  <button
                    key={barber.id}
                    type="button"
                    onClick={() => setSelectedBarber(barber)}
                    className={cn(
                      'flex w-full items-center gap-3.5 rounded-2xl border-[1.5px] p-3 text-left transition cursor-pointer',
                      selected
                        ? 'border-[#0A0A0A] bg-[#FEF9C3] shadow-[3px_3px_0px_#0A0A0A]'
                        : 'border-[#0A0A0A]/20 bg-white hover:border-[#0A0A0A]'
                    )}
                  >
                    <img
                      src={barber.image_url || DEFAULT_BARBER_IMAGE}
                      alt={barber.name}
                      className="h-14 w-14 rounded-xl border border-[#0A0A0A] object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#0A0A0A] truncate">
                          {barber.name}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[11px] font-bold text-[#FACC15]">
                          <Star className="h-3 w-3 fill-[#FACC15]" />
                          {Number(barber.rating ?? 4.5).toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#525252]">
                        {barber.specialization || 'General Stylist'} · {barber.experience_years} yrs exp
                      </p>
                    </div>
                    <div
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px]',
                        selected ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FACC15]' : 'border-[#0A0A0A]/30'
                      )}
                    >
                      {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Services */}
      {step === 2 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
              Select services ({selectedServices.length}/{MAX_SERVICES_PER_BOOKING})
            </span>
            {selectedServices.length > 0 && (
              <span className="font-mono text-xs font-bold text-[#0A0A0A]">
                {totalDuration} min · {formatINR(totalAmount)}
              </span>
            )}
          </div>
          {services.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#0A0A0A]/30 bg-white p-5 text-center text-xs text-[#737373]">
              No services available for this salon yet.
            </div>
          ) : (
            <div className="space-y-2">
              {services.map((svc) => {
                const checked = selectedServices.some((s) => s.id === svc.id);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => toggleService(svc)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] px-4 py-3 text-left transition cursor-pointer',
                      checked
                        ? 'border-[#0A0A0A] bg-[#FEF9C3] shadow-[2.5px_2.5px_0px_#0A0A0A]'
                        : 'border-[#0A0A0A]/20 bg-white hover:border-[#0A0A0A]'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px]',
                          checked ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FACC15]' : 'border-[#0A0A0A]/40 bg-white'
                        )}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0A0A0A] truncate">{svc.service_name}</div>
                        <div className="flex items-center gap-1 text-xs text-[#525252]">
                          <Clock className="h-3 w-3" /> {svc.estimated_time_minutes} mins
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#0A0A0A] shrink-0">
                      {formatINR(svc.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 3: Date & Slot */}
      {step === 3 && (
        <div className="space-y-4">
          <div>
            <Label htmlFor="booking-date" required>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Preferred Date
              </span>
            </Label>
            <Input
              id="booking-date"
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSelectedTime(null);
              }}
            />
          </div>

          <div>
            <Label required>Available Time Slots ({totalDuration} min session)</Label>
            {loadingSlots ? (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : timeSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#0A0A0A]/30 bg-white p-5 text-center text-xs font-semibold text-[#737373]">
                No slots available on this date (salon may be closed on Sundays).
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {timeSlots.map((slot) => {
                  const selected = selectedTime === slot.value;
                  return (
                    <button
                      key={slot.value}
                      type="button"
                      disabled={slot.booked}
                      onClick={() => setSelectedTime(slot.value)}
                      className={cn(
                        'h-10 rounded-xl border-[1.5px] font-mono text-xs font-bold transition cursor-pointer',
                        slot.booked && 'cursor-not-allowed border-[#E5E5E0] bg-[#EAEAE4] text-[#A3A3A3] line-through',
                        !slot.booked && !selected && 'border-[#0A0A0A]/25 bg-white text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#FEFCE8]',
                        selected && 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FACC15] shadow-[2px_2px_0px_#FACC15]'
                      )}
                    >
                      {formatTime(slot.value)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 4: Pay & Confirm */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#0A0A0A] p-4 text-white">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">Booking Summary</div>
            <div className="mt-2.5 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Stylist</span>
                <span className="font-semibold text-white">{selectedBarber?.name || 'Any Available'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Date &amp; Time</span>
                <span className="font-mono font-semibold text-[#FACC15]">
                  {selectedDate} · {formatTime(selectedTime)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400">Duration</span>
                <span className="font-semibold">{totalDuration} mins</span>
              </div>
              <div className="border-t border-white/15 pt-2 mt-2 space-y-1">
                {selectedServices.map((s) => (
                  <div key={s.id} className="flex justify-between gap-2">
                    <span className="text-neutral-300 truncate">{s.service_name}</span>
                    <span className="font-mono">{formatINR(s.price)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between border-t border-white/15 pt-2 mt-2 text-sm font-bold">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(totalAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#FACC15]">
                <span>20% Token Deposit Now</span>
                <span className="font-mono">{formatINR(tokenAmount)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#FEF9C3] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
              <QrCode className="h-4 w-4" /> Pay Token via UPI
            </div>
            <p className="text-xs text-[#404040]">
              Transfer <strong>{formatINR(tokenAmount)}</strong> to the salon&apos;s UPI ID below, then enter your UTR / Transaction Reference ID.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#0A0A0A] bg-white px-3.5 py-2.5">
              <span className="font-mono text-xs font-bold text-[#0A0A0A] break-all">
                {salon.upi_id || 'Pay at salon / ask merchant'}
              </span>
              {salon.upi_id && (
                <button
                  type="button"
                  onClick={copyUpi}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-bold text-[#FACC15] cursor-pointer hover:bg-[#262626]"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="booking-utr" required>
              UPI UTR / Reference Number
            </Label>
            <Input
              id="booking-utr"
              placeholder="e.g. 412345678901"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              className="font-mono"
            />
          </div>

          <div>
            <Label htmlFor="booking-notes">Special Instructions (Optional)</Label>
            <Textarea
              id="booking-notes"
              placeholder="Any style preference, beard trim note, etc."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
