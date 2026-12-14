import { aiGet, aiSet, kvGet } from './db.js';

// Set VITE_READER_PROFILE at build time, or edit it in Settings.
export const DEFAULT_PROFILE =
  import.meta.env.VITE_READER_PROFILE ||
  'A busy reader interested in business, markets, technology and world affairs.';

async function call(body) {
  const passcode = await kvGet('passcode', '');
  const r = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-passcode': passcode },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `AI error ${r.status}`);
  return data;
}

function articleText(a) {
  return a.paras.map((p) => (typeof p === 'string' ? p : `\n## ${p.h}\n`)).join('\n\n');
}

// Topline, key facts, background and the questions this reader would ask.
export async function getBrief(issue, a) {
  const key = `brief/${issue.id}/${a.id}`;
  const cached = await aiGet(key);
  if (cached) return cached;
  const profile = await kvGet('profile', DEFAULT_PROFILE);
  const data = await call({
    mode: 'brief',
    profile,
    article: { section: a.section, title: a.title, rubric: a.rubric, date: issue.date, text: articleText(a) },
  });
  await aiSet(key, data);
  return data;
}

export async function ask(issue, a, question, history = []) {
  const profile = await kvGet('profile', DEFAULT_PROFILE);
  return call({
    mode: 'ask',
    profile,
    question,
    history,
    article: { section: a.section, title: a.title, rubric: a.rubric, date: issue.date, text: articleText(a) },
  });
}
