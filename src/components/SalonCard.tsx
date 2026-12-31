'use client';

import * as React from 'react';
import { Star } from 'lucide-react';
import type { Salon } from '@/types/database';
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
    <article
      role="button"
      tabIndex={0}
      onClick={() => onDetails(salon)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onDetails(salon);
        }
      }}
      className="gloomi-interactive group flex overflow-hidden rounded-2xl border border-[#27272A] bg-[#16161A] text-white hover:border-[#F5C400]/55 hover:shadow-[0_12px_32px_rgba(0,0,0,0.5)] cursor-pointer"
    >
      {/* Left Image */}
      <div className="relative w-[128px] shrink-0 overflow-hidden bg-[#0B0B0C] sm:w-[144px]">
        <img
          src={imgSrc}
          alt={salon.name}
          onError={() => setImgSrc(DEFAULT_SALON_IMAGE)}
          className="h-full min-h-[144px] w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />

        <div className="absolute left-2 top-2">
          {open ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0B0B0C] shadow-sm">
              OPEN NOW
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-[#27272A] bg-[#0B0B0C]/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9CA3AF]">
              CLOSED
            </span>
          )}
        </div>

        {typeof salon.dist_km === 'number' && (
          <span className="absolute bottom-2 left-2 rounded-full border border-[#27272A] bg-[#0B0B0C]/85 px-2 py-0.5 text-[10px] font-bold text-[#F5C400] backdrop-blur-sm">
            {salon.dist_km.toFixed(1)} km
          </span>
        )}
      </div>

      {/* Right Content (strict 8pt spacing) */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base font-bold leading-snug text-white line-clamp-2 sm:text-lg">
              {salon.name}
            </h3>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#27272A] bg-[#0B0B0C] px-2 py-1 text-[11px] whitespace-nowrap">
              <Star className="h-3 w-3 fill-[#F5C400] text-[#F5C400]" />
              <span className="font-bold text-[#F5C400]">{Number(salon.rating ?? 4.5).toFixed(1)}</span>
              {isViral && <span className="hidden text-[#9CA3AF] sm:inline">· Viral</span>}
            </span>
          </div>

          <p className="truncate text-xs text-[#9CA3AF]">
            {salon.address}, {salon.city}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <span className="truncate text-xs text-[#9CA3AF]">
            {open ? 'Slots available in 15 mins' : `Opens ${formatTime(salon.opening_time)}`}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBook(salon);
            }}
            className="gloomi-interactive shrink-0 rounded-xl border border-[#F5C400]/75 bg-[#F5C400]/10 px-4 py-2 text-xs font-bold text-[#F5C400] hover:bg-[#F5C400] hover:text-[#0B0B0C] hover:shadow-[0_0_20px_rgba(245,196,0,0.28)] cursor-pointer"
          >
            Book Slot
          </button>
        </div>
      </div>
    </article>
  );
}

export const SalonCard = React.memo(SalonCardInner);
