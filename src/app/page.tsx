'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search, MapPin, Scissors, Store, SlidersHorizontal, Sparkles, Clock } from 'lucide-react';
import type { Salon } from '@/types/database';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { SalonCard } from '@/components/SalonCard';
import { SalonDetailsModal } from '@/components/SalonDetailsModal';
import { BookingDrawer } from '@/components/BookingDrawer';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Card';
import { checkSalonOpen, cn } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';

type FilterMode = 'all' | 'open' | 'top';

export default function DiscoverPage() {
  const { toast } = useToast();
  const [salons, setSalons] = React.useState<Salon[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<FilterMode>('all');
  const [selectedCity, setSelectedCity] = React.useState('all');

  const [detailSalon, setDetailSalon] = React.useState<Salon | null>(null);
  const [bookingSalon, setBookingSalon] = React.useState<Salon | null>(null);

  const loadSalons = React.useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('salons')
      .select('*')
      .eq('status', 'active')
      .order('rating', { ascending: false });

    if (error) {
      toast('Failed to load salons: ' + error.message, 'error');
    } else {
      setSalons((data as Salon[]) ?? []);
    }
    setLoading(false);
  }, [toast]);

  React.useEffect(() => {
    loadSalons();
  }, [loadSalons]);

  const cities = React.useMemo(() => {
    const set = new Set<string>();
    salons.forEach((s) => {
      if (s.city) set.add(s.city);
    });
    return Array.from(set).sort();
  }, [salons]);

  const filteredSalons = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return salons.filter((s) => {
      if (selectedCity !== 'all' && s.city.toLowerCase() !== selectedCity.toLowerCase()) return false;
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
  }, [salons, query, filter, selectedCity]);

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
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#FACC15] bg-[#FACC15]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FACC15]">
                <Sparkles className="h-3.5 w-3.5" />
                Zero Wait · Instant Slot Booking
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl leading-[1.08]">
                Sharp cuts, <span className="text-[#FACC15]">right on time.</span>
              </h1>
              <p className="mt-3 max-w-xl text-sm text-neutral-300 sm:text-base">
                Browse verified salons near you, compare barbers &amp; prices, lock your slot with a 20% UPI token, and skip the waiting chair.
              </p>

              {/* Search Bar */}
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0A0A0A]" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search salon name, area, or city..."
                    className="h-12 w-full rounded-xl border-2 border-[#FACC15] bg-white pl-10 pr-4 text-sm font-semibold text-[#0A0A0A] placeholder:text-[#737373] focus:outline-none"
                  />
                </div>
                <Link href="/search" className="shrink-0">
                  <Button variant="primary" size="lg" className="w-full sm:w-auto">
                    <MapPin className="h-4 w-4" />
                    Nearby Map
                  </Button>
                </Link>
              </div>
            </div>

            {/* Quick Stat Strip */}
            <div className="grid grid-cols-3 gap-3 lg:col-span-4 lg:grid-cols-1">
              <div className="rounded-2xl border border-[#FACC15]/40 bg-[#141414] p-4">
                <div className="font-mono text-2xl font-bold text-[#FACC15]">{salons.length}</div>
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Active Salons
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

      {/* Filter Bar + Grid */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#525252]">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filter:
            </span>
            {(
              [
                { id: 'all', label: 'All Salons' },
                { id: 'open', label: 'Open Now', icon: Clock },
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

            {cities.length > 0 && (
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                aria-label="Filter by city"
                className="h-8 rounded-full border-[1.5px] border-[#0A0A0A]/25 bg-white px-3 text-xs font-bold text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              >
                <option value="all">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="text-xs font-bold text-[#525252]">
            Showing <span className="text-[#0A0A0A]">{filteredSalons.length}</span> salon(s)
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-80 w-full rounded-2xl" />
            ))}
          </div>
        ) : filteredSalons.length === 0 ? (
          <EmptyState
            icon={<Scissors className="h-6 w-6" />}
            title={salons.length === 0 ? 'No salons registered yet' : 'No matching salons found'}
            description={
              salons.length === 0
                ? 'Be the first salon owner on SevaOnTime! Connect Supabase, register a Salon / Merchant account, and publish your studio.'
                : 'Try clearing your search term, changing the city, or turning off the Open Now filter.'
            }
            action={
              salons.length === 0 ? (
                <Link href="/register?type=merchant">
                  <Button variant="primary">
                    <Store className="h-4 w-4" />
                    Register Your Salon
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                    setSelectedCity('all');
                  }}
                >
                  Reset Filters
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSalons.map((salon) => (
              <SalonCard
                key={salon.id}
                salon={salon}
                onDetails={setDetailSalon}
                onBook={setBookingSalon}
              />
            ))}
          </div>
        )}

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
            <Button variant="dark" size="lg">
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
