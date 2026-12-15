import { getStore } from '@netlify/blobs';
import { isIngest } from '../lib/auth.mjs';
import { prepareStep } from '../lib/prepare.mjs';

// Called by the Google Apps Script that runs under the reader's Google account.
// GET: what we already hold. POST: copy one 5 MB slice of a Drive PDF into Blobs,
// using a short-lived Drive token the script passes along (never stored).
// action 'process' prepares the issue in ~40 s steps (call until done).
export const PART = 5 * 1024 * 1024;

export default async (req) => {
  if (!isIngest(req)) return Response.json({ error: 'no' }, { status: 403 });
  const store = getStore('issues');
  const index = (await store.get('index', { type: 'json' })) || {};

  if (req.method === 'GET') return Response.json({ index, part: PART });

  const b = await req.json().catch(() => null);
  if (!b || !/^[\w-]+$/.test(b.fileId || '') || !b.token) return Response.json({ error: 'bad' }, { status: 400 });
  const size = Number(b.size);
  const parts = Math.ceil(size / PART);

  if (b.action === 'process') return Response.json(await prepareStep(b.fileId));

  if (b.action === 'drop') {
    const old = index[b.fileId];
    if (old) for (let i = 0; i < old.parts; i++) await store.delete(`pdf/${b.fileId}/${i}`);
    if (old?.processed) {
      const { blobs } = await store.list({ prefix: `img/${old.processed}/` });
      for (const x of blobs) await store.delete(x.key);
      await store.delete(`issue/${old.processed}`);
    }
    delete index[b.fileId];
    await store.setJSON('index', index);
    return Response.json({ ok: true });
  }

  const part = Number(b.part);
  if (!(part >= 0 && part < parts)) return Response.json({ error: 'bad part' }, { status: 400 });
  const start = part * PART;
  const end = Math.min(size, start + PART) - 1;
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${b.fileId}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${b.token}`, Range: `bytes=${start}-${end}` },
  });
  if (!r.ok && r.status !== 206) return Response.json({ error: `drive ${r.status}` }, { status: 502 });
  const buf = await r.arrayBuffer();
  await store.set(`pdf/${b.fileId}/${part}`, buf);

  const done = new Set(index[b.fileId]?.done || []);
  done.add(part);
  const date = (String(b.name).match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
  const complete = done.size === parts;
  index[b.fileId] = { fileId: b.fileId, name: b.name, date, size, parts, done: [...done], complete };
  await store.setJSON('index', index);
  return Response.json({ ok: true, complete });
};

export const config = { path: '/api/ingest' };
