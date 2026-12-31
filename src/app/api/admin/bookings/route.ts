import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { isFcmConfigured, sendFcmToTokens } from '@/lib/fcm';
import { formatTime } from '@/lib/utils';

const UpdateBookingSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['pending', 'pending_payment', 'confirmed', 'completed', 'cancelled']),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  let parsed;
  try {
    parsed = UpdateBookingSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid input' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  const { data, error } = await auth.ctx.client
    .from('bookings')
    .update({ status: parsed.status, updated_at: new Date().toISOString() })
    .eq('id', parsed.id)
    .select('id, status, customer_id, booking_date, booking_time, salons(name)')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (isFcmConfigured() && data?.customer_id) {
    try {
      const { data: rows } = await auth.ctx.client
        .from('device_tokens')
        .select('token')
        .eq('user_id', data.customer_id);
      const tokens = (rows ?? []).map((r) => String(r.token));
      if (tokens.length > 0) {
        const salonObj = Array.isArray(data.salons) ? data.salons[0] : data.salons;
        const salonName = salonObj?.name || 'Gloomi Salon';
        const title =
          parsed.status === 'confirmed'
            ? `Booking Accepted! · ${salonName}`
            : `Booking ${parsed.status.toUpperCase()} · ${salonName}`;
        await sendFcmToTokens(tokens, {
          title,
          body: `Your slot for ${data.booking_date} at ${formatTime(data.booking_time)} is now ${parsed.status}.`,
          route: '/bookings',
          data: { booking_id: data.id, status: parsed.status },
        });
      }
    } catch {
      // Non-blocking
    }
  }

  return NextResponse.json({ booking: { id: data.id, status: data.status } });
}
