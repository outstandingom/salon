import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin-auth';
import { isFcmConfigured, sendFcmToTokens } from '@/lib/fcm';

const AdminNotifySchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(400),
  route: z.string().trim().max(120).optional(),
  target_user_id: z.string().uuid().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.res;

  let parsed;
  try {
    parsed = AdminNotifySchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0]?.message ?? 'Invalid input' : 'Invalid JSON' },
      { status: 400 }
    );
  }

  let query = auth.ctx.client.from('device_tokens').select('token');
  if (parsed.target_user_id) {
    query = query.eq('user_id', parsed.target_user_id);
  }

  const { data: rows, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const tokens = (rows ?? []).map((r) => String(r.token));
  if (tokens.length === 0) {
    return NextResponse.json({ ok: true, tokensFound: 0, sent: 0, failed: 0, message: 'No registered devices found.' });
  }

  if (!isFcmConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        tokensFound: tokens.length,
        error: 'Set FIREBASE_SERVICE_ACCOUNT_JSON in Vercel Environment Variables to send FCM push notifications.',
      },
      { status: 503 }
    );
  }

  const result = await sendFcmToTokens(tokens, {
    title: parsed.title,
    body: parsed.body,
    route: parsed.route ?? '/',
  });

  return NextResponse.json({ ok: true, tokensFound: tokens.length, ...result });
}
