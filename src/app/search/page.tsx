'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Crosshair, MapPin, Navigation, RefreshCw, Star, Scissors } from 'lucide-react';
import type { Salon } from '@/types/database';
import { useLocation, DEFAULT_RADIUS_KM } from '@/components/LocationProvider';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Card';
import { BookingDrawer } from '@/components/BookingDrawer';
import { calculateDistanceKm, checkSalonOpen, cn, DEFAULT_SALON_IMAGE } from '@/lib/utils';

const NearbyMap = dynamic(() => import('@/components/NearbyMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-[440px] w-full rounded-2xl border-2 border-[var(--g-border)] sm:h-[540px]" />,
});

const MARQUEE_ITEMS = [
  'Instant Slot Confirmation',
  '20% Token Lock via UPI',
  'Zero Waiting Room Time',
  'Verified Local Salons & Stylists',
  'Live GPS Distance Sorting',
];

const RADIUS_OPTIONS = [10, 25, 50, 100] as const;

export default function NearbySearchPage() {
  const {
    location,
    locating,
    detectLocation,
    setLocationModalOpen,
    allSalons,
    salonsLoading,
    refreshSalons,
  } = useLocation();

  const [radiusKm, setRadiusKm] = React.useState<number>(DEFAULT_RADIUS_KM);
  const [focusedSalonId, setFocusedSalonId] = React.useState<string | null>(null);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  React.useEffect(() => {
    if (location.source === 'none' && !locating) {
      void detectLocation(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const center = React.useMemo(
    () =>
      location.lat != null && location.lng != null
        ? { lat: location.lat, lng: location.lng }
        : { lat: 23.2599, lng: 77.4126 },
    [location.lat, location.lng]
  );

  const nearbySalons = React.useMemo(() => {
    const cityLower = location.city.trim().toLowerCase();
    const withGps = allSalons
      .filter(
        (s) =>
          s.latitude != null &&
          s.longitude != null &&
          Number.isFinite(Number(s.latitude)) &&
          Number.isFinite(Number(s.longitude))
      )
      .map((s) => ({
        ...s,
        dist_km: calculateDistanceKm(center.lat, center.lng, Number(s.latitude), Number(s.longitude)),
      }))
      .filter((s) => (s.dist_km ?? 9999) <= radiusKm)
      .sort((a, b) => (a.dist_km ?? 9999) - (b.dist_km ?? 9999));

    if (withGps.length > 0 || !cityLower) {
      return withGps;
    }

    return allSalons.filter((s) => {
      const sCity = (s.city ?? '').trim().toLowerCase();
      return sCity && (sCity.includes(cityLower) || cityLower.includes(sCity));
    });
  }, [allSalons, center.lat, center.lng, radiusKm, location.city]);

  const handleSilentRefresh = async () => {
    setRefreshing(true);
    await refreshSalons(true);
    setRefreshing(false);
  };

  const handleBook = React.useCallback((s: Salon) => setBookingSalon(s), []);

  const locationDisplay =
    location.label || location.city || (locating ? 'Detecting your GPS location…' : 'Bhopal, MP (default)');

  return (
    <div className="bg-[var(--g-bg)] text-[var(--g-text)]">
      {/* Marquee Ribbon */}
      <div className="overflow-hidden border-b-[1.5px] border-[#0A0A0A] bg-[#FACC15] py-2 text-[#0A0A0A]">
        <div className="animate-marquee gap-8 text-[11px] font-extrabold uppercase tracking-widest">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((text, idx) => (
            <span key={idx} className="inline-flex items-center gap-2 whitespace-nowrap px-4">
              <Scissors className="h-3.5 w-3.5" /> {text}
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="g-card-lg mb-5 flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A] shadow-[2px_2px_0px_var(--g-shadow-primary-btn)]">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--g-text-muted)]">
                Live Nearby · Within {radiusKm} km
              </div>
              <div className="truncate text-sm font-bold text-[var(--g-text)]">{locationDisplay}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Radius pills update only markers & list in-place */}
            <div className="flex items-center gap-1 rounded-xl border-[1.5px] border-[var(--g-border)] bg-[var(--g-surface-alt)] p-1">
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRadiusKm(km)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer',
                    radiusKm === km
                      ? 'border border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]'
                      : 'text-[var(--g-text-muted)] hover:text-[var(--g-text)]'
                  )}
                >
                  {km} km
                </button>
              ))}
            </div>

            <Button type="button" variant="outline" size="sm" onClick={() => setLocationModalOpen(true)}>
              <MapPin className="h-4 w-4" />
              Change City
            </Button>
            <Button type="button" variant="primary" size="sm" loading={locating} onClick={() => void detectLocation(true)}>
              <Crosshair className="h-4 w-4" />
              Use My GPS
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Refresh salons"
              onClick={() => void handleSilentRefresh()}
            >
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <NearbyMap
              center={center}
              salons={nearbySalons}
              focusedSalonId={focusedSalonId}
              onSelectBook={handleBook}
            />
          </div>

          <div className="lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[var(--g-text)]">
                Closest Salons ({nearbySalons.length})
              </h2>
              <Badge variant="black">Auto-Loaded</Badge>
            </div>

            {salonsLoading && allSalons.length === 0 ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : nearbySalons.length === 0 ? (
              <EmptyState
                icon={<Navigation className="h-6 w-6" />}
                title={`No salons within ${radiusKm} km`}
                description="Increase the distance radius above or switch to another city to see available salons."
                action={
                  <Button type="button" variant="primary" size="sm" onClick={() => setLocationModalOpen(true)}>
                    Change City
                  </Button>
                }
              />
            ) : (
              <div className="max-h-[500px] space-y-3 overflow-y-auto pr-1 pb-1">
                {nearbySalons.map((salon) => {
                  const open = checkSalonOpen(salon);
                  const focused = focusedSalonId === salon.id;
                  return (
                    <div
                      key={salon.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setFocusedSalonId(salon.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setFocusedSalonId(salon.id);
                        }
                      }}
                      className={cn(
                        'flex gap-3 rounded-2xl p-3 cursor-pointer',
                        focused ? 'g-card-tint' : 'g-card g-card-interactive'
                      )}
                    >
                      <img
                        src={salon.image_url || DEFAULT_SALON_IMAGE}
                        alt={salon.name}
                        className="h-20 w-20 shrink-0 rounded-xl border-[1.5px] border-[var(--g-border)] object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm font-bold text-[var(--g-text)] truncate">
                              {salon.name}
                            </h3>
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--g-border)] bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-[#FACC15]">
                              <Star className="h-2.5 w-2.5 fill-[#FACC15]" />
                              {Number(salon.rating ?? 4.5).toFixed(1)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--g-text-muted)] truncate">
                            {salon.address}, {salon.city}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={open ? 'open' : 'closed'}>{open ? 'Open' : 'Closed'}</Badge>
                            {typeof salon.dist_km === 'number' && (
                              <span className="font-mono text-[11px] font-bold text-[var(--g-text)]">
                                {salon.dist_km.toFixed(1)} km
                              </span>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBookingSalon(salon);
                            }}
                          >
                            Book
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <BookingDrawer
        salon={bookingSalon}
        open={Boolean(bookingSalon)}
        onClose={() => setBookingSalon(null)}
      />
    </div>
  );
}
