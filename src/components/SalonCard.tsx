'use client';

import * as React from 'react';
import { MapPin, Clock, Phone, Star, Navigation, Flame } from 'lucide-react';
import type { Salon } from '@/types/database';
import { Card, Badge } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { checkSalonOpen, DEFAULT_SALON_IMAGE, formatTime } from '@/lib/utils';

function SalonCardInner({
  salon,
  onDetails,
  onBook,
  isViral = false,
}: {
  salon: Salon;
  onDetails: (salon: Salon) => void;
  onBook: (salon: Salon) => void;
  isViral?: boolean;
}) {
  const open = checkSalonOpen(salon);
  const [imgSrc, setImgSrc] = React.useState(salon.image_url || DEFAULT_SALON_IMAGE);

  React.useEffect(() => {
    setImgSrc(salon.image_url || DEFAULT_SALON_IMAGE);
  }, [salon.image_url]);

  return (
    <Card interactive className="flex h-full flex-col">
      <div className="relative h-48 w-full overflow-hidden border-b-[1.5px] border-[#0A0A0A] bg-[#141414]">
        <img
          src={imgSrc}
          alt={salon.name}
          onError={() => setImgSrc(DEFAULT_SALON_IMAGE)}
          className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/75 via-transparent to-transparent" />

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5 pr-16">
          <Badge variant={open ? 'open' : 'closed'}>{open ? 'Open Now' : 'Closed'}</Badge>
          {isViral && (
            <Badge variant="black">
              <Flame className="h-3 w-3 text-[#FACC15]" />
              Viral
            </Badge>
          )}
          {typeof salon.dist_km === 'number' && (
            <Badge variant="black">
              <Navigation className="h-3 w-3" />
              {salon.dist_km.toFixed(1)} km
            </Badge>
          )}
        </div>

        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-[#0A0A0A] bg-[#0A0A0A]/90 px-2.5 py-0.5 text-xs font-bold text-[#FACC15]">
          <Star className="h-3 w-3 fill-[#FACC15]" />
          {Number(salon.rating ?? 4.5).toFixed(1)}
        </div>

        <div className="absolute bottom-3 left-3 right-3">
          <h3 className="font-display text-lg font-bold leading-tight text-white drop-shadow truncate">
            {salon.name}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[#FEF08A] truncate">
            <MapPin className="h-3 w-3 shrink-0" />
            {salon.address}, {salon.city}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-4">
        <div className="space-y-2 text-xs text-[#404040]">
          {salon.description && <p className="line-clamp-2 text-[#525252]">{salon.description}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#0A0A0A]">
              <Clock className="h-3.5 w-3.5 text-[#CA8A04]" />
              {formatTime(salon.opening_time)} – {formatTime(salon.closing_time)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#0A0A0A]">
              <Phone className="h-3.5 w-3.5 text-[#CA8A04]" />
              {salon.contact_phone}
            </span>
          </div>
          {salon.closed_on_sunday && (
            <p className="text-[11px] font-semibold text-[#737373]">Closed on Sundays</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={() => onDetails(salon)}>
            View Details
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={() => onBook(salon)}>
            Book Now
          </Button>
        </div>
      </div>
    </Card>
  );
}

export const SalonCard = React.memo(SalonCardInner);
