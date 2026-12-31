import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { MAX_SERVICES_PER_BOOKING, TOKEN_PERCENTAGE, formatINR } from '@/lib/utils';
import { sendFcmToTokens, isFcmConfigured } from '@/lib/fcm';

const BookingInputSchema = z.object({
  salon_id: z.string().uuid(),
  barber_id: z.string().uuid().nullable().optional(),
  service_ids: z.array(z.string().uuid()).min(1).max(MAX_SERVICES_PER_BOOKING),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  booking_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  token_utr: z.string().trim().min(8).max(22),
  special_instructions: z.string().max(500).nullable().optional(),
});

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const authHeader = req.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return NextResponse.json({ error: 'Authentication required. Please login first.' }, { status: 401 });
  }

  let parsed;
  try {
    const body = await req.json();
    parsed = BookingInputSchema.parse(body);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid booking input' : 'Invalid JSON payload' },
      { status: 400 }
    );
  }

  const supabase = createServerSupabase(token);

  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser(token);
  if (authError || !authUser) {
    return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
  }

  const { data: appUser, error: userErr } = await supabase
    .from('users')
    .select('id, full_name, phone, email')
    .eq('auth_uid', authUser.id)
    .single();
  if (userErr || !appUser) {
    return NextResponse.json({ error: 'User profile not found. Please run supabase/schema.sql.' }, { status: 404 });
  }

  const { data: salon, error: salonErr } = await supabase
    .from('salons')
    .select('id, name, user_id, upi_id, status')
    .eq('id', parsed.salon_id)
    .single();
  if (salonErr || !salon) {
    return NextResponse.json({ error: 'Salon not found.' }, { status: 404 });
  }

  // Authoritative server-side price & duration lookup (prevents client tampering)
  const { data: services, error: svcErr } = await supabase
    .from('salon_services')
    .select('id, service_name, price, estimated_time_minutes')
    .eq('salon_id', parsed.salon_id)
    .in('id', parsed.service_ids);

  if (svcErr || !services || services.length === 0) {
    return NextResponse.json({ error: 'Selected services were not found for this salon.' }, { status: 400 });
  }

  const totalAmount = services.reduce((sum, s) => sum + Number(s.price), 0);
  const totalDuration = services.reduce((sum, s) => sum + Number(s.estimated_time_minutes), 0) || 30;
  const tokenAmount = Math.round(totalAmount * TOKEN_PERCENTAGE * 100) / 100;

  const { data: booking, error: bookingErr } = await supabase
    .from('bookings')
    .insert({
      salon_id: salon.id,
      barber_id: parsed.barber_id ?? null,
      customer_id: appUser.id,
      booking_date: parsed.booking_date,
      booking_time: parsed.booking_time.length === 5 ? `${parsed.booking_time}:00` : parsed.booking_time,
      total_amount: totalAmount,
      token_amount: tokenAmount,
      token_utr: parsed.token_utr,
      total_duration_minutes: totalDuration,
      status: 'pending',
      customer_name: appUser.full_name,
      customer_phone: appUser.phone || 'Not provided',
      customer_email: appUser.email || authUser.email || null,
      special_instructions: parsed.special_instructions ?? null,
      salon_upi_id: salon.upi_id ?? null,
    })
    .select('*')
    .single();

  if (bookingErr || !booking) {
    return NextResponse.json({ error: bookingErr?.message || 'Failed to create booking.' }, { status: 500 });
  }

  const { error: joinErr } = await supabase.from('booking_services').insert(
    services.map((s) => ({
      booking_id: booking.id,
      service_id: s.id,
      service_name_snapshot: s.service_name,
      quantity: 1,
      price: s.price,
    }))
  );

  if (joinErr) {
    return NextResponse.json({ error: joinErr.message }, { status: 500 });
  }

  // Best-effort FCM push notification to the salon owner (when service role + Firebase key are configured)
  if (isFcmConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const adminClient = createServerSupabase();
      const { data: tokenRows } = await adminClient
        .from('device_tokens')
        .select('token')
        .eq('user_id', salon.user_id);
      const tokens = (tokenRows ?? []).map((r) => String(r.token));
      if (tokens.length > 0) {
        await sendFcmToTokens(tokens, {
          title: `New Slot Request · ${salon.name}`,
          body: `${appUser.full_name} requested ${parsed.booking_date} at ${parsed.booking_time} (${formatINR(totalAmount)})`,
          route: '/bookings',
          data: { booking_id: booking.id },
        });
      }
    } catch {
      // Never fail booking creation if push delivery has a transient error
    }
  }

  return NextResponse.json({ booking, totalAmount, tokenAmount }, { status: 201 });
}
