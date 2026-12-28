'use client';

import * as React from 'react';
import { MapPin, Clock, Phone, Mail, User, QrCode, ExternalLink, Star, CalendarPlus } from 'lucide-react';
import type { Salon, SalonService } from '@/types/database';
import { supabase } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Badge, Skeleton } from '@/components/ui/Card';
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
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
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
        <div className="relative h-52 w-full overflow-hidden rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#141414]">
          <img
            src={salon.image_url || DEFAULT_SALON_IMAGE}
            alt={salon.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute left-3 top-3 flex items-center gap-2">
            <Badge variant={isOpen ? 'open' : 'closed'}>{isOpen ? 'Open Now' : 'Closed'}</Badge>
            <Badge variant="black">
              <Star className="h-3 w-3 fill-[#FACC15]" />
              {Number(salon.rating ?? 4.5).toFixed(1)}
            </Badge>
          </div>
        </div>

        {salon.description && (
          <p className="text-sm leading-relaxed text-[#404040]">{salon.description}</p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#0A0A0A]/15 bg-[#F7F7F5] p-3.5 space-y-2 text-xs">
            <div className="font-bold uppercase tracking-wider text-[#0A0A0A]">Contact</div>
            <div className="flex items-center gap-2 text-[#404040]">
              <User className="h-3.5 w-3.5 text-[#CA8A04]" /> {salon.contact_name}
            </div>
            <div className="flex items-center gap-2 text-[#404040]">
              <Phone className="h-3.5 w-3.5 text-[#CA8A04]" /> {salon.contact_phone}
            </div>
            <div className="flex items-center gap-2 text-[#404040] break-all">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#CA8A04]" /> {salon.contact_email}
            </div>
            {salon.upi_id && (
              <div className="flex items-center gap-2 font-mono text-[#0A0A0A]">
                <QrCode className="h-3.5 w-3.5 text-[#CA8A04]" /> {salon.upi_id}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#0A0A0A]/15 bg-[#F7F7F5] p-3.5 space-y-2 text-xs">
            <div className="font-bold uppercase tracking-wider text-[#0A0A0A]">Hours &amp; Location</div>
            <div className="flex items-center gap-2 text-[#404040]">
              <Clock className="h-3.5 w-3.5 text-[#CA8A04]" />
              {formatTime(salon.opening_time)} – {formatTime(salon.closing_time)}
            </div>
            <div className="text-[#525252]">
              {salon.closed_on_sunday ? 'Closed on Sundays' : 'Open all 7 days'}
            </div>
            <div className="flex items-start gap-2 text-[#404040]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CA8A04]" />
              <span>
                {salon.address}, {salon.city}
              </span>
            </div>
            {salon.map_link && (
              <a
                href={salon.map_link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 pt-1 font-bold text-[#0A0A0A] underline decoration-[#FACC15] decoration-2 underline-offset-2 hover:text-[#CA8A04]"
              >
                Open in Google Maps <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
            Services Offered ({services.length})
          </h4>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : services.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#0A0A0A]/25 p-4 text-center text-xs text-[#737373]">
              No services listed yet for this salon.
            </p>
          ) : (
            <div className="divide-y divide-[#0A0A0A]/10 overflow-hidden rounded-xl border-[1.5px] border-[#0A0A0A]">
              {services.map((svc) => (
                <div key={svc.id} className="flex items-center justify-between gap-3 bg-white px-4 py-3">
                  <div>
                    <div className="text-sm font-bold text-[#0A0A0A]">{svc.service_name}</div>
                    <div className="text-xs text-[#737373]">{svc.estimated_time_minutes} mins</div>
                  </div>
                  <div className="rounded-lg bg-[#FEF9C3] border border-[#0A0A0A] px-2.5 py-1 font-mono text-xs font-bold text-[#0A0A0A]">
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
