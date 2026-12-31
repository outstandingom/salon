import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';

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
    .select('id, status')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ booking: data });
}
