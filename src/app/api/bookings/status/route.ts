import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { isFcmConfigured, sendFcmToTokens } from '@/lib/fcm';
import { formatTime } from '@/lib/utils';

const UpdateStatusSchema = z.object({
  booking_id: z.string().uuid(),
  status: z.enum(['pending', 'pending_payment', 'confirmed', 'completed', 'cancelled']),
});

export async function PATCH(req: NextRequest) {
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
    parsed = UpdateStatusSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid input' : 'Invalid JSON' },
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
    .select('id, role, full_name')
    .eq('auth_uid', authUser.id)
    .single();
  if (callerErr || !caller) {
    return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
  }

  // Load booking + owning salon
  const { data: booking, error: bErr } = await userClient
    .from('bookings')
    .select('id, status, customer_id, customer_name, salon_id, booking_date, booking_time, salons(id, name, user_id)')
    .eq('id', parsed.booking_id)
    .single();
  if (bErr || !booking) {
    return NextResponse.json({ error: 'Booking not found or access denied.' }, { status: 404 });
  }

  const salonInfo = Array.isArray(booking.salons) ? booking.salons[0] : booking.salons;
  const isOwner = Boolean(salonInfo && salonInfo.user_id === caller.id);
  const isCustomer = booking.customer_id === caller.id;
  const isAdmin = caller.role === 'admin';

  if (!isOwner && !isCustomer && !isAdmin) {
    return NextResponse.json({ error: 'Not authorized to update this booking.' }, { status: 403 });
  }
  if (isCustomer && !isOwner && !isAdmin && parsed.status !== 'cancelled') {
    return NextResponse.json({ error: 'Customers can only cancel their own bookings.' }, { status: 403 });
  }

  const { data: updated, error: updErr } = await userClient
    .from('bookings')
    .update({ status: parsed.status, updated_at: new Date().toISOString() })
    .eq('id', booking.id)
    .select('id, status')
    .single();

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  // Best-effort FCM push notification to the opposite party
  let pushSent = 0;
  if (isFcmConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const adminClient = createServerSupabase();
      const salonName = salonInfo?.name || 'your salon';
      const slotLabel = `${booking.booking_date} at ${formatTime(booking.booking_time)}`;

      let recipientUserId: string | null = null;
      let title = '';
      let body = '';

      if (isCustomer && !isOwner && parsed.status === 'cancelled' && salonInfo?.user_id) {
        recipientUserId = salonInfo.user_id;
        title = `Booking Cancelled · ${salonName}`;
        body = `${booking.customer_name} cancelled their slot for ${slotLabel}.`;
      } else if (isOwner || isAdmin) {
        recipientUserId = booking.customer_id;
        if (parsed.status === 'confirmed') {
          title = `Booking Accepted! · ${salonName}`;
          body = `Your appointment for ${slotLabel} is confirmed. See you on time!`;
        } else if (parsed.status === 'completed') {
          title = `Visit Completed · ${salonName}`;
          body = `Thanks for visiting ${salonName} with Gloomi! Hope you loved your look.`;
        } else if (parsed.status === 'cancelled') {
          title = `Booking Cancelled · ${salonName}`;
          body = `Your appointment for ${slotLabel} was cancelled by the salon.`;
        } else {
          title = `Booking Update · ${salonName}`;
          body = `Your appointment status changed to ${parsed.status.toUpperCase()}.`;
        }
      }

      if (recipientUserId) {
        const { data: tokenRows } = await adminClient
          .from('device_tokens')
          .select('token')
          .eq('user_id', recipientUserId);
        const tokens = (tokenRows ?? []).map((r) => String(r.token));
        if (tokens.length > 0) {
          const pushRes = await sendFcmToTokens(tokens, {
            title,
            body,
            route: '/bookings',
            data: { booking_id: booking.id, status: parsed.status },
          });
          pushSent = pushRes.sent;
        }
      }
    } catch {
      // Never fail status updates due to transient push error
    }
  }

  return NextResponse.json({ booking: updated, pushSent });
}
