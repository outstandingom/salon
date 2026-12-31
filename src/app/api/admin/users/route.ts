import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';

const UpdateUserRoleSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(['customer', 'partner', 'admin']),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  let parsed;
  try {
    parsed = UpdateUserRoleSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid input' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  if (parsed.id === auth.ctx.adminId && parsed.role !== 'admin') {
    return NextResponse.json({ error: 'You cannot remove your own admin role.' }, { status: 400 });
  }

  const accountType =
    parsed.role === 'admin' ? 'admin' : parsed.role === 'partner' ? 'merchant' : 'customer';

  const { data, error } = await auth.ctx.client
    .from('users')
    .update({ role: parsed.role, account_type: accountType, updated_at: new Date().toISOString() })
    .eq('id', parsed.id)
    .select('id, full_name, email, role, account_type')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ user: data });
}
