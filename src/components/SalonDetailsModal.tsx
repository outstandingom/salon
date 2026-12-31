'use client';

import * as React from 'react';
import { MapPin, Clock, Phone, Mail, User, QrCode, ExternalLink, Star, CalendarPlus } from 'lucide-react';
import type { Salon, SalonService } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { PromoAdBanner } from '@/components/PromoAdBanner';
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
      theme="dark"
      title={salon.name}
      subtitle={`${salon.address}, ${salon.city}`}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="yellow-outline" onClick={onClose}>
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
      <div className="space-y-6">
        <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#0B0B0C]">
          <img
            src={salon.image_url || DEFAULT_SALON_IMAGE}
            alt={salon.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute left-4 top-4 flex items-center gap-2">
            {isOpen ? (
              <span className="inline-flex items-center rounded-full bg-[#22C55E] px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0B0B0C]">
                Open Now
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#27272A] bg-[#0B0B0C]/85 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                Closed
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#0B0B0C]/85 px-2 py-1 text-xs font-bold text-[#F5C400]">
              <Star className="h-3 w-3 fill-[#F5C400]" />
              {Number(salon.rating ?? 4.5).toFixed(1)}
            </span>
          </div>
        </div>

        {salon.description && (
          <p className="text-sm leading-relaxed text-[#9CA3AF]">{salon.description}</p>
        )}

        {/* Contact + Hours & Location */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-2xl border border-[#27272A] bg-[#0B0B0C] p-4 text-xs">
            <div className="font-bold uppercase tracking-wider text-[#F5C400]">Contact</div>
            <div className="flex items-center gap-2 text-white">
              <User className="h-3.5 w-3.5 text-[#F5C400]" /> {salon.contact_name}
            </div>
            <div className="flex items-center gap-2 text-white">
              <Phone className="h-3.5 w-3.5 text-[#F5C400]" /> {salon.contact_phone}
            </div>
            <div className="flex items-center gap-2 break-all text-[#9CA3AF]">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#F5C400]" /> {salon.contact_email}
            </div>
            {salon.upi_id && (
              <div className="flex items-center gap-2 font-mono text-[#F5C400]">
                <QrCode className="h-3.5 w-3.5" /> {salon.upi_id}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-2xl border border-[#27272A] bg-[#0B0B0C] p-4 text-xs">
            <div className="font-bold uppercase tracking-wider text-[#F5C400]">Hours &amp; Location</div>
            <div className="flex items-center gap-2 text-white">
              <Clock className="h-3.5 w-3.5 text-[#F5C400]" />
              {formatTime(salon.opening_time)} – {formatTime(salon.closing_time)}
            </div>
            <div className="text-[#9CA3AF]">
              {salon.closed_on_sunday ? 'Closed on Sundays' : 'Open all 7 days'}
            </div>
            <div className="flex items-start gap-2 text-white">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5C400]" />
              <span>
                {salon.address}, {salon.city}
              </span>
            </div>
            {salon.map_link && (
              <a
                href={salon.map_link}
                target="_blank"
                rel="noreferrer"
                className="gloomi-interactive inline-flex items-center gap-1 pt-2 font-bold text-[#F5C400] underline decoration-[#F5C400]/50 underline-offset-2"
              >
                Open in Google Maps <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* AD Banner placed cleanly between Hours & Location and Services Offered (Rule 7) */}
        <PromoAdBanner />

        {/* Services Offered */}
        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-white">
            Services Offered ({services.length})
          </h4>
          {loading ? (
            <div className="space-y-2">
              <div className="h-12 w-full animate-pulse rounded-xl bg-[#1E1E24]" />
              <div className="h-12 w-full animate-pulse rounded-xl bg-[#1E1E24]" />
            </div>
          ) : services.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#27272A] bg-[#0B0B0C] p-4 text-center text-xs text-[#9CA3AF]">
              No services listed yet for this salon.
            </p>
          ) : (
            <div className="divide-y divide-[#27272A] overflow-hidden rounded-2xl border border-[#27272A]">
              {services.map((svc) => (
                <div key={svc.id} className="flex items-center justify-between gap-4 bg-[#0B0B0C] px-4 py-4">
                  <div>
                    <div className="text-sm font-bold text-white">{svc.service_name}</div>
                    <div className="mt-1 text-xs text-[#9CA3AF]">{svc.estimated_time_minutes} mins</div>
                  </div>
                  <div className="rounded-lg border border-[#F5C400]/45 bg-[#F5C400]/10 px-2 py-1 font-mono text-xs font-bold text-[#F5C400]">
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
