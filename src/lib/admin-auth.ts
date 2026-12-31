import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';

export interface AdminAuthResult {
  client: SupabaseClient;
  adminId: string;
  adminEmail: string;
}

export async function requireAdmin(
  req: NextRequest
): Promise<{ ok: true; ctx: AdminAuthResult } | { ok: false; res: NextResponse }> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      res: NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 }),
    };
  }

  const authHeader = req.headers.get('authorization');
  const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!accessToken) {
    return {
      ok: false,
      res: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }

  const userClient = createServerSupabase(accessToken);
  const {
    data: { user: authUser },
    error: authError,
  } = await userClient.auth.getUser(accessToken);

  if (authError || !authUser) {
    return {
      ok: false,
      res: NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 }),
    };
  }

  const { data: profile, error: profileErr } = await userClient
    .from('users')
    .select('id, email, role')
    .eq('auth_uid', authUser.id)
    .single();

  if (profileErr || !profile) {
    return {
      ok: false,
      res: NextResponse.json({ error: 'User profile not found.' }, { status: 404 }),
    };
  }

  if (profile.role !== 'admin') {
    return {
      ok: false,
      res: NextResponse.json({ error: 'Admin access required.' }, { status: 403 }),
    };
  }

  // Prefer service role client when configured; otherwise use the caller's token (covered by is_admin() RLS).
  const dbClient = process.env.SUPABASE_SERVICE_ROLE_KEY ? createServerSupabase() : userClient;

  return {
    ok: true,
    ctx: {
      client: dbClient,
      adminId: profile.id,
      adminEmail: profile.email,
    },
  };
}
