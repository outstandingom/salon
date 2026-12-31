import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';

const UpdateSalonSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['pending', 'active', 'suspended', 'inactive']),
});

const DeleteSalonSchema = z.object({
  id: z.string().uuid(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  let parsed;
  try {
    parsed = UpdateSalonSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid input' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  const { data, error } = await auth.ctx.client
    .from('salons')
    .update({ status: parsed.status, updated_at: new Date().toISOString() })
    .eq('id', parsed.id)
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ salon: data });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  let parsed;
  try {
    parsed = DeleteSalonSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid input' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  const { error } = await auth.ctx.client.from('salons').delete().eq('id', parsed.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
