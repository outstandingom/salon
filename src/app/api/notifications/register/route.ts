import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';

const RegisterTokenSchema = z.object({
  token: z.string().trim().min(20).max(512),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
  device_label: z.string().trim().max(120).optional(),
});

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const authHeader = req.headers.get('authorization');
  const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!accessToken) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  let parsed;
  try {
    parsed = RegisterTokenSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid payload' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  const supabase = createServerSupabase(accessToken);
  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser(accessToken);
  if (authError || !authUser) {
    return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
  }

  const { data: appUser, error: userErr } = await supabase
    .from('users')
    .select('id')
    .eq('auth_uid', authUser.id)
    .single();
  if (userErr || !appUser) {
    return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
  }

  const { error: upsertErr } = await supabase.from('device_tokens').upsert(
    {
      user_id: appUser.id,
      token: parsed.token,
      platform: parsed.platform,
      device_label: parsed.device_label ?? 'SevaOnTime Android',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'token' }
  );

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, registered: true });
}
