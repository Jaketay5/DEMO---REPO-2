// Talks to the site's own private API (unlocked by the passcode cookie).
export async function checkSession() {
  const r = await fetch('/api/session', { credentials: 'same-origin' }).catch(() => null);
  if (!r) return { ok: true, offline: true };
  if (r.status === 404) return { ok: true, local: true }; // vite dev server: no functions
  if (!r.ok) return { ok: false };
  return { ok: true, ...(await r.json().catch(() => ({}))) };
}

export async function unlock(code) {
  const r = await fetch('/api/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 429 ? 'Too many tries. Wait a minute.' : data.error || 'Wrong passcode');
  return data;
}

export async function listRemote() {
  const r = await fetch('/api/library', { cache: 'no-store' });
  if (r.status === 404) return { issues: [], preparing: [] };
  if (!r.ok) throw new Error(r.status === 401 ? 'LOCKED' : `Library error ${r.status}`);
  return r.json();
}

export async function getRemoteIssue(id) {
  const r = await fetch(`/api/library?issue=${id}`);
  if (!r.ok) throw new Error(r.status === 401 ? 'LOCKED' : `Issue error ${r.status}`);
  return r.json();
}

export const remoteImageUrl = (key) => `/api/img?k=${encodeURIComponent(key)}`;
