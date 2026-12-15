import { getStore } from '@netlify/blobs';
import { isAuthed, denied } from '../lib/auth.mjs';

// Which articles have been read, kept on the site so it survives on any device.
// GET -> { read: {key: time} }   POST { key, on } -> updated map
export default async (req) => {
  if (!isAuthed(req)) return denied();
  const store = getStore({ name: 'reader', consistency: 'strong' });
  const read = (await store.get('read', { type: 'json' })) || {};
  if (req.method === 'POST') {
    const { key, on } = await req.json().catch(() => ({}));
    if (typeof key !== 'string' || !/^[\w\-/]+$/.test(key)) return Response.json({ error: 'bad' }, { status: 400 });
    if (on) read[key] = Date.now();
    else delete read[key];
    await store.setJSON('read', read);
  }
  return Response.json({ read }, { headers: { 'Cache-Control': 'no-store' } });
};

export const config = { path: '/api/state' };
