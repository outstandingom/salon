import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { isFcmConfigured, sendFcmToTokens } from '@/lib/fcm';

const SendPushSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(400),
  route: z.string().trim().max(120).optional(),
  target_user_id: z.string().uuid().optional(),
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
    parsed = SendPushSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid payload' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  const userClient = createServerSupabase(accessToken);
  const {
    data: { user: authUser },
    error: authError,
  } = await userClient.auth.getUser(accessToken);
  if (authError || !authUser) {
    return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
  }

  const { data: caller, error: callerErr } = await userClient
    .from('users')
    .select('id, role')
    .eq('auth_uid', authUser.id)
    .single();
  if (callerErr || !caller) {
    return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
  }

  // Regular users can send test notifications to their own devices.
  // Cross-user sends use the server role only if the caller is the recipient or an admin.
  const targetUserId = parsed.target_user_id ?? caller.id;
  if (targetUserId !== caller.id && caller.role !== 'admin') {
    return NextResponse.json(
      { error: 'Only admins can push directly to another user via this endpoint.' },
      { status: 403 }
    );
  }

  const reader = caller.role === 'admin' ? createServerSupabase() : userClient;
  const { data: rows, error: tokErr } = await reader
    .from('device_tokens')
    .select('token')
    .eq('user_id', targetUserId);
  if (tokErr) {
    return NextResponse.json({ error: tokErr.message }, { status: 500 });
  }

  const tokens = (rows ?? []).map((r) => String(r.token));
  if (!isFcmConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        tokensFound: tokens.length,
        error: 'Set FIREBASE_SERVICE_ACCOUNT_JSON in Vercel/env to send FCM push notifications.',
      },
      { status: 503 }
    );
  }

  const result = await sendFcmToTokens(tokens, {
    title: parsed.title,
    body: parsed.body,
    route: parsed.route ?? '/bookings',
  });

  return NextResponse.json({ ok: true, tokensFound: tokens.length, ...result });
}
