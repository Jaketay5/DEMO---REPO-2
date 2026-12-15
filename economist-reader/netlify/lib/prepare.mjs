import { issuesStore, slicesStored } from './store.mjs';
import { extractPages, assemble, renderJobs } from './process.mjs';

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
  if (item.imagesDone) return { done: true, id: item.processed };
  if (item.lockUntil && item.lockUntil > started) return { busy: true };
  if (!item.complete && (await slicesStored(store, fileId)) < item.parts) return { error: 'not fully copied yet' };

  const save = async (patch) => {
    index = (await store.get('index', { type: 'json' })) || {};
    if (index[fileId]) Object.assign(index[fileId], patch);
    await store.setJSON('index', index);
  };
  await save({ complete: true, error: null, lockUntil: deadline + 15000 });

  try {
    const data = await loadPdf(store, item);
    let st = (await store.get(`state/${fileId}`, { type: 'json' })) || { phase: 'read', nextPage: 1, pages: [] };

    const justStarted = st.phase === 'pictures';
    if (st.phase === 'read') {
      const r = await extractPages(data.slice(), st.nextPage, deadline - 3000);
      st.pages.push(...r.pages);
      st.nextPage = r.next;
      st.total = r.total;
      if (st.nextPage > r.total) {
        const { issue, jobs } = assemble(st.pages, item.name);
        await store.setJSON(`issue/${issue.id}`, issue);
        st = { phase: 'pictures', id: issue.id, jobs, next: 0 };
        await save({ processed: issue.id, articles: issue.articles.length, error: null });
      }
      await store.setJSON(`state/${fileId}`, st);
    }

    if (st.phase === 'pictures' && (justStarted || Date.now() < deadline - 4000)) {
      st.next = await renderJobs(data, st.jobs, st.next, (k, buf) => store.set(`img/${k}`, buf), deadline - 2000);
      await store.setJSON(`state/${fileId}`, st);
    }

    const done = st.phase === 'pictures' && st.next >= st.jobs.length;
    const progress = st.phase === 'read' ? 0.5 * ((st.nextPage - 1) / (st.total || 1)) : 0.5 + 0.5 * (st.next / (st.jobs.length || 1));
    await save({ progress, imagesDone: done, lockUntil: 0 });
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
    .filter((i) => !i.imagesDone && i.parts && !(i.lockUntil > Date.now()) && (!i.error || Date.now() - (i.errorAt || 0) > 10 * 60 * 1000))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const i of todo) {
    const r = await prepareStep(i.fileId, budgetMs);
    if (!r.error || r.error !== 'not fully copied yet') return { fileId: i.fileId, ...r };
  }
  return { idle: true };
}
