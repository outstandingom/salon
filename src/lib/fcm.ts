import crypto from 'node:crypto';

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface PushPayload {
  title: string;
  body: string;
  route?: string;
  data?: Record<string, string>;
}

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

function parseServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as ServiceAccount;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      return null;
    }
    return {
      ...parsed,
      private_key: parsed.private_key.replace(/\\n/g, '\n'),
    };
  } catch {
    return null;
  }
}

export function isFcmConfigured(): boolean {
  return Boolean(parseServiceAccount());
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.accessToken;
  }

  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = base64Url(signer.sign(sa.private_key));
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OAuth token exchange failed (${res.status}): ${text}`);
  }

  const json = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    accessToken: json.access_token,
    expiresAt: now + (json.expires_in ?? 3500),
  };
  return cachedToken.accessToken;
}

export async function sendFcmToTokens(
  tokens: string[],
  payload: PushPayload
): Promise<{ sent: number; failed: number; skipped?: boolean; errors: string[] }> {
  const uniqueTokens = Array.from(new Set(tokens.filter((t) => Boolean(t && t.trim()))));
  if (uniqueTokens.length === 0) {
    return { sent: 0, failed: 0, errors: [] };
  }

  const sa = parseServiceAccount();
  if (!sa) {
    return { sent: 0, failed: 0, skipped: true, errors: ['FIREBASE_SERVICE_ACCOUNT_JSON is not configured.'] };
  }

  const accessToken = await getGoogleAccessToken(sa);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  await Promise.all(
    uniqueTokens.map(async (token) => {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: payload.title,
                body: payload.body,
              },
              android: {
                priority: 'HIGH',
                notification: {
                  channel_id: 'sevaontime_bookings',
                  color: '#F5C400',
                  sound: 'default',
                },
              },
              data: {
                route: payload.route ?? '/bookings',
                ...(payload.data ?? {}),
              },
            },
          }),
        });

        if (res.ok) {
          sent += 1;
        } else {
          failed += 1;
          errors.push(`FCM error (${res.status}): ${await res.text()}`);
        }
      } catch (err) {
        failed += 1;
        errors.push(err instanceof Error ? err.message : 'Unknown FCM error');
      }
    })
  );

  return { sent, failed, errors };
}
