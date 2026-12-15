import { issuesStore } from '../lib/store.mjs';
import { isAuthed, denied } from '../lib/auth.mjs';

// GET /api/library            -> issues ready to read (prepared on the server ahead of time)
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
    return Response.json(issue, { headers: { 'Cache-Control': 'no-store' } });
  }

  const index = (await store.get('index', { type: 'json' })) || {};
  const all = Object.values(index);
  const ready = all
    .filter((i) => i.processed && i.imagesDone && i.articles > 0 && !/^1999-/.test(i.processed))
    .map((i) => ({ id: i.processed, date: i.processed, name: i.name, articles: i.articles, importedAt: i.finishedAt || 0 }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const preparing = all
    .filter((i) => !i.processed && !i.error)
    .map((i) => ({ fileId: i.fileId, date: i.date, progress: i.progress || 0 }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const problems = all.filter((i) => i.error).map((i) => ({ date: i.date, error: i.error }));
  return Response.json({ issues: ready, preparing, problems, copying: 0 }, { headers: { 'Cache-Control': 'no-store' } });
};

export const config = { path: ['/api/library', '/api/img'] };
