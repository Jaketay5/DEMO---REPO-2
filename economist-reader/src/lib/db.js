import { openDB } from 'idb';

// Everything lives on this device (IndexedDB). Nothing from the PDFs is uploaded.
// iOS Safari closes IndexedDB connections when the app is backgrounded,
// so reopen on demand and retry once if a call hits a closed connection.
let dbp = null;
function open() {
  dbp = openDB('econ-reader', 1, {
    upgrade(db) {
      db.createObjectStore('issues', { keyPath: 'id' });
      db.createObjectStore('images'); // key: `${issueId}/${articleId}/${n}` or `${issueId}/cover`
      db.createObjectStore('kv'); // read set, bookmarks, settings, drive state
      db.createObjectStore('highlights', { keyPath: 'id' });
      db.createObjectStore('ai'); // cached AI briefs and answers
    },
    terminated() {
      dbp = null;
    },
  }).then((db) => {
    db.addEventListener('close', () => {
      dbp = null;
    });
    db.addEventListener('versionchange', () => {
      db.close();
      dbp = null;
    });
    return db;
  });
  dbp.catch(() => {
    dbp = null;
  });
  return dbp;
}
async function withDb(fn) {
  try {
    return await fn(await (dbp || open()));
  } catch (e) {
    if (e?.name !== 'InvalidStateError' && !/closing|closed/i.test(e?.message || '')) throw e;
    dbp = null;
    return fn(await open());
  }
}

export async function listIssues() {
  const all = await withDb((db) => db.getAll('issues'));
  return all.sort((a, b) => (a.date < b.date ? 1 : -1));
}
export async function getIssue(id) {
  return withDb((db) => db.get('issues', id));
}
export async function putIssue(issue) {
  return withDb((db) => db.put('issues', issue));
}
export async function deleteIssue(id) {
  await withDb((db) => db.delete('issues', id));
  const keys = await withDb((db) => db.getAllKeys('images'));
  for (const k of keys) if (String(k).startsWith(id + '/')) await withDb((db) => db.delete('images', k));
}
export async function putImage(key, blob) {
  return withDb((db) => db.put('images', blob, key));
}
export async function getImage(key) {
  return withDb((db) => db.get('images', key));
}
export async function kvGet(key, fallback) {
  const v = await withDb((db) => db.get('kv', key));
  return v === undefined ? fallback : v;
}
export async function kvSet(key, value) {
  return withDb((db) => db.put('kv', value, key));
}
export async function listHighlights() {
  const all = await withDb((db) => db.getAll('highlights'));
  return all.sort((a, b) => b.created - a.created);
}
export async function putHighlight(h) {
  return withDb((db) => db.put('highlights', h));
}
export async function deleteHighlight(id) {
  return withDb((db) => db.delete('highlights', id));
}
export async function aiGet(key) {
  return withDb((db) => db.get('ai', key));
}
export async function aiSet(key, value) {
  return withDb((db) => db.put('ai', value, key));
}
