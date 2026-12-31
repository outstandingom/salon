'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Search,
  MapPin,
  Scissors,
  Store,
  SlidersHorizontal,
  Sparkles,
  Shuffle,
  Crosshair,
  Star,
  ArrowRight,
  Tag,
} from 'lucide-react';
import type { Salon } from '@/types/database';
import { useLocation, DEFAULT_RADIUS_KM } from '@/components/LocationProvider';
import { SalonCard } from '@/components/SalonCard';
import { SalonDetailsModal } from '@/components/SalonDetailsModal';
import { BookingDrawer } from '@/components/BookingDrawer';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { calculateDistanceKm, checkSalonOpen, cn } from '@/lib/utils';

type FilterMode = 'open' | 'men' | 'women' | 'salons' | 'top';

const HOME_RADIUS_KM = DEFAULT_RADIUS_KM;
const FALLBACK_PROMO_IMAGE =
  'https://images.unsplash.com/photo-1621607512214-68297480165e?auto=format&fit=crop&w=900&q=80';

const MEN_REGEX = /\b(men|mens|men's|barber|barbershop|beard|gent|gents|male|groom|grooming|unisex)\b/i;
const WOMEN_REGEX = /\b(women|womens|women's|lady|ladies|beauty|parlour|parlor|bridal|makeup|spa|unisex)\b/i;

function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = items.slice();
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function DiscoverPage() {
  const {
    location,
    locating,
    setLocationModalOpen,
    detectLocation,
    setManualCity,
    allSalons,
    salonsLoading,
    availableCities,
  } = useLocation();

  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<FilterMode>('open');
  const userPickedFilterRef = React.useRef(false);
  const [shuffleSeed, setShuffleSeed] = React.useState(1);

  const [detailSalon, setDetailSalon] = React.useState<Salon | null>(null);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);
  const [promoOpen, setPromoOpen] = React.useState(false);
  const [promoImgSrc, setPromoImgSrc] = React.useState('/images/beardcraft-pro.jpg');

  // Randomize viral feed order on client mount without SSR hydration mismatch
  React.useEffect(() => {
    setShuffleSeed(Math.floor(Math.random() * 100000) + 1);
  }, []);

  // Strictly scope home salons to the user's 50 km radius / city (no cross-city dump)
  const localSalons = React.useMemo(() => {
    const hasCoords = location.lat != null && location.lng != null;
    const cityLower = location.city.trim().toLowerCase();

    if (!hasCoords && !cityLower) {
      return [] as Salon[];
    }

    const withDist: Salon[] = [];
    for (const s of allSalons) {
      const hasSalonCoords =
        s.latitude != null &&
        s.longitude != null &&
        Number.isFinite(Number(s.latitude)) &&
        Number.isFinite(Number(s.longitude));

      const distKm =
        hasCoords && hasSalonCoords
          ? calculateDistanceKm(
              location.lat as number,
              location.lng as number,
              Number(s.latitude),
              Number(s.longitude)
            )
          : undefined;

      const salonCityLower = (s.city ?? '').trim().toLowerCase();
      const cityMatches =
        Boolean(cityLower) &&
        Boolean(salonCityLower) &&
        (salonCityLower.includes(cityLower) || cityLower.includes(salonCityLower));

      if (hasCoords) {
        if (typeof distKm === 'number' && distKm <= HOME_RADIUS_KM) {
          withDist.push({ ...s, dist_km: distKm });
        } else if (!hasSalonCoords && cityMatches) {
          withDist.push({ ...s });
        }
      } else if (cityMatches) {
        withDist.push({ ...s });
      }
    }

    const viralTier = withDist.filter((s) => Number(s.rating ?? 0) >= 4.4);
    const otherTier = withDist.filter((s) => Number(s.rating ?? 0) < 4.4);

    return [
      ...seededShuffle(viralTier, shuffleSeed),
      ...seededShuffle(otherTier, shuffleSeed + 17),
    ];
  }, [allSalons, location.lat, location.lng, location.city, shuffleSeed]);

  // Smart default: show Open Now when local open salons exist, else Salons so screen isn't empty at night
  React.useEffect(() => {
    if (userPickedFilterRef.current || salonsLoading || localSalons.length === 0) return;
    const hasOpen = localSalons.some((s) => checkSalonOpen(s));
    setFilter(hasOpen ? 'open' : 'salons');
  }, [localSalons, salonsLoading]);

  const filteredSalons = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return localSalons.filter((s) => {
      const hay = `${s.name} ${s.description ?? ''} ${s.address}`.toLowerCase();
      if (filter === 'open' && !checkSalonOpen(s)) return false;
      if (filter === 'men' && !MEN_REGEX.test(hay)) return false;
      if (filter === 'women' && !WOMEN_REGEX.test(hay)) return false;
      if (filter === 'top' && Number(s.rating ?? 0) < 4.5) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [localSalons, query, filter]);

  const selectFilter = (next: FilterMode) => {
    userPickedFilterRef.current = true;
    setFilter(next);
  };

  const handleShuffle = () => {
    setShuffleSeed((prev) => prev + 37 + Math.floor(Math.random() * 500));
  };

  const handleOpenDetails = React.useCallback((s: Salon) => setDetailSalon(s), []);
  const handleOpenBooking = React.useCallback((s: Salon) => setBookingSalon(s), []);

  const locationDisplay = location.city || 'Your City';

  const sectionTitle =
    filter === 'open'
      ? 'Open salons near you'
      : filter === 'men'
        ? "Men's salons near you"
        : filter === 'women'
          ? "Women's salons near you"
          : filter === 'top'
            ? 'Top rated near you'
            : `Viral salons in ${locationDisplay}`;

  const chips: { id: FilterMode; label: string }[] = [
    { id: 'open', label: 'Open Now' },
    { id: 'men', label: 'Men' },
    { id: 'women', label: 'Women' },
    { id: 'salons', label: 'Salons' },
    { id: 'top', label: 'Top Rated' },
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      <div className="mx-auto max-w-2xl px-4 pt-5 pb-8 sm:px-6 lg:max-w-6xl">
        {/* 1. Gold Glowing Badge */}
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/45 bg-[#FACC15]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FACC15] shadow-[0_0_24px_rgba(250,204,21,0.18)] transition hover:border-[#FACC15] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Zero Wait · Instant Slot Booking
        </button>

        {/* 2. Hero Headline & Subtitle */}
        <h1 className="mt-4 font-display text-[32px] font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">
          Sharp cuts, <span className="text-[#FACC15]">right on time.</span>
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-neutral-400">
          Book verified salons near you, compare barbers &amp; prices, and skip the waiting chair.
        </p>

        {/* 3. White Search Input + Yellow Nearby Map CTA */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search salon name, area, or city..."
              className="h-[52px] w-full rounded-2xl bg-white pl-11 pr-12 text-[15px] font-medium text-[#0A0A0A] placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
            />
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              aria-label="Change city or location"
              className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 hover:text-[#0A0A0A] cursor-pointer"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
            </button>
          </div>

          <Link href="/search" className="shrink-0 lg:w-52">
            <button
              type="button"
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FACC15] px-5 text-[15px] font-bold text-[#0A0A0A] transition hover:bg-[#EAB308] active:scale-[0.99] cursor-pointer"
            >
              <MapPin className="h-[18px] w-[18px]" strokeWidth={2.2} />
              Nearby Map
            </button>
          </Link>
        </div>

        {/* 4. BEARDCRAFT PRO Sponsor / Promo Card */}
        <div className="relative mt-6 overflow-hidden rounded-[20px] border border-white/10 bg-[#171717]">
          <img
            src={promoImgSrc}
            alt="Beardcraft Pro grooming collection"
            onError={() => setPromoImgSrc(FALLBACK_PROMO_IMAGE)}
            className="pointer-events-none absolute inset-y-0 right-0 h-full w-[68%] object-cover object-center opacity-90 sm:w-[58%]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#161616] via-[#161616]/90 via-52% to-transparent" />

          <span className="absolute right-3 top-3 z-20 rounded-lg border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-300 backdrop-blur-sm">
            AD
          </span>

          <div className="relative z-10 max-w-[66%] p-5 sm:max-w-[56%] sm:p-6">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white sm:text-2xl">
              Beardcraft Pro
            </h2>
            <p className="mt-1.5 text-xs leading-snug text-neutral-300 sm:text-sm">
              Upgrade your daily style — Matte Clay &amp; Hair Serum
            </p>
            <button
              type="button"
              onClick={() => setPromoOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] shadow-[0_0_22px_rgba(255,255,255,0.2)] transition hover:bg-[#FEF9C3] cursor-pointer"
            >
              Shop Now
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 5. FILTERS Bar */}
        <div className="mt-6 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-neutral-400">
            <SlidersHorizontal className="h-4 w-4 text-neutral-400" />
            Filters
          </div>
          {localSalons.length > 1 && (
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#141414] px-3 py-1 text-[11px] font-bold text-[#FACC15] transition hover:border-[#FACC15]/60 cursor-pointer"
            >
              <Shuffle className="h-3 w-3" />
              Shuffle
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-3 flex items-center gap-2.5 overflow-x-auto pb-1">
          {chips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => selectFilter(chip.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs transition whitespace-nowrap cursor-pointer',
                  active
                    ? 'border-[#FACC15] bg-[#FACC15] font-bold text-[#0A0A0A]'
                    : 'border-white/15 bg-[#141414] font-semibold text-neutral-200 hover:border-white/35'
                )}
              >
                {chip.id === 'open' && (
                  <span className="h-2 w-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
                )}
                {chip.id === 'top' && (
                  <Star
                    className={cn(
                      'h-3.5 w-3.5',
                      active ? 'fill-[#0A0A0A] text-[#0A0A0A]' : 'fill-[#FACC15] text-[#FACC15]'
                    )}
                  />
                )}
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* 6. Dynamic Section Heading & Salon Cards (only this section updates) */}
        <div className="mt-5 mb-3.5 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-300">{sectionTitle}</h2>
          {location.source !== 'none' && (
            <span className="font-mono text-xs text-neutral-500">
              {filteredSalons.length} within {HOME_RADIUS_KM} km
            </span>
          )}
        </div>

        <div id="salon-grid-section" className="min-h-[200px]">
          {salonsLoading && allSalons.length === 0 ? (
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[144px] animate-pulse rounded-2xl border border-white/10 bg-[#141414]"
                />
              ))}
            </div>
          ) : location.source === 'none' && !locating ? (
            <div className="rounded-2xl border border-dashed border-white/20 bg-[#141414] px-6 py-10 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                Choose your city to see local salons
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-neutral-400">
                Gloomi shows salons within {HOME_RADIUS_KM} km of your current city only.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button type="button" variant="primary" size="sm" onClick={() => void detectLocation(true)}>
                  <Crosshair className="h-4 w-4" />
                  Use My Current GPS
                </Button>
                <Button type="button" variant="yellow-outline" size="sm" onClick={() => setLocationModalOpen(true)}>
                  Pick City Manually
                </Button>
              </div>
              {availableCities.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {availableCities.slice(0, 8).map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setManualCity(city)}
                      className="rounded-full border border-white/15 bg-[#1C1C1C] px-3 py-1 text-xs font-semibold text-neutral-200 transition hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
                    >
                      {city}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : location.source === 'none' && locating ? (
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[144px] animate-pulse rounded-2xl border border-white/10 bg-[#141414]"
                />
              ))}
            </div>
          ) : localSalons.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 bg-[#141414] px-6 py-10 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]">
                <Scissors className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                No salons within {HOME_RADIUS_KM} km of {locationDisplay} yet
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-neutral-400">
                Try switching to another active city or register your salon studio first.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button type="button" variant="primary" size="sm" onClick={() => setLocationModalOpen(true)}>
                  <MapPin className="h-4 w-4" />
                  Change City
                </Button>
                <Link href="/register?type=merchant">
                  <Button type="button" variant="yellow-outline" size="sm">
                    <Store className="h-4 w-4" />
                    Register Salon
                  </Button>
                </Link>
              </div>
            </div>
          ) : filteredSalons.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 bg-[#141414] px-6 py-10 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]">
                <Scissors className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                {filter === 'open'
                  ? `No salons open right now in ${locationDisplay}`
                  : `No matching salons in ${locationDisplay}`}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-neutral-400">
                {filter === 'open'
                  ? 'Tap below to browse all local salons and pre-book your next slot.'
                  : 'Clear your search or switch to all local salons.'}
              </p>
              <div className="mt-5">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    selectFilter('salons');
                  }}
                >
                  Show All Local Salons
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              {filteredSalons.map((salon) => (
                <SalonCard
                  key={salon.id}
                  salon={salon}
                  isViral={Number(salon.rating ?? 0) >= 4.4}
                  onDetails={handleOpenDetails}
                  onBook={handleOpenBooking}
                />
              ))}
            </div>
          )}
        </div>

        {/* 7. Sleek Dark Partner Banner */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#FACC15]/40 bg-[#141414] p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <span className="inline-flex rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#0A0A0A]">
              For Salon Owners
            </span>
            <h2 className="mt-2 font-display text-xl font-bold text-white">
              Own a salon or barbershop?
            </h2>
            <p className="mt-1 text-xs text-neutral-400 sm:text-sm">
              Manage services, barbers, live bookings, and UPI token deposits from one studio.
            </p>
          </div>
          <Link href="/register?type=merchant" className="shrink-0">
            <Button type="button" variant="primary" size="md">
              <Store className="h-4 w-4" />
              Register Salon
            </Button>
          </Link>
        </div>
      </div>

      <SalonDetailsModal
        salon={detailSalon}
        open={Boolean(detailSalon)}
        onClose={() => setDetailSalon(null)}
        onBook={(s) => setBookingSalon(s)}
      />

      <BookingDrawer
        salon={bookingSalon}
        open={Boolean(bookingSalon)}
        onClose={() => setBookingSalon(null)}
      />

      <Modal
        open={promoOpen}
        onClose={() => setPromoOpen(false)}
        title="Beardcraft Pro"
        subtitle="Exclusive Partner Grooming Essentials"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#141414]">
            <img
              src={promoImgSrc}
              alt="Beardcraft Pro grooming kit"
              className="h-44 w-full object-cover"
            />
          </div>
          <div className="space-y-2 text-sm text-[#404040]">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0A0A0A] bg-[#FEF9C3] px-3 py-1 text-xs font-bold text-[#0A0A0A]">
              <Tag className="h-3.5 w-3.5" />
              Code: GLOOMI20
            </div>
            <p>
              Upgrade your daily routine with <strong>Matte Clay &amp; Hair Serum</strong>. Ask at any participating Gloomi partner salon to claim 20% off in-store grooming essentials during your visit.
            </p>
          </div>
          <Button type="button" variant="dark" fullWidth onClick={() => setPromoOpen(false)}>
            Got It
          </Button>
        </div>
      </Modal>
    </div>
  );
}
