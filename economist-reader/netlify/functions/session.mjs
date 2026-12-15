import { PASSCODE, PROFILE } from '../lib/secrets.mjs';
import { isAuthed, sessionCookie, denied } from '../lib/auth.mjs';

// GET: am I unlocked? POST {code}: unlock this device for a week.
export default async (req) => {
  if (req.method === 'POST') {
    const body = await req.json().catch(() => ({}));
    if (String(body.code || '').trim() !== PASSCODE) return Response.json({ error: 'Wrong passcode' }, { status: 401 });
    return Response.json({ ok: true, profile: PROFILE }, { headers: { 'Set-Cookie': sessionCookie() } });
  }
  if (!isAuthed(req)) return denied();
  return Response.json({ ok: true, profile: PROFILE });
};

export const config = {
  path: '/api/session',
  rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
