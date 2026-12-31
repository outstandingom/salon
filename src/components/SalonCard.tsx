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
      className="group flex overflow-hidden rounded-2xl border border-white/10 bg-[#141414] text-white transition duration-150 hover:border-[#FACC15]/45 cursor-pointer"
    >
      {/* Left Image */}
      <div className="relative w-[124px] shrink-0 overflow-hidden bg-[#1C1C1C] sm:w-[144px]">
        <img
          src={imgSrc}
          alt={salon.name}
          onError={() => setImgSrc(DEFAULT_SALON_IMAGE)}
          className="h-full min-h-[144px] w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />

        <div className="absolute left-2 top-2">
          {open ? (
            <span className="inline-flex items-center rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0A0A0A] shadow-sm">
              OPEN NOW
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-white/15 bg-black/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-neutral-300">
              CLOSED
            </span>
          )}
        </div>

        {typeof salon.dist_km === 'number' && (
          <span className="absolute bottom-2 left-2 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-[#FACC15] backdrop-blur-sm">
            {salon.dist_km.toFixed(1)} km
          </span>
        )}
      </div>

      {/* Right Content */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-[17px] font-bold leading-snug text-white line-clamp-2">
              {salon.name}
            </h3>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-[#1F1F1F] px-2.5 py-1 text-[11px] whitespace-nowrap">
              <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
              <span className="font-bold text-[#FACC15]">{Number(salon.rating ?? 4.5).toFixed(1)}</span>
              {isViral && <span className="hidden text-neutral-400 sm:inline">· Viral</span>}
            </span>
          </div>

          <p className="truncate text-xs text-neutral-400">
            {salon.address}, {salon.city}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="truncate text-xs text-neutral-400">
            {open ? 'Slots available in 15 mins' : `Opens ${formatTime(salon.opening_time)}`}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBook(salon);
            }}
            className="shrink-0 rounded-xl border border-[#FACC15]/75 bg-[#FACC15]/10 px-3.5 py-1.5 text-xs font-bold text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
          >
            Book Slot
          </button>
        </div>
      </div>
    </article>
  );
}

export const SalonCard = React.memo(SalonCardInner);
