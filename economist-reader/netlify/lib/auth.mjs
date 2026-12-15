import { createHmac, timingSafeEqual } from 'node:crypto';
import { SIGNING_KEY, INGEST_KEY } from './secrets.mjs';

export const WEEK = 7 * 24 * 3600;
const COOKIE = 'wk';

function sig(exp) {
  return createHmac('sha256', SIGNING_KEY).update(String(exp)).digest('base64url');
}
function same(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function sessionCookie() {
  const exp = Math.floor(Date.now() / 1000) + WEEK;
  return `${COOKIE}=${exp}.${sig(exp)}; Max-Age=${WEEK}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function isAuthed(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)wk=(\d+)\.([\w-]+)/);
  if (!m) return false;
  return Number(m[1]) > Date.now() / 1000 && same(m[2], sig(m[1]));
}

export function isIngest(req) {
  return same(req.headers.get('x-ingest-key') || '', INGEST_KEY);
}

export const denied = () => Response.json({ error: 'locked' }, { status: 401 });
