'use client';

import * as React from 'react';
import { MapPin, Clock, Phone, Mail, User, QrCode, ExternalLink, Star, CalendarPlus } from 'lucide-react';
import type { Salon, SalonService } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { checkSalonOpen, DEFAULT_SALON_IMAGE, formatINR, formatTime } from '@/lib/utils';

export function SalonDetailsModal({
  salon,
  open,
  onClose,
  onBook,
}: {
  salon: Salon | null;
  open: boolean;
  onClose: () => void;
  onBook: (salon: Salon) => void;
}) {
  const [services, setServices] = React.useState<SalonService[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!open || !salon) return;
    let active = true;
    setLoading(true);
    supabase
      .from('salon_services')
      .select('*')
      .eq('salon_id', salon.id)
      .order('service_name')
      .then(({ data }) => {
        if (!active) return;
        setServices((data as SalonService[]) ?? []);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, salon]);

  if (!salon) return null;
  const isOpen = checkSalonOpen(salon);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={salon.name}
      subtitle={`${salon.address}, ${salon.city}`}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              onClose();
              onBook(salon);
            }}
          >
            <CalendarPlus className="h-4 w-4" />
            Book Appointment
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="g-card relative h-52 w-full overflow-hidden rounded-2xl">
          <img
            src={salon.image_url || DEFAULT_SALON_IMAGE}
            alt={salon.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute left-3 top-3 flex items-center gap-2">
            {isOpen ? (
              <span className="inline-flex items-center rounded-full border border-[#0A0A0A] bg-[#FACC15] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0A0A0A] shadow-[1.5px_1.5px_0px_#0A0A0A]">
                Open Now
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-white/25 bg-[#0A0A0A]/85 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-200">
                Closed
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FACC15] bg-[#0A0A0A]/90 px-2.5 py-0.5 text-xs font-bold text-[#FACC15]">
              <Star className="h-3 w-3 fill-[#FACC15]" />
              {Number(salon.rating ?? 4.5).toFixed(1)}
            </span>
          </div>
        </div>

        {salon.description && (
          <p className="text-sm leading-relaxed text-[var(--g-text-secondary)]">{salon.description}</p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="g-card space-y-2 rounded-xl p-3.5 text-xs">
            <div className="font-bold uppercase tracking-wider text-[var(--g-badge-text)]">Contact</div>
            <div className="flex items-center gap-2 text-[var(--g-text)]">
              <User className="h-3.5 w-3.5 text-[#FACC15]" /> {salon.contact_name}
            </div>
            <div className="flex items-center gap-2 text-[var(--g-text)]">
              <Phone className="h-3.5 w-3.5 text-[#FACC15]" /> {salon.contact_phone}
            </div>
            <div className="flex items-center gap-2 break-all text-[var(--g-text-secondary)]">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" /> {salon.contact_email}
            </div>
            {salon.upi_id && (
              <div className="flex items-center gap-2 font-mono font-bold text-[var(--g-badge-text)]">
                <QrCode className="h-3.5 w-3.5 text-[#FACC15]" /> {salon.upi_id}
              </div>
            )}
          </div>

          <div className="g-card space-y-2 rounded-xl p-3.5 text-xs">
            <div className="font-bold uppercase tracking-wider text-[var(--g-badge-text)]">Hours &amp; Location</div>
            <div className="flex items-center gap-2 text-[var(--g-text)]">
              <Clock className="h-3.5 w-3.5 text-[#FACC15]" />
              {formatTime(salon.opening_time)} – {formatTime(salon.closing_time)}
            </div>
            <div className="text-[var(--g-text-muted)]">
              {salon.closed_on_sunday ? 'Closed on Sundays' : 'Open all 7 days'}
            </div>
            <div className="flex items-start gap-2 text-[var(--g-text)]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
              <span>
                {salon.address}, {salon.city}
              </span>
            </div>
            {salon.map_link && (
              <a
                href={salon.map_link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 pt-1 font-bold text-[var(--g-text)] underline decoration-[#FACC15] decoration-2 underline-offset-2 hover:opacity-80"
              >
                Open in Google Maps <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--g-text)]">
            Services Offered ({services.length})
          </h4>
          {loading ? (
            <div className="space-y-2">
              <div className="h-12 w-full animate-pulse rounded-xl bg-[var(--g-skeleton)]" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-[var(--g-skeleton)]" />
            </div>
          ) : services.length === 0 ? (
            <p className="g-card rounded-xl p-4 text-center text-xs text-[var(--g-text-muted)]">
              No services listed yet for this salon.
            </p>
          ) : (
            <div className="g-card divide-y divide-[var(--g-divider)] overflow-hidden rounded-xl">
              {services.map((svc) => (
                <div key={svc.id} className="flex items-center justify-between gap-3 bg-[var(--g-surface)] px-4 py-3">
                  <div>
                    <div className="text-sm font-bold text-[var(--g-text)]">{svc.service_name}</div>
                    <div className="text-xs text-[var(--g-text-muted)]">{svc.estimated_time_minutes} mins</div>
                  </div>
                  <div className="rounded-lg border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--g-badge-text)]">
                    {formatINR(svc.price)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
