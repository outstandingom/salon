'use client';

import * as React from 'react';
import { Crosshair, MapPin, Search, Check } from 'lucide-react';
import type { Salon } from '@/types/database';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';

export interface UserLocation {
  lat: number | null;
  lng: number | null;
  city: string;
  label: string;
  source: 'gps' | 'manual' | 'none';
}

export const DEFAULT_RADIUS_KM = 50;

const STORAGE_KEY = 'gloomi_user_location_v1';

const EMPTY_LOCATION: UserLocation = {
  lat: null,
  lng: null,
  city: '',
  label: '',
  source: 'none',
};

interface LocationContextValue {
  location: UserLocation;
  locating: boolean;
  locationModalOpen: boolean;
  setLocationModalOpen: (open: boolean) => void;
  detectLocation: (showFeedback?: boolean) => Promise<void>;
  setManualCity: (city: string) => void;
  allSalons: Salon[];
  salonsLoading: boolean;
  refreshSalons: (silent?: boolean) => Promise<void>;
  availableCities: string[];
}

const LocationContext = React.createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [location, setLocation] = React.useState<UserLocation>(EMPTY_LOCATION);
  const [locating, setLocating] = React.useState(false);
  const [locationModalOpen, setLocationModalOpen] = React.useState(false);
  const [cityInput, setCityInput] = React.useState('');

  const [allSalons, setAllSalons] = React.useState<Salon[]>([]);
  const [salonsLoading, setSalonsLoading] = React.useState(true);
  const hasLoadedSalonsRef = React.useRef(false);
  const autoDetectRanRef = React.useRef(false);

  const persistLocation = React.useCallback((next: UserLocation) => {
    setLocation(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors (private mode / quota)
      }
    }
  }, []);

  const refreshSalons = React.useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured) {
        setSalonsLoading(false);
        return;
      }
      if (!silent || !hasLoadedSalonsRef.current) {
        setSalonsLoading(true);
      }
      const { data, error } = await supabase
        .from('salons')
        .select('*')
        .eq('status', 'active')
        .order('rating', { ascending: false });

      if (error) {
        if (!silent) toast('Failed to load salons: ' + error.message, 'error');
      } else {
        setAllSalons((data as Salon[]) ?? []);
        hasLoadedSalonsRef.current = true;
      }
      setSalonsLoading(false);
    },
    [toast]
  );

  const availableCities = React.useMemo(() => {
    const map = new Map<string, string>();
    allSalons.forEach((s) => {
      const cleaned = s.city?.trim();
      if (cleaned) {
        const key = cleaned.toLowerCase();
        if (!map.has(key)) map.set(key, cleaned);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [allSalons]);

  const detectLocation = React.useCallback(
    async (showFeedback = false) => {
      if (typeof window === 'undefined' || !navigator.geolocation) {
        if (showFeedback) toast('Geolocation is not supported on this device.', 'error');
        return;
      }

      setLocating(true);
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            let city = '';
            let state = '';
            let label = `${lat.toFixed(3)}, ${lng.toFixed(3)}`;

            const controller = new AbortController();
            const timer = window.setTimeout(() => controller.abort(), 5000);
            try {
              const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
                { signal: controller.signal }
              );
              if (res.ok) {
                const geo = (await res.json()) as {
                  address?: {
                    city?: string;
                    town?: string;
                    village?: string;
                    suburb?: string;
                    state_district?: string;
                    county?: string;
                    state?: string;
                  };
                };
                const addr = geo.address;
                city =
                  addr?.city ||
                  addr?.town ||
                  addr?.village ||
                  addr?.suburb ||
                  addr?.state_district ||
                  addr?.county ||
                  '';
                state = addr?.state || '';
                label = city && state ? `${city}, ${state}` : city || label;
              }
            } catch {
              // Fallback to coordinate label when reverse geocoding times out or fails
            } finally {
              window.clearTimeout(timer);
            }

            persistLocation({
              lat,
              lng,
              city: city || 'Nearby',
              label,
              source: 'gps',
            });
            setLocating(false);
            if (showFeedback) {
              toast(`Location set to ${city || label}`, 'success');
              setLocationModalOpen(false);
            }
            resolve();
          },
          () => {
            setLocating(false);
            if (showFeedback) {
              toast('Location permission denied. Please choose your city manually.', 'info');
            }
            resolve();
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
      });
    },
    [persistLocation, toast]
  );

  const setManualCity = React.useCallback(
    (cityName: string) => {
      const cleaned = cityName.trim();
      if (!cleaned) return;

      const lower = cleaned.toLowerCase();
      const matchingCoords = allSalons.filter(
        (s) =>
          s.city &&
          s.city.trim().toLowerCase() === lower &&
          s.latitude != null &&
          s.longitude != null &&
          Number.isFinite(Number(s.latitude)) &&
          Number.isFinite(Number(s.longitude))
      );

      let avgLat: number | null = null;
      let avgLng: number | null = null;
      if (matchingCoords.length > 0) {
        avgLat =
          matchingCoords.reduce((sum, s) => sum + Number(s.latitude), 0) / matchingCoords.length;
        avgLng =
          matchingCoords.reduce((sum, s) => sum + Number(s.longitude), 0) / matchingCoords.length;
      }

      persistLocation({
        lat: avgLat,
        lng: avgLng,
        city: cleaned,
        label: cleaned,
        source: 'manual',
      });
      setCityInput('');
      setLocationModalOpen(false);
      toast(`Showing salons in ${cleaned}`, 'success');
    },
    [allSalons, persistLocation, toast]
  );

  // Load cached salons once on mount
  React.useEffect(() => {
    refreshSalons(false);
  }, [refreshSalons]);

  // Hydrate saved location from localStorage (client-only) or auto-detect GPS once
  React.useEffect(() => {
    if (autoDetectRanRef.current) return;
    autoDetectRanRef.current = true;

    let restored = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserLocation>;
        if (parsed && (parsed.source === 'gps' || parsed.source === 'manual') && parsed.city) {
          setLocation({
            lat: typeof parsed.lat === 'number' ? parsed.lat : null,
            lng: typeof parsed.lng === 'number' ? parsed.lng : null,
            city: parsed.city,
            label: parsed.label || parsed.city,
            source: parsed.source,
          });
          restored = true;
        }
      }
    } catch {
      // Ignore malformed stored location
    }

    if (!restored) {
      void detectLocation(false);
    }
  }, [detectLocation]);

  const handleCitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityInput.trim()) return;
    setManualCity(cityInput);
  };

  return (
    <LocationContext.Provider
      value={{
        location,
        locating,
        locationModalOpen,
        setLocationModalOpen,
        detectLocation,
        setManualCity,
        allSalons,
        salonsLoading,
        refreshSalons,
        availableCities,
      }}
    >
      {children}

      <Modal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title="Choose Your Location"
        subtitle={`Showing viral & nearby salons within ${DEFAULT_RADIUS_KM} km of your selected area`}
        theme="dark"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <Button
            type="button"
            variant="primary"
            fullWidth
            loading={locating}
            onClick={() => void detectLocation(true)}
          >
            <Crosshair className="h-4 w-4" />
            Detect My Current GPS Location
          </Button>

          {location.source !== 'none' && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F5C400]/45 bg-[#F5C400]/10 px-4 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#22C55E]" aria-hidden="true" />
                <span className="font-bold text-white truncate">
                  Active: {location.label || location.city}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-[#F5C400] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B0B0C]">
                {location.source === 'gps' ? 'GPS' : 'City'}
              </span>
            </div>
          )}

          <form onSubmit={handleCitySubmit} className="space-y-2">
            <Label htmlFor="manual-city-input">Or enter your city</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <Input
                  id="manual-city-input"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="e.g. Bhopal, Indore, Delhi..."
                  className="pl-10"
                />
              </div>
              <Button type="submit" variant="yellow-outline" disabled={!cityInput.trim()}>
                Set
              </Button>
            </div>
          </form>

          {availableCities.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">
                Available Salon Cities
              </div>
              <div className="flex flex-wrap gap-2">
                {availableCities.map((city) => {
                  const active = location.city.toLowerCase() === city.toLowerCase();
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setManualCity(city)}
                      className={cn(
                        'gloomi-interactive inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold cursor-pointer',
                        active
                          ? 'border-[#F5C400] bg-[#F5C400] text-[#0B0B0C] shadow-[0_0_16px_rgba(245,196,0,0.25)]'
                          : 'border-[#27272A] bg-[#0B0B0C] text-[#9CA3AF] hover:border-[#F5C400]/60 hover:text-white'
                      )}
                    >
                      {active && <Check className="h-3 w-3" strokeWidth={3} />}
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = React.useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used within LocationProvider');
  return ctx;
}
