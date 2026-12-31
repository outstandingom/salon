import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { isFcmConfigured } from '@/lib/fcm';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  const { client } = auth.ctx;

  const [usersRes, salonsRes, bookingsRes, tokensRes] = await Promise.all([
    client.from('users').select('id, auth_uid, full_name, email, phone, role, account_type, created_at').order('created_at', { ascending: false }),
    client.from('salons').select('*').order('created_at', { ascending: false }),
    client
      .from('bookings')
      .select(
        `
        id, salon_id, barber_id, customer_id, booking_date, booking_time,
        total_amount, token_amount, token_utr, total_duration_minutes, status,
        customer_name, customer_phone, customer_email, created_at,
        salons(id, name, city),
        barbers(id, name)
      `
      )
      .order('created_at', { ascending: false })
      .limit(200),
    client.from('device_tokens').select('id, user_id, platform, device_label, updated_at'),
  ]);

  if (usersRes.error || salonsRes.error || bookingsRes.error) {
    return NextResponse.json(
      {
        error:
          usersRes.error?.message ||
          salonsRes.error?.message ||
          bookingsRes.error?.message ||
          'Failed to load admin data. Ensure Section 9 (is_admin() policies) of supabase/schema.sql has been run.',
      },
      { status: 500 }
    );
  }

  const users = usersRes.data ?? [];
  const salons = salonsRes.data ?? [];
  const bookings = bookingsRes.data ?? [];
  const tokens = tokensRes.error ? [] : (tokensRes.data ?? []);

  const grossRevenue = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + Number(b.total_amount ?? 0), 0);
  const pendingSalons = salons.filter((s) => s.status === 'pending').length;
  const activeSalons = salons.filter((s) => s.status === 'active').length;
  const pendingBookings = bookings.filter((b) => ['pending', 'pending_payment'].includes(b.status)).length;

  return NextResponse.json({
    stats: {
      totalUsers: users.length,
      totalSalons: salons.length,
      activeSalons,
      pendingSalons,
      totalBookings: bookings.length,
      pendingBookings,
      grossRevenue,
      pushDevices: tokens.length,
      fcmConfigured: isFcmConfigured(),
    },
    users,
    salons,
    bookings,
    tokens,
  });
}
