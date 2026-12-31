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
} from 'lucide-react';
import type { Salon } from '@/types/database';
import { useLocation, DEFAULT_RADIUS_KM } from '@/components/LocationProvider';
import { SalonCard } from '@/components/SalonCard';
import { SalonDetailsModal } from '@/components/SalonDetailsModal';
import { BookingDrawer } from '@/components/BookingDrawer';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Card';
import { calculateDistanceKm, checkSalonOpen, cn } from '@/lib/utils';

type FilterMode = 'viral' | 'open' | 'top';

const HOME_RADIUS_KM = DEFAULT_RADIUS_KM;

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
  const [filter, setFilter] = React.useState<FilterMode>('viral');
  const [shuffleSeed, setShuffleSeed] = React.useState(1);

  const [detailSalon, setDetailSalon] = React.useState<Salon | null>(null);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);

  // Randomize viral feed order on client mount without causing SSR hydration mismatch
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

  const filteredSalons = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return localSalons.filter((s) => {
      if (filter === 'open' && !checkSalonOpen(s)) return false;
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
  };

  const handleOpenDetails = React.useCallback((s: Salon) => setDetailSalon(s), []);
  const handleOpenBooking = React.useCallback((s: Salon) => setBookingSalon(s), []);

  const locationDisplay = location.city || 'Your City';

  return (
    <div>
      {/* Bold Black & Yellow Hero */}
      <section className="relative overflow-hidden border-b-2 border-[#0A0A0A] bg-[#0A0A0A] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(#FACC15 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#FACC15] bg-[#FACC15]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FACC15] transition hover:bg-[#FACC15] hover:text-[#0A0A0A] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {location.source === 'none'
                  ? `Set Location · ${HOME_RADIUS_KM} km Local Feed`
                  : `Viral in ${locationDisplay} · ${HOME_RADIUS_KM} km Radius`}
              </button>
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl leading-[1.08]">
                Sharp cuts, <span className="text-[#FACC15]">right on time.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm text-neutral-300 sm:text-base">
                Discover trending salons within {HOME_RADIUS_KM} km of {locationDisplay}, compare barbers &amp; prices, lock your slot with a 20% UPI token, and skip the waiting chair.
              </p>

              {/* Search Bar */}
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0A0A0A]" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Search salons in ${locationDisplay}...`}
                    className="h-12 w-full rounded-xl border-2 border-[#FACC15] bg-white pl-10 pr-4 text-sm font-semibold text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none"
                  />
                </div>
                <Link href="/search" className="shrink-0">
                  <Button type="button" variant="primary" size="lg" className="w-full sm:w-auto">
                    <MapPin className="h-4 w-4" />
                    Nearby Map
                  </Button>
                </Link>
              </div>
            </div>

            {/* Quick Stat Strip */}
            <div className="grid grid-cols-3 gap-3 lg:col-span-4 lg:grid-cols-1">
              <div className="rounded-2xl border border-[#FACC15]/40 bg-[#141414] p-4">
                <div className="font-mono text-2xl font-bold text-[#FACC15]">
                  {location.source === 'none' ? '—' : localSalons.length}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Salons in {HOME_RADIUS_KM} km
                </div>
              </div>
              <div className="rounded-2xl border border-[#262626] bg-[#141414] p-4">
                <div className="font-mono text-2xl font-bold text-white">20%</div>
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  UPI Token Lock
                </div>
              </div>
              <div className="rounded-2xl border border-[#262626] bg-[#141414] p-4">
                <div className="font-mono text-2xl font-bold text-[#FACC15]">30m</div>
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Precision Slots
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar + Section-Only Salon Grid */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#525252]">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filter:
            </span>
            {(
              [
                { id: 'viral', label: 'Viral Near You' },
                { id: 'open', label: 'Open Now' },
                { id: 'top', label: 'Top Rated 4.5+' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  'rounded-full border-[1.5px] px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                  filter === item.id
                    ? 'border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A]'
                    : 'border-[#0A0A0A]/25 bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                )}
              >
                {item.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleShuffle}
              disabled={localSalons.length < 2}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#0A0A0A] bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-bold text-[#FACC15] transition hover:bg-[#222222] disabled:opacity-45 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle Viral
            </button>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#0A0A0A]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#0A0A0A] transition hover:border-[#0A0A0A] hover:bg-[#FEFCE8] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-[#CA8A04]" />
              {location.city ? `Change (${location.city})` : 'Pick City'}
            </button>
          </div>

          <div className="text-xs font-bold text-[#525252]">
            {location.source !== 'none' && (
              <>
                Showing <span className="text-[#0A0A0A]">{filteredSalons.length}</span> salon(s) in{' '}
                <span className="text-[#0A0A0A]">{locationDisplay}</span>
              </>
            )}
          </div>
        </div>

        {/* Only this section changes on filter, search, shuffle, or city switch */}
        <div id="salon-grid-section" className="min-h-[260px] transition-opacity duration-150">
          {salonsLoading && allSalons.length === 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full rounded-2xl" />
              ))}
            </div>
          ) : location.source === 'none' && !locating ? (
            <div className="rounded-2xl border-[1.5px] border-dashed border-[#0A0A0A]/35 bg-white px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#0A0A0A] bg-[#FEF9C3] text-[#0A0A0A]">
                <MapPin className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0A0A0A]">
                Choose your city to see local salons
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#525252]">
                Gloomi only shows viral salons within {HOME_RADIUS_KM} km of your current city — never random salons from other cities.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button type="button" variant="primary" onClick={() => void detectLocation(true)}>
                  <Crosshair className="h-4 w-4" />
                  Use My Current GPS
                </Button>
                <Button type="button" variant="outline" onClick={() => setLocationModalOpen(true)}>
                  Pick City Manually
                </Button>
              </div>
              {availableCities.length > 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {availableCities.slice(0, 8).map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setManualCity(city)}
                      className="rounded-full border-[1.5px] border-[#0A0A0A]/25 bg-[#F7F7F5] px-3 py-1 text-xs font-bold text-[#0A0A0A] transition hover:border-[#0A0A0A] hover:bg-[#FEF9C3] cursor-pointer"
                    >
                      {city}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : location.source === 'none' && locating ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full rounded-2xl" />
              ))}
            </div>
          ) : localSalons.length === 0 ? (
            <EmptyState
              icon={<Scissors className="h-6 w-6" />}
              title={`No salons within ${HOME_RADIUS_KM} km of ${locationDisplay} yet`}
              description="Try switching to another active city or be the first salon owner to register in this area."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button type="button" variant="primary" onClick={() => setLocationModalOpen(true)}>
                    <MapPin className="h-4 w-4" />
                    Change City
                  </Button>
                  <Link href="/register?type=merchant">
                    <Button type="button" variant="outline">
                      <Store className="h-4 w-4" />
                      Register Your Salon
                    </Button>
                  </Link>
                </div>
              }
            />
          ) : filteredSalons.length === 0 ? (
            <EmptyState
              icon={<Scissors className="h-6 w-6" />}
              title={`No matching salons in ${locationDisplay}`}
              description="Try clearing your search term or switching back to Viral Near You."
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuery('');
                    setFilter('viral');
                  }}
                >
                  Reset Filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

        {/* Partner CTA Banner */}
        <div className="mt-12 flex flex-col items-start justify-between gap-5 rounded-3xl border-2 border-[#0A0A0A] bg-[#FACC15] p-6 shadow-[5px_5px_0px_#0A0A0A] sm:flex-row sm:items-center sm:p-8">
          <div>
            <span className="inline-flex rounded-full bg-[#0A0A0A] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#FACC15]">
              For Salon Owners
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#0A0A0A]">
              Own a salon or barbershop?
            </h2>
            <p className="mt-1 text-sm font-medium text-[#262626]">
              Manage services, barbers, live bookings, and UPI token deposits from one clean studio.
            </p>
          </div>
          <Link href="/register?type=merchant" className="shrink-0">
            <Button type="button" variant="dark" size="lg">
              <Store className="h-4 w-4" />
              Register Salon
            </Button>
          </Link>
        </div>
      </section>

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
