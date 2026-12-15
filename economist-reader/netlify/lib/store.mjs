import { getStore } from '@netlify/blobs';

// Strong consistency: a write is visible to the very next read (the default can lag ~60 s).
export const issuesStore = () => getStore({ name: 'issues', consistency: 'strong' });

// How many slices of a PDF are stored, counted from the slices themselves.
export async function slicesStored(store, fileId) {
  const { blobs } = await store.list({ prefix: `pdf/${fileId}/` });
  return blobs.length;
}
