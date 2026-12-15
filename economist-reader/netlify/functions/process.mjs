import { getStore } from '@netlify/blobs';
import { isIngest, isAuthed } from '../lib/auth.mjs';
import { processPdf } from '../lib/process.mjs';

// Background job: stitch the stored PDF slices together, read the articles,
// cut out the pictures, and save everything ready to read.
export default async (req) => {
  if (!isIngest(req) && !isAuthed(req)) return;
  console.log('process start');
  const { fileId } = await req.json().catch(() => ({}));
  const store = getStore('issues');
  let index = (await store.get('index', { type: 'json' })) || {};
  const item = index[fileId];
  if (!item || !item.complete) return;

  const parts = [];
  for (let i = 0; i < item.parts; i++) parts.push(new Uint8Array(await store.get(`pdf/${fileId}/${i}`, { type: 'arrayBuffer' })));
  const data = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    data.set(p, o);
    o += p.length;
  }
  parts.length = 0;

  console.log(`[${item.name}] preparing ${data.length} bytes`);
  let issue;
  try {
    issue = await processPdf(data, {
      name: item.name,
      saveImage: (key, buf) => store.set(`img/${key}`, buf),
      log: (m) => console.log(`[${item.name}] ${m}`),
    });
  } catch (e) {
    console.error(`[${item.name}] failed`, e);
    const ix = (await store.get('index', { type: 'json' })) || {};
    if (ix[fileId]) {
      ix[fileId].error = String(e && e.stack ? e.stack : e).slice(0, 500);
      await store.setJSON('index', ix);
    }
    throw e;
  }
  await store.setJSON(`issue/${issue.id}`, issue);

  index = (await store.get('index', { type: 'json' })) || {};
  if (index[fileId]) {
    index[fileId].processed = issue.id;
    index[fileId].processing = null;
    index[fileId].articles = issue.articles.length;
    await store.setJSON('index', index);
  }
  for (let i = 0; i < item.parts; i++) await store.delete(`pdf/${fileId}/${i}`); // the PDF itself is no longer needed
  console.log(`[${item.name}] ready: ${issue.articles.length} articles`);
};

export const config = { path: '/api/process', background: true };
