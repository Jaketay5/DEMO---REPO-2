import { issuesStore, slicesStored } from '../lib/store.mjs';
import { isIngest } from '../lib/auth.mjs';
import { prepareStep } from '../lib/prepare.mjs';

// Called by the Google Apps Script that runs under the reader's Google account.
// GET: what we already hold. POST: copy one 5 MB slice of a Drive PDF into Blobs,
// using a short-lived Drive token the script passes along (never stored).
// action 'process' prepares the issue in ~40 s steps (call until done).
export const PART = 5 * 1024 * 1024;

export default async (req) => {
  if (!isIngest(req)) return Response.json({ error: 'no' }, { status: 403 });
  const store = issuesStore();
  const index = (await store.get('index', { type: 'json' })) || {};

  if (req.method === 'GET') {
    // tell the script which slices are already here, counted from the slices themselves
    for (const i of Object.values(index)) {
      if (i.complete && !(i.redo && !i.redoCopied)) i.done = [...Array(i.parts).keys()];
      else {
        const { blobs } = await store.list({ prefix: `pdf/${i.fileId}/` });
        i.done = blobs.map((x) => Number(x.key.split('/').pop()));
      }
    }
    return Response.json({ index, part: PART });
  }

  const b = await req.json().catch(() => null);
  if (!b || !/^[\w-]+$/.test(b.fileId || '') || !b.token) return Response.json({ error: 'bad' }, { status: 400 });
  const size = Number(b.size);
  const parts = Math.ceil(size / PART);

  if (b.action === 'reset') {
    for (const i of Object.values(index)) {
      i.error = null;
      i.errorAt = 0;
    }
    await store.setJSON('index', index);
    return Response.json({ ok: true });
  }
  if (b.action === 'forget') {
    // drop an issue entirely so the Drive script copies it again
    const old = index[b.fileId];
    if (old?.processed) {
      const { blobs } = await store.list({ prefix: `img/${old.processed}/` });
      for (const x of blobs) await store.delete(x.key);
      await store.delete(`issue/${old.processed}`);
    }
    const { blobs } = await store.list({ prefix: `pdf/${b.fileId}/` });
    for (const x of blobs) await store.delete(x.key);
    await store.delete(`state/${b.fileId}`);
    delete index[b.fileId];
    await store.setJSON('index', index);
    return Response.json({ ok: true });
  }
  if (b.action === 'redo') {
    // copy again and prepare again, keeping the current version readable meanwhile
    if (index[b.fileId]) Object.assign(index[b.fileId], { redo: true, redoCopied: false });
    await store.setJSON('index', index);
    return Response.json({ ok: true });
  }
  if (b.action === 'fixup') {
    // apply the safe text repairs to every stored issue; phones pick up the new copy
    const { fixArticles } = await import('../../src/parser/fixups.js');
    const out = {};
    for (const i of Object.values(index)) {
      if (!i.processed) continue;
      const issue = await store.get(`issue/${i.processed}`, { type: 'json' });
      if (!issue) continue;
      const before = JSON.stringify(issue.articles);
      fixArticles(issue.articles);
      if (JSON.stringify(issue.articles) !== before) {
        await store.setJSON(`issue/${i.processed}`, issue);
        i.finishedAt = Date.now();
        out[i.date] = true;
      }
    }
    await store.setJSON('index', index);
    return Response.json({ ok: true, changed: out });
  }
  if (b.action === 'reproof') {
    if (index[b.fileId]) Object.assign(index[b.fileId], { proofed: false, proofUntil: 0 });
    await store.setJSON('index', index);
    return Response.json({ ok: true });
  }
  if (b.action === 'flag') {
    if (index[b.fileId]) index[b.fileId].forceVision = !!b.forceVision;
    await store.setJSON('index', index);
    return Response.json({ ok: true });
  }
  if (b.action === 'upload') {
    // a slice sent directly (base64), for testing or manual top-ups
    const ps = Number(b.partSize) || PART;
    await store.set(`pdf/${b.fileId}/${Number(b.part)}`, Buffer.from(b.data, 'base64'));
    const have = await slicesStored(store, b.fileId);
    const nparts = Math.ceil(size / ps);
    const date = (String(b.name).match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
    const fresh = (await store.get('index', { type: 'json' })) || {};
    fresh[b.fileId] = { ...(fresh[b.fileId] || {}), fileId: b.fileId, name: b.name, date, size, parts: nparts, complete: have >= nparts };
    await store.setJSON('index', fresh);
    return Response.json({ ok: true, complete: have >= nparts });
  }
  if (b.action === 'process') return Response.json(await prepareStep(b.fileId, 20000));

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

  const have = await slicesStored(store, b.fileId);
  const date = (String(b.name).match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
  const complete = have >= parts;
  const fresh = (await store.get('index', { type: 'json' })) || {};
  fresh[b.fileId] = { ...(fresh[b.fileId] || {}), fileId: b.fileId, name: b.name, date, size, parts, complete };
  if (complete && fresh[b.fileId].redo) fresh[b.fileId].redoCopied = true;
  await store.setJSON('index', fresh);
  return Response.json({ ok: true, complete });
};

export const config = { path: '/api/ingest' };
