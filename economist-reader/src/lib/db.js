import { openDB } from 'idb';

// Everything lives on this device (IndexedDB). Nothing from the PDFs is uploaded.
const dbp = openDB('econ-reader', 1, {
  upgrade(db) {
    db.createObjectStore('issues', { keyPath: 'id' });
    db.createObjectStore('images'); // key: `${issueId}/${articleId}/${n}` or `${issueId}/cover`
    db.createObjectStore('kv'); // read set, bookmarks, settings, drive state
    db.createObjectStore('highlights', { keyPath: 'id' });
    db.createObjectStore('ai'); // cached AI briefs and answers
  },
});

export async function listIssues() {
  const all = await (await dbp).getAll('issues');
  return all.sort((a, b) => (a.date < b.date ? 1 : -1));
}
export async function getIssue(id) {
  return (await dbp).get('issues', id);
}
export async function putIssue(issue) {
  return (await dbp).put('issues', issue);
}
export async function deleteIssue(id) {
  const db = await dbp;
  await db.delete('issues', id);
  const keys = await db.getAllKeys('images');
  for (const k of keys) if (String(k).startsWith(id + '/')) await db.delete('images', k);
}
export async function putImage(key, blob) {
  return (await dbp).put('images', blob, key);
}
export async function getImage(key) {
  return (await dbp).get('images', key);
}
export async function kvGet(key, fallback) {
  const v = await (await dbp).get('kv', key);
  return v === undefined ? fallback : v;
}
export async function kvSet(key, value) {
  return (await dbp).put('kv', value, key);
}
export async function listHighlights() {
  const all = await (await dbp).getAll('highlights');
  return all.sort((a, b) => b.created - a.created);
}
export async function putHighlight(h) {
  return (await dbp).put('highlights', h);
}
export async function deleteHighlight(id) {
  return (await dbp).delete('highlights', id);
}
export async function aiGet(key) {
  return (await dbp).get('ai', key);
}
export async function aiSet(key, value) {
  return (await dbp).put('ai', value, key);
}
