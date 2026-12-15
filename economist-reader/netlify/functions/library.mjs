import { issuesStore, slicesStored } from '../lib/store.mjs';
import { isAuthed, denied } from '../lib/auth.mjs';
import { prepareStep } from '../lib/prepare.mjs';

// GET /api/library            -> issues ready to read
// GET /api/library?issue=DATE -> one issue (articles, ready to show)
// GET /api/img?k=KEY          -> one picture
export default async (req) => {
  if (!isAuthed(req)) return denied();
  const store = issuesStore();
  const u = new URL(req.url);

  if (u.pathname === '/api/img') {
    const k = u.searchParams.get('k') || '';
    if (!/^[\w\-/]+$/.test(k)) return new Response('bad', { status: 400 });
    const buf = await store.get(`img/${k}`, { type: 'arrayBuffer' });
    if (!buf) return new Response('missing', { status: 404 });
    return new Response(buf, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' } });
  }

  const id = u.searchParams.get('issue');
  if (id) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(id)) return Response.json({ error: 'bad' }, { status: 400 });
    const issue = await store.get(`issue/${id}`, { type: 'json' });
    if (!issue) return Response.json({ error: 'missing' }, { status: 404 });
    return Response.json(issue, { headers: { 'Cache-Control': 'private, max-age=3600' } });
  }

  const index = (await store.get('index', { type: 'json' })) || {};
  // repair: mark issues whose slices have all arrived (earlier bookkeeping could miss this)
  let fixed = false;
  for (const i of Object.values(index)) {
    if (!i.complete && i.parts && (await slicesStored(store, i.fileId)) >= i.parts) {
      i.complete = true;
      fixed = true;
    }
  }
  if (fixed) await store.setJSON('index', index);
  const all = Object.values(index);
  if (req.method === 'POST') {
    // the app helps prepare an issue: one ~40 s step per call
    const { fileId } = await req.json().catch(() => ({}));
    return Response.json(await prepareStep(fileId));
  }
  const ready = all
    .filter((i) => i.processed)
    .map((i) => ({ id: i.processed, date: i.processed, name: i.name, articles: i.articles }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const preparing = all
    .filter((i) => i.complete && !i.imagesDone && !i.error)
    .map((i) => ({ fileId: i.fileId, date: i.date, readable: !!i.processed, progress: i.progress || 0 }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const problems = all.filter((i) => i.error).map((i) => ({ date: i.date, error: i.error }));
  const copying = all.filter((i) => !i.complete).length;
  return Response.json({ issues: ready, preparing, problems, copying }, { headers: { 'Cache-Control': 'no-store' } });
};

export const config = { path: ['/api/library', '/api/img'] };
