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
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(r.status === 401 ? 'LOCKED' : `Library error ${r.status}`);
  return (await r.json()).issues || [];
}

export async function downloadRemote(item, onProgress) {
  const chunks = [];
  let got = 0;
  for (let i = 0; i < item.parts; i++) {
    const r = await fetch(`/api/library?id=${encodeURIComponent(item.fileId)}&part=${i}`);
    if (!r.ok) throw new Error(`Download failed (${r.status})`);
    const b = new Uint8Array(await r.arrayBuffer());
    chunks.push(b);
    got += b.length;
    onProgress && onProgress(got / item.size);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
