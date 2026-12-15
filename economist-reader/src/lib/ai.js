import { aiGet, aiSet, kvGet } from './db.js';

// The site sends the reader's profile after unlock (kv 'serverProfile'); Settings can override it.
export const DEFAULT_PROFILE = 'A busy reader interested in business, markets, technology and world affairs.';
export async function getProfile() {
  return (await kvGet('profile', '')) || (await kvGet('serverProfile', '')) || DEFAULT_PROFILE;
}

async function call(body) {
  const r = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const profile = await getProfile();
  const data = await call({
    mode: 'brief',
    profile,
    article: { section: a.section, title: a.title, rubric: a.rubric, date: issue.date, text: articleText(a) },
  });
  await aiSet(key, data);
  return data;
}

export async function ask(issue, a, question, history = []) {
  const profile = await getProfile();
  return call({
    mode: 'ask',
    profile,
    question,
    history,
    article: { section: a.section, title: a.title, rubric: a.rubric, date: issue.date, text: articleText(a) },
  });
}
