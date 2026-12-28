'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Crosshair, MapPin, Navigation, Search, Star, Scissors } from 'lucide-react';
import type { Salon } from '@/types/database';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Card';
import { BookingDrawer } from '@/components/BookingDrawer';
import { calculateDistanceKm, checkSalonOpen, DEFAULT_SALON_IMAGE } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

const NearbyMap = dynamic(() => import('@/components/NearbyMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-[440px] w-full rounded-2xl sm:h-[540px]" />,
});

const MARQUEE_ITEMS = [
  'Instant Slot Confirmation',
  '20% Token Lock via UPI',
  'Zero Waiting Room Time',
  'Verified Local Salons & Stylists',
  'Live GPS Distance Sorting',
];

export default function NearbySearchPage() {
  const { toast } = useToast();
  const [center, setCenter] = React.useState<{ lat: number; lng: number }>({ lat: 23.2599, lng: 77.4126 });
  const [locationLabel, setLocationLabel] = React.useState('Bhopal, MP (default)');
  const [locating, setLocating] = React.useState(false);
  const [searching, setSearching] = React.useState(false);
  const [salons, setSalons] = React.useState<Salon[]>([]);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);

  const fetchNearby = React.useCallback(
    async (coords: { lat: number; lng: number }) => {
      if (!isSupabaseConfigured) return;
      setSearching(true);
      const { data, error } = await supabase.from('salons').select('*').eq('status', 'active');
      if (error) {
        toast('Error searching salons: ' + error.message, 'error');
        setSearching(false);
        return;
      }

      const list = ((data as Salon[]) ?? [])
        .filter((s) => s.latitude != null && s.longitude != null)
        .map((s) => ({
          ...s,
          dist_km: calculateDistanceKm(coords.lat, coords.lng, Number(s.latitude), Number(s.longitude)),
        }))
        .sort((a, b) => (a.dist_km ?? 9999) - (b.dist_km ?? 9999));

      setSalons(list);
      setSearching(false);
      toast(
        list.length > 0 ? `Found ${list.length} salon(s) near you` : 'No salons with GPS coordinates yet',
        list.length > 0 ? 'success' : 'info'
      );
    },
    [toast]
  );

  const detectLocation = React.useCallback(() => {
    if (!navigator.geolocation) {
      toast('Geolocation is not supported on this device', 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(coords);
        setLocationLabel(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&zoom=12`
          );
          const geo = await res.json();
          if (geo?.display_name) {
            setLocationLabel(geo.display_name.split(',').slice(0, 3).join(', '));
          }
        } catch {
          // Keep coordinate label
        }
        setLocating(false);
        toast('Location updated!', 'success');
        fetchNearby(coords);
      },
      () => {
        setLocating(false);
        toast('Location denied. Showing default area (Bhopal, MP).', 'info');
        fetchNearby(center);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [center, fetchNearby, toast]);

  React.useEffect(() => {
    fetchNearby(center);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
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
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border-[1.5px] border-[#0A0A0A] bg-white p-4 shadow-[3px_3px_0px_#0A0A0A] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#0A0A0A] bg-[#FACC15] text-[#0A0A0A]">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
                Searching Around
              </div>
              <div className="truncate text-sm font-bold text-[#0A0A0A]">{locationLabel}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" loading={locating} onClick={detectLocation}>
              <Crosshair className="h-4 w-4" />
              Use My GPS
            </Button>
            <Button variant="primary" size="sm" loading={searching} onClick={() => fetchNearby(center)}>
              <Search className="h-4 w-4" />
              Search Nearby
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <NearbyMap center={center} salons={salons} onSelectBook={setBookingSalon} />
          </div>

          <div className="lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0A0A0A]">
                Closest Salons ({salons.length})
              </h2>
              <Badge variant="black">Sorted by Distance</Badge>
            </div>

            {searching ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : salons.length === 0 ? (
              <EmptyState
                icon={<Navigation className="h-6 w-6" />}
                title="No GPS salons yet"
                description="Salons registered with latitude & longitude coordinates will appear on this map automatically."
              />
            ) : (
              <div className="max-h-[500px] space-y-3 overflow-y-auto pr-1">
                {salons.map((salon) => {
                  const open = checkSalonOpen(salon);
                  return (
                    <div
                      key={salon.id}
                      className="flex gap-3 rounded-2xl border-[1.5px] border-[#0A0A0A] bg-white p-3 shadow-[2.5px_2.5px_0px_#0A0A0A]"
                    >
                      <img
                        src={salon.image_url || DEFAULT_SALON_IMAGE}
                        alt={salon.name}
                        className="h-20 w-20 shrink-0 rounded-xl border border-[#0A0A0A] object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm font-bold text-[#0A0A0A] truncate">
                              {salon.name}
                            </h3>
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-[#FACC15]">
                              <Star className="h-2.5 w-2.5 fill-[#FACC15]" />
                              {Number(salon.rating ?? 4.5).toFixed(1)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#525252] truncate">
                            {salon.address}, {salon.city}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={open ? 'open' : 'closed'}>{open ? 'Open' : 'Closed'}</Badge>
                            {typeof salon.dist_km === 'number' && (
                              <span className="font-mono text-[11px] font-bold text-[#0A0A0A]">
                                {salon.dist_km.toFixed(1)} km
                              </span>
                            )}
                          </div>
                          <Button variant="primary" size="sm" onClick={() => setBookingSalon(salon)}>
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
