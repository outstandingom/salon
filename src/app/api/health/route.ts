import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'sevaontime-app',
    runtime: 'nodejs',
    supabaseConfigured: isSupabaseConfigured,
    timestamp: new Date().toISOString(),
  });
}
