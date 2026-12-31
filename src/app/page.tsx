'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
  Check,
} from 'lucide-react';
import type { Salon } from '@/types/database';
import { useLocation, DEFAULT_RADIUS_KM } from '@/components/LocationProvider';
import { SalonCard } from '@/components/SalonCard';
import { SalonDetailsModal } from '@/components/SalonDetailsModal';
import { BookingDrawer } from '@/components/BookingDrawer';
import { PromoAdBanner } from '@/components/PromoAdBanner';
import { Button } from '@/components/ui/Button';
import { calculateDistanceKm, checkSalonOpen, cn } from '@/lib/utils';

const HeroGlassCanvas = dynamic(() => import('@/components/HeroGlassCanvas'), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="h-full w-full" />,
});

type FilterMode = 'open' | 'men' | 'women' | 'salons' | 'top';

const HOME_RADIUS_KM = DEFAULT_RADIUS_KM;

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

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const heroTriggerRef = React.useRef<HTMLDivElement | null>(null);
  const warmGlowRef = React.useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = React.useState('');
  // Always default to "Open Now" (solid #F5C400 with green dot) per Rule 7
  const [filter, setFilter] = React.useState<FilterMode>('open');
  const [shuffleSeed, setShuffleSeed] = React.useState(1);
  const [shuffledFeedback, setShuffledFeedback] = React.useState(false);

  const [detailSalon, setDetailSalon] = React.useState<Salon | null>(null);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);

  // Randomize viral feed order after hydration to prevent SSR mismatch
  React.useEffect(() => {
    setShuffleSeed(Math.floor(Math.random() * 100000) + 1);
  }, []);

  // GSAP ScrollTrigger cinematic transition: obsidian #0B0B0C -> warm lit slate/amber salon surface
  React.useEffect(() => {
    if (!stageRef.current || !heroTriggerRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageRef.current,
        { backgroundColor: '#0B0B0C' },
        {
          backgroundColor: '#161412',
          ease: 'none',
          scrollTrigger: {
            trigger: heroTriggerRef.current,
            start: 'top top',
            end: 'bottom+=220 top',
            scrub: true,
          },
        }
      );

      if (warmGlowRef.current) {
        gsap.fromTo(
          warmGlowRef.current,
          { opacity: 0 },
          {
            opacity: 0.16,
            ease: 'none',
            scrollTrigger: {
              trigger: heroTriggerRef.current,
              start: 'top top',
              end: 'bottom+=260 top',
              scrub: true,
            },
          }
        );
      }
    }, stageRef);

    return () => ctx.revert();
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

  const handleShuffle = () => {
    setShuffleSeed((prev) => prev + 37 + Math.floor(Math.random() * 500));
    setShuffledFeedback(true);
    window.setTimeout(() => setShuffledFeedback(false), 1200);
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
    <div ref={stageRef} className="relative min-h-screen overflow-x-clip bg-[#0B0B0C] text-white">
      {/* Warm amber/slate ambient light faded in by GSAP ScrollTrigger */}
      <div
        ref={warmGlowRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% 25%, rgba(245, 196, 0, 0.45), rgba(39, 34, 24, 0.3) 45%, transparent 80%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-2xl px-4 py-6 sm:px-6 md:py-8 lg:max-w-6xl">
        {/* Hero Stage with Three.js Cursor-Reactive Glass Card (NO stat boxes) */}
        <section ref={heroTriggerRef} className="relative overflow-hidden rounded-3xl py-4 md:py-8">
          {/* Three.js Glass Card backdrop positioned seamlessly behind/alongside headline */}
          <div className="pointer-events-none absolute -right-8 top-0 h-[280px] w-[300px] opacity-65 sm:right-0 sm:h-[340px] sm:w-[400px] lg:h-[420px] lg:w-[500px] lg:opacity-95">
            <HeroGlassCanvas className="h-full w-full" />
          </div>

          <div className="relative z-10 max-w-4xl">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="gloomi-interactive inline-flex items-center gap-2 rounded-full border border-[#F5C400]/45 bg-[#F5C400]/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F5C400] shadow-[0_0_24px_rgba(245,196,0,0.18)] hover:border-[#F5C400] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Zero Wait · Instant Slot Booking
            </button>

            <h1 className="type-display mt-6 text-white">
              Sharp cuts, <span className="text-[#F5C400]">right on time.</span>
            </h1>

            <p className="type-body mt-4 max-w-2xl text-[#9CA3AF]">
              Book verified salons near you, compare barbers &amp; prices, and skip the waiting chair.
            </p>

            {/* Search Bar + Yellow Nearby Map Button (8pt grid) */}
            <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search salon name, area, or city..."
                  className="h-14 w-full rounded-2xl bg-white pl-12 pr-12 text-base font-medium text-[#0B0B0C] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#F5C400]"
                />
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  aria-label="Change city or location"
                  className="gloomi-interactive absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-[#4B5563] hover:bg-neutral-100 hover:text-[#0B0B0C] cursor-pointer"
                >
                  <SlidersHorizontal className="h-5 w-5" />
                </button>
              </div>

              <Link href="/search" className="shrink-0 lg:w-64">
                <button
                  type="button"
                  className="gloomi-interactive flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#F5C400] px-6 text-base font-extrabold text-[#0B0B0C] hover:bg-[#E0B200] hover:shadow-[0_0_28px_rgba(245,196,0,0.35)] cursor-pointer"
                >
                  <MapPin className="h-5 w-5" strokeWidth={2.3} />
                  Nearby Map
                </button>
              </Link>
            </div>
          </div>
        </section>

        {/* Clean Third-Party AD Banner above Filter Pills */}
        <PromoAdBanner className="mt-6" />

        {/* FILTERS Bar */}
        <div className="mt-6 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#9CA3AF]">
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </div>
          {localSalons.length > 1 && (
            <button
              type="button"
              onClick={handleShuffle}
              className={cn(
                'gloomi-interactive inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-bold cursor-pointer',
                shuffledFeedback
                  ? 'border-[#22C55E] bg-[#22C55E] text-[#0B0B0C]'
                  : 'border-[#27272A] bg-[#16161A] text-[#F5C400] hover:border-[#F5C400]/60'
              )}
            >
              {shuffledFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  Shuffled
                </>
              ) : (
                <>
                  <Shuffle className="h-3.5 w-3.5" />
                  Shuffle
                </>
              )}
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-2">
          {chips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={cn(
                  'gloomi-interactive inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm transition whitespace-nowrap cursor-pointer',
                  active
                    ? 'border-[#F5C400] bg-[#F5C400] font-bold text-[#0B0B0C] shadow-[0_0_20px_rgba(245,196,0,0.22)]'
                    : 'border-[#27272A] bg-[#16161A] font-semibold text-white hover:border-[#F5C400]/50'
                )}
              >
                {chip.id === 'open' && (
                  <span className="h-2 w-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
                )}
                {chip.id === 'top' && (
                  <Star
                    className={cn(
                      'h-3.5 w-3.5',
                      active ? 'fill-[#0B0B0C] text-[#0B0B0C]' : 'fill-[#F5C400] text-[#F5C400]'
                    )}
                  />
                )}
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Dynamic Section Heading & Salon Cards (section-only updates) */}
        <div className="mt-6 mb-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#9CA3AF] sm:text-base">{sectionTitle}</h2>
          {location.source !== 'none' && (
            <span className="font-mono text-xs text-[#9CA3AF]">
              {filteredSalons.length} within {HOME_RADIUS_KM} km
            </span>
          )}
        </div>

        <div id="salon-grid-section" className="min-h-[200px]">
          {salonsLoading && allSalons.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[144px] animate-pulse rounded-2xl border border-[#27272A] bg-[#16161A]"
                />
              ))}
            </div>
          ) : location.source === 'none' && !locating ? (
            <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#16161A] px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5C400]/45 bg-[#F5C400]/10 text-[#F5C400]">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                Choose your city to see local salons
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#9CA3AF]">
                Gloomi shows salons within {HOME_RADIUS_KM} km of your current city only.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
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
                      className="gloomi-interactive rounded-full border border-[#27272A] bg-[#0B0B0C] px-4 py-1 text-xs font-semibold text-[#9CA3AF] hover:border-[#F5C400] hover:text-[#F5C400] cursor-pointer"
                    >
                      {city}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : location.source === 'none' && locating ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[144px] animate-pulse rounded-2xl border border-[#27272A] bg-[#16161A]"
                />
              ))}
            </div>
          ) : localSalons.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#16161A] px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5C400]/45 bg-[#F5C400]/10 text-[#F5C400]">
                <Scissors className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                No salons within {HOME_RADIUS_KM} km of {locationDisplay} yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#9CA3AF]">
                Try switching to another active city or register your salon studio first.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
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
            <div className="rounded-2xl border border-dashed border-[#27272A] bg-[#16161A] px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5C400]/45 bg-[#F5C400]/10 text-[#F5C400]">
                <Scissors className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                {filter === 'open'
                  ? `No salons open right now in ${locationDisplay}`
                  : `No matching salons in ${locationDisplay}`}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#9CA3AF]">
                {filter === 'open'
                  ? 'Tap below to browse all local salons and pre-book your next slot.'
                  : 'Clear your search or switch to all local salons.'}
              </p>
              <div className="mt-6">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setFilter('salons');
                  }}
                >
                  Show All Local Salons
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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

        {/* Sleek Dark Partner Banner */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#F5C400]/35 bg-[#16161A] p-6 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex rounded-full bg-[#F5C400] px-2 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#0B0B0C]">
              For Salon Owners
            </span>
            <h2 className="mt-2 font-display text-xl font-bold text-white">
              Own a salon or barbershop?
            </h2>
            <p className="mt-2 text-sm text-[#9CA3AF]">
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
    </div>
  );
}
