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
} from 'lucide-react';
import type { Salon } from '@/types/database';
import { useLocation, DEFAULT_RADIUS_KM } from '@/components/LocationProvider';
import { SalonCard } from '@/components/SalonCard';
import { SalonDetailsModal } from '@/components/SalonDetailsModal';
import { BookingDrawer } from '@/components/BookingDrawer';
import { PromoAdBanner } from '@/components/PromoAdBanner';
import { Button } from '@/components/ui/Button';
import { calculateDistanceKm, checkSalonOpen, cn } from '@/lib/utils';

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

  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<FilterMode>('open');
  const userPickedFilterRef = React.useRef(false);
  const [shuffleSeed, setShuffleSeed] = React.useState(1);

  const [detailSalon, setDetailSalon] = React.useState<Salon | null>(null);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);

  React.useEffect(() => {
    setShuffleSeed(Math.floor(Math.random() * 100000) + 1);
  }, []);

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
    <div className="min-h-screen bg-[var(--g-bg)] text-[var(--g-text)]">
      <div className="mx-auto max-w-2xl px-4 pt-5 pb-8 sm:px-6 lg:max-w-6xl">
        {/* 1. Badge with 3D border */}
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="g-pill inline-flex items-center gap-2 rounded-full bg-[var(--g-badge-bg)] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--g-badge-text)] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#FACC15]" />
          Zero Wait · Instant Slot Booking
        </button>

        {/* 2. Hero Headline & Subtitle */}
        <h1 className="mt-4 font-display text-[32px] font-bold leading-[1.15] tracking-tight text-[var(--g-text)] sm:text-5xl">
          Sharp cuts, <span className="g-hero-accent">right on time.</span>
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--g-text-muted)]">
          Book verified salons near you, compare barbers &amp; prices, and skip the waiting chair.
        </p>

        {/* 3. Search Input + Yellow Nearby Map CTA with 3D borders */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--g-text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search salon name, area, or city..."
              className="h-[52px] w-full rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface)] pl-11 pr-12 text-[15px] font-medium text-[var(--g-text)] placeholder:text-[var(--g-text-muted)] shadow-[3px_3px_0px_var(--g-shadow)] transition-all focus:bg-[var(--g-input-focus-bg)] focus:outline-none focus:shadow-[4px_4px_0px_var(--g-shadow)]"
            />
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              aria-label="Change city or location"
              className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--g-text-muted)] transition hover:bg-[var(--g-surface-alt)] hover:text-[var(--g-text)] cursor-pointer"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
            </button>
          </div>

          <Link href="/search" className="shrink-0 lg:w-52">
            <button
              type="button"
              className="g-btn-primary flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-bold cursor-pointer"
            >
              <MapPin className="h-[18px] w-[18px]" strokeWidth={2.2} />
              Nearby Map
            </button>
          </Link>
        </div>

        {/* 4. BEARDCRAFT PRO Sponsor / Promo Card */}
        <PromoAdBanner className="mt-6" />

        {/* 5. FILTERS Bar */}
        <div className="mt-6 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--g-text-muted)]">
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </div>
          {localSalons.length > 1 && (
            <button
              type="button"
              onClick={handleShuffle}
              className="g-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-bold text-[var(--g-badge-text)] cursor-pointer"
            >
              <Shuffle className="h-3 w-3" />
              Shuffle
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-3 flex items-center gap-2.5 overflow-x-auto pb-1.5 pt-0.5">
          {chips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => selectFilter(chip.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs whitespace-nowrap cursor-pointer',
                  active ? 'g-pill-active font-bold' : 'g-pill font-semibold'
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

        {/* 6. Dynamic Section Heading & Salon Cards */}
        <div className="mt-5 mb-3.5 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[var(--g-text)]">{sectionTitle}</h2>
          {location.source !== 'none' && (
            <span className="rounded-full border border-[var(--g-border)] bg-[var(--g-surface)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--g-text-muted)]">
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
                  className="h-[144px] animate-pulse rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-skeleton)]"
                />
              ))}
            </div>
          ) : location.source === 'none' && !locating ? (
            <div className="g-card rounded-2xl px-6 py-10 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)] shadow-[2px_2px_0px_var(--g-shadow)]">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--g-text)]">
                Choose your city to see local salons
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--g-text-muted)]">
                Gloomi shows salons within {HOME_RADIUS_KM} km of your current city only.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button type="button" variant="primary" size="sm" onClick={() => void detectLocation(true)}>
                  <Crosshair className="h-4 w-4" />
                  Use My Current GPS
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setLocationModalOpen(true)}>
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
                      className="g-pill rounded-full px-3 py-1 text-xs font-semibold cursor-pointer"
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
                  className="h-[144px] animate-pulse rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-skeleton)]"
                />
              ))}
            </div>
          ) : localSalons.length === 0 ? (
            <div className="g-card rounded-2xl px-6 py-10 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)] shadow-[2px_2px_0px_var(--g-shadow)]">
                <Scissors className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--g-text)]">
                No salons within {HOME_RADIUS_KM} km of {locationDisplay} yet
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--g-text-muted)]">
                Try switching to another active city or register your salon studio first.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button type="button" variant="primary" size="sm" onClick={() => setLocationModalOpen(true)}>
                  <MapPin className="h-4 w-4" />
                  Change City
                </Button>
                <Link href="/register?type=merchant">
                  <Button type="button" variant="outline" size="sm">
                    <Store className="h-4 w-4" />
                    Register Salon
                  </Button>
                </Link>
              </div>
            </div>
          ) : filteredSalons.length === 0 ? (
            <div className="g-card rounded-2xl px-6 py-10 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-tint)] text-[var(--g-badge-text)] shadow-[2px_2px_0px_var(--g-shadow)]">
                <Scissors className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--g-text)]">
                {filter === 'open'
                  ? `No salons open right now in ${locationDisplay}`
                  : `No matching salons in ${locationDisplay}`}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--g-text-muted)]">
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

        {/* 7. Partner Banner with 3D border */}
        <div className="g-card-lg mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6">
          <div>
            <span className="inline-flex rounded-full border border-[#0A0A0A] bg-[#FACC15] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#0A0A0A]">
              For Salon Owners
            </span>
            <h2 className="mt-2 font-display text-xl font-bold text-[var(--g-text)]">
              Own a salon or barbershop?
            </h2>
            <p className="mt-1 text-xs text-[var(--g-text-muted)] sm:text-sm">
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
