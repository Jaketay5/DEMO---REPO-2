import { issuesStore, slicesStored } from './store.mjs';
import { extractPages, assemble, renderJobs, openDoc, renderPage, cropBox, scaleTo, issueDateFromName } from './process.mjs';
import { readPageImage, assembleFromPages } from './vision.mjs';

async function loadPdf(store, item) {
  const parts = [];
  for (let i = 0; i < item.parts; i++) {
    const b = await store.get(`pdf/${item.fileId}/${i}`, { type: 'arrayBuffer' });
    if (!b) throw new Error(`missing slice ${i}`);
    parts.push(new Uint8Array(b));
  }
  const data = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    data.set(p, o);
    o += p.length;
  }
  return data;
}

// Does as much preparation of one issue as fits in the time budget and remembers where it got to.
// Pages are read first (a few per step), then the issue is saved (readable), then pictures are cut.
export async function prepareStep(fileId, budgetMs = 40000) {
  const started = Date.now();
  const deadline = started + budgetMs;
  const store = issuesStore();
  let index = (await store.get('index', { type: 'json' })) || {};
  const item = index[fileId];
  if (!item) return { error: 'unknown issue' };
  const redoing = item.redo && item.redoCopied;
  if (item.imagesDone && !redoing) return { done: true, id: item.processed };
  if (item.lockUntil && item.lockUntil > started) return { busy: true };
  if (!item.complete && (await slicesStored(store, fileId)) < item.parts) return { error: 'not fully copied yet' };

  const save = async (patch) => {
    index = (await store.get('index', { type: 'json' })) || {};
    if (index[fileId]) Object.assign(index[fileId], patch);
    await store.setJSON('index', index);
  };
  await save({ complete: true, error: null, lockUntil: deadline + 15000 });

  try {
    let st = (await store.get(`state/${fileId}`, { type: 'json' })) || { phase: 'read', nextPage: 1, pages: [] };
    const data = st.phase === 'vision' ? null : await loadPdf(store, item);

    const justStarted = st.phase === 'pictures';
    if (st.phase === 'read') {
      const r = await extractPages(data.slice(), st.nextPage, deadline - 3000);
      st.pages.push(...r.pages);
      st.nextPage = r.next;
      st.total = r.total;
      if (st.nextPage > r.total) {
        const { issue, jobs } = assemble(st.pages, item.name);
        if (issue.articles.length < 5 || item.forceVision) {
          // pages are pictures of print: read them with AI instead
          st = { phase: 'vision', id: issue.id, total: r.total, results: {} };
          await store.setJSON(`state/${fileId}`, st);
          await save({ mode: 'vision' });
        } else {
        await store.setJSON(`issue/${issue.id}`, issue);
        st = { phase: 'pictures', id: issue.id, jobs, next: 0 };
        await save({ processed: issue.id, articles: issue.articles.length, error: null });
        }
      }
      await store.setJSON(`state/${fileId}`, st);
    }

    if (st.phase === 'vision') {
      // reading page images takes minutes: hand it to the long-running job
      await save({ lockUntil: 0 });
      if (!(item.visionUntil > Date.now())) {
        await save({ visionUntil: Date.now() + 14 * 60 * 1000 });
        const base = process.env.URL || 'https://weekly-reader.netlify.app';
        const { INGEST_KEY } = await import('./secrets.mjs');
        const r = await fetch(`${base}/api/vision-run`, {
          method: 'POST',
          headers: { 'x-ingest-key': INGEST_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId }),
        }).catch((e) => ({ status: String(e) }));
        console.log('vision-run kicked', r.status);
      }
      return { done: false, id: null, progress: item.progress || 0.05, vision: true };
    }

    if (st.phase === 'pictures' && (justStarted || Date.now() < deadline - 4000)) {
      st.next = await renderJobs(data, st.jobs, st.next, (k, buf) => store.set(`img/${k}`, buf), deadline - 2000);
      await store.setJSON(`state/${fileId}`, st);
    }

    const done = st.phase === 'pictures' && st.next >= st.jobs.length;
    const progress = st.phase === 'read' ? 0.5 * ((st.nextPage - 1) / (st.total || 1)) : 0.5 + 0.5 * (st.next / (st.jobs.length || 1));
    await save({ progress, imagesDone: done || redoing, lockUntil: 0, ...(done ? { finishedAt: Date.now(), redo: false, redoCopied: false, proofed: false } : {}) });
    if (done) {
      for (let i = 0; i < item.parts; i++) await store.delete(`pdf/${fileId}/${i}`);
      await store.delete(`state/${fileId}`);
    }
    console.log(`[${item.name}] ${st.phase} ${Math.round(progress * 100)}% in ${Date.now() - started} ms`);
    return { done, id: st.id || null, progress };
  } catch (e) {
    console.error('prepare failed', item.name, e);
    await save({ error: String(e && e.stack ? e.stack : e).slice(0, 500), errorAt: Date.now(), lockUntil: 0 });
    return { error: String(e && e.message ? e.message : e) };
  }
}

// Pick the newest issue that still needs work and do one step on it.
export async function prepareNext(budgetMs) {
  const store = issuesStore();
  const index = (await store.get('index', { type: 'json' })) || {};
  const todo = Object.values(index)
    .filter((i) => (!i.imagesDone || (i.redo && i.redoCopied)) && i.parts && !(i.lockUntil > Date.now()) && (!i.error || Date.now() - (i.errorAt || 0) > 10 * 60 * 1000))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const i of todo) {
    const r = await prepareStep(i.fileId, budgetMs);
    if (!r.error || r.error !== 'not fully copied yet') return { fileId: i.fileId, ...r };
  }
  // finished issues get one proofreading pass for scanning mistakes (phones pick up the fixed copy)
  const fresh = (await store.get('index', { type: 'json' })) || {};
  const proof = Object.values(fresh)
    .filter((i) => i.imagesDone && i.processed && !i.proofed && !(i.redo && i.redoCopied) && !(i.proofUntil > Date.now()))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (proof) {
    fresh[proof.fileId].proofUntil = Date.now() + 15 * 60 * 1000;
    await store.setJSON('index', fresh);
    const base = process.env.URL || 'https://weekly-reader.netlify.app';
    const { INGEST_KEY } = await import('./secrets.mjs');
    const r = await fetch(`${base}/api/proofread-run`, {
      method: 'POST',
      headers: { 'x-ingest-key': INGEST_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileId: proof.fileId }),
    }).catch((e) => ({ status: String(e) }));
    return { proofreading: proof.fileId, status: r.status };
  }
  return { idle: true };
}

// Long-running: read the remaining page images of a picture-only issue (called by the vision-run job).
export async function visionWork(fileId, deadline) {
  const store = issuesStore();
  let index = (await store.get('index', { type: 'json' })) || {};
  const item = index[fileId];
  const save = async (patch) => {
    index = (await store.get('index', { type: 'json' })) || {};
    if (index[fileId]) Object.assign(index[fileId], patch);
    await store.setJSON('index', index);
  };
  let st = await store.get(`state/${fileId}`, { type: 'json' });
  if (!item || !st || st.phase !== 'vision') return { skip: true };
  const data = await loadPdf(store, item);
  const id = st.id;
  st.tries = st.tries || {};
  const { task, doc } = await openDoc(data);
  try {
    while (Date.now() < deadline - 70000) {
      const todo = [];
      for (let p = 1; p <= st.total && todo.length < 6; p++) if (!st.results[p]) todo.push(p);
      if (!todo.length) break;
      await Promise.all(
        todo.map(async (p) => {
          const canvas = await renderPage(doc, p, 1300);
          if (p === 1) {
            await store.set(`img/${id}/cover`, await scaleTo(canvas, 700));
            st.results[p] = { p, kind: 'cover', blocks: [] };
            return;
          }
          try {
            const res = await readPageImage(await scaleTo(canvas, 1300, 78), { signal: AbortSignal.timeout(110000) });
            let n = 0;
            for (const b of res.blocks || []) {
              if (b.type !== 'picture' || !Array.isArray(b.box) || b.box.length !== 4) continue;
              const c = await cropBox(canvas, b.box);
              if (!c) continue;
              b.key = `${id}/p${p}-${n++}`;
              b.ratio = c.ratio;
              await store.set(`img/${b.key}`, c.jpeg);
            }
            st.results[p] = { p, ...res };
          } catch (e) {
            st.tries[p] = (st.tries[p] || 0) + 1;
            console.log(`page ${p} failed (${st.tries[p]}): ${e.message}`);
            if (st.tries[p] >= 3) st.results[p] = { p, kind: 'other', blocks: [], failed: String(e.message).slice(0, 200) };
          }
        })
      );
      await store.setJSON(`state/${fileId}`, st);
      await save({ progress: 0.05 + 0.95 * (Object.keys(st.results).length / st.total) });
    }
  } finally {
    await task.destroy().catch(() => {});
  }
  const doneCount = Object.keys(st.results).length;
  if (doneCount >= st.total) {
    const pages = [...Array(st.total).keys()].map((i) => st.results[i + 1]);
    const issue = { id, date: id, name: item.name, cover: [], remote: true, importedAt: Date.now(), articles: assembleFromPages(pages, id) };
    await store.setJSON(`issue/${id}`, issue);
    await save({ processed: id, articles: issue.articles.length, error: null, imagesDone: true, finishedAt: Date.now(), progress: 1, visionUntil: 0, redo: false, redoCopied: false, proofed: false });
    for (let i = 0; i < item.parts; i++) await store.delete(`pdf/${fileId}/${i}`);
    await store.delete(`state/${fileId}`);
    return { done: true, articles: issue.articles.length };
  }
  await save({ visionUntil: 0 });
  return { done: false, pages: doneCount, total: st.total };
}
