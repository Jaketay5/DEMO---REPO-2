import { getStore } from '@netlify/blobs';
import { isAuthed, denied } from '../lib/auth.mjs';

// GET /api/library -> finished issues. GET /api/library?id=..&part=n -> one PDF slice.
export default async (req) => {
  if (!isAuthed(req)) return denied();
  const store = getStore('issues');
  const u = new URL(req.url);
  const id = u.searchParams.get('id');
  if (!id) {
    const index = (await store.get('index', { type: 'json' })) || {};
    const list = Object.values(index)
      .filter((i) => i.complete)
      .map(({ fileId, name, date, size, parts }) => ({ fileId, name, date, size, parts }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    return Response.json({ issues: list }, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (!/^[\w-]+$/.test(id)) return Response.json({ error: 'bad' }, { status: 400 });
  const buf = await store.get(`pdf/${id}/${Number(u.searchParams.get('part')) || 0}`, { type: 'arrayBuffer' });
  if (!buf) return Response.json({ error: 'missing' }, { status: 404 });
  return new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=604800' } });
};

export const config = { path: '/api/library' };
