import { issuesStore, slicesStored } from './store.mjs';
import { parsePdf, renderJobs } from './process.mjs';

// Does as much preparation of one issue as fits in ~40 seconds, and remembers where it got to.
// Call again until it says done. Text is readable after the first call; pictures follow.
export async function prepareStep(fileId, budgetMs = 40000) {
  const deadline = Date.now() + budgetMs;
  const store = issuesStore();
  let index = (await store.get('index', { type: 'json' })) || {};
  const item = index[fileId];
  if (!item) return { error: 'unknown issue' };
  if (item.imagesDone) return { done: true, id: item.processed };
  if (!item.complete && (await slicesStored(store, fileId)) < item.parts) return { error: 'not fully copied yet' };

  const parts = [];
  for (let i = 0; i < item.parts; i++) {
    const b = await store.get(`pdf/${fileId}/${i}`, { type: 'arrayBuffer' });
    if (!b) return { error: `missing slice ${i}` };
    parts.push(new Uint8Array(b));
  }
  const data = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    data.set(p, o);
    o += p.length;
  }
  parts.length = 0;

  let jobs = await store.get(`jobs/${fileId}`, { type: 'json' });
  const save = async (patch) => {
    index = (await store.get('index', { type: 'json' })) || {};
    if (index[fileId]) Object.assign(index[fileId], patch);
    await store.setJSON('index', index);
  };

  try {
    if (!jobs) {
      const { issue, jobs: j } = await parsePdf(data.slice(), item.name);
      await store.setJSON(`issue/${issue.id}`, issue);
      jobs = { list: j, next: 0, id: issue.id };
      await store.setJSON(`jobs/${fileId}`, jobs);
      await save({ processed: issue.id, articles: issue.articles.length, error: null, progress: 0 });
    }
    if (Date.now() < deadline - 5000) {
      jobs.next = await renderJobs(data, jobs.list, jobs.next, (k, buf) => store.set(`img/${k}`, buf), deadline);
      await store.setJSON(`jobs/${fileId}`, jobs);
    }
    const done = jobs.next >= jobs.list.length;
    await save({ progress: jobs.next / jobs.list.length, imagesDone: done });
    if (done) {
      for (let i = 0; i < item.parts; i++) await store.delete(`pdf/${fileId}/${i}`);
      await store.delete(`jobs/${fileId}`);
    }
    return { done, id: jobs.id, progress: jobs.next / jobs.list.length };
  } catch (e) {
    console.error('prepare failed', item.name, e);
    await save({ error: String(e && e.stack ? e.stack : e).slice(0, 500) });
    return { error: String(e && e.message ? e.message : e) };
  }
}
