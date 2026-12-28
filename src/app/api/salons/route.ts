import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { calculateDistanceKm, checkSalonOpen } from '@/lib/utils';
import type { Salon } from '@/types/database';

export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured on the server.' }, { status: 503 });
  }

  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') ?? '').trim().toLowerCase();
  const openOnly = sp.get('openNow') === 'true';
  const lat = sp.get('lat') ? Number(sp.get('lat')) : null;
  const lng = sp.get('lng') ? Number(sp.get('lng')) : null;

  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from('salons')
    .select('*')
    .eq('status', 'active')
    .order('rating', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let salons = ((data as Salon[]) ?? []).filter((s) => {
    if (openOnly && !checkSalonOpen(s)) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q)
    );
  });

  if (lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)) {
    salons = salons
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => ({
        ...s,
        dist_km: calculateDistanceKm(lat, lng, Number(s.latitude), Number(s.longitude)),
      }))
      .sort((a, b) => (a.dist_km ?? 9999) - (b.dist_km ?? 9999));
  }

  return NextResponse.json({ salons, count: salons.length });
}
