import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { isFcmConfigured, sendFcmToTokens } from '@/lib/fcm';

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ ok: false, skipped: true }, { status: 200 });
  }

  const authHeader = req.headers.get('authorization');
  const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!accessToken) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const userClient = createServerSupabase(accessToken);
  const {
    data: { user: authUser },
    error: authError,
  } = await userClient.auth.getUser(accessToken);
  if (authError || !authUser) {
    return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
  }

  const { data: profile } = await userClient
    .from('users')
    .select('id, full_name, role, account_type')
    .eq('auth_uid', authUser.id)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ ok: false, skipped: true }, { status: 200 });
  }

  if (!isFcmConfigured()) {
    return NextResponse.json({ ok: false, skipped: true, reason: 'FCM server key not configured' });
  }

  const { data: tokenRows } = await userClient
    .from('device_tokens')
    .select('token')
    .eq('user_id', profile.id);
  const tokens = (tokenRows ?? []).map((r) => String(r.token));
  if (tokens.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, tokensFound: 0 });
  }

  const isSalon = profile.role === 'partner' || profile.account_type === 'merchant' || profile.account_type === 'salon_owner';
  const result = await sendFcmToTokens(tokens, {
    title: isSalon ? `Salon Studio Active · Gloomi` : `Welcome back, ${profile.full_name}!`,
    body: isSalon
      ? `You're logged in to manage bookings & slots. Push alerts are live!`
      : `You're signed in to Gloomi. Ready to book your next look?`,
    route: isSalon ? '/bookings' : '/',
  });

  return NextResponse.json({ ok: true, tokensFound: tokens.length, ...result });
}
