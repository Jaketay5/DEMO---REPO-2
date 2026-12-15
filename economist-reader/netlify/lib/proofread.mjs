// Fixes scanning mistakes in finished issues (a first letter in the wrong place, letters glued
// together, lost hyphens) without changing the writing. Any change bigger than a few letters is ignored.
import Anthropic from '@anthropic-ai/sdk';
import { issuesStore } from './store.mjs';

const MODEL = process.env.VISION_MODEL || 'claude-haiku-5-5';
const TOOL = {
  name: 'fixed',
  description: 'Return every text, in the same order, with only scanning mistakes fixed.',
  input_schema: { type: 'object', properties: { texts: { type: 'array', items: { type: 'string' } } }, required: ['texts'] },
};
const SYSTEM = `You fix text-extraction mistakes in Economist articles that were captured from a scanned or printed magazine.
Fix ONLY mechanical mistakes:
- the large first letter of an article that ended up glued to a later word (e.g. "EW PLACES on Earth ... The last Felected president" means "FEW PLACES on Earth ... The last elected president": put the letter back at the start AND remove it from the word it was stuck to)
- a missing space after a first word in capitals (e.g. "INEVER MEANT" -> "I NEVER MEANT")
- letters or words wrongly joined or split, hyphens lost at line breaks (e.g. "UNbacked" -> "UN-backed")
- obvious misread characters (e.g. "rn" read as "m", "0" for "O") when the intended word is certain
Never rephrase, reorder, shorten, add or remove words, never change British spelling, style, numbers, names or punctuation choices. If unsure, leave it exactly as it is.
Return the same number of texts in the same order.`;

function distance(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 40) return 999;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const smallFix = (a, b) => typeof b === 'string' && b.trim() && distance(a, b) <= Math.max(4, Math.round(a.length * 0.03));

let client;
async function proofArticle(a) {
  const slots = []; // [getter, setter]
  if (a.title) slots.push([a.title, (v) => (a.title = v)]);
  if (a.rubric) slots.push([a.rubric, (v) => (a.rubric = v)]);
  a.paras.forEach((p, i) => typeof p === 'string' && slots.push([p, (v) => (a.paras[i] = v)]));
  if (!slots.length) return 0;
  client = client || new Anthropic();
  const msg = await client.messages.create(
    {
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: 'fixed' },
      messages: [{ role: 'user', content: JSON.stringify({ texts: slots.map((s) => s[0]) }) }],
    },
    { signal: AbortSignal.timeout(120000) }
  );
  const out = msg.content.find((c) => c.type === 'tool_use')?.input?.texts;
  if (!Array.isArray(out) || out.length !== slots.length) return 0;
  let n = 0;
  // the first letter put back at the start must also leave the word it was stuck to
  const first = slots.findIndex(([, ], i) => i >= (a.title ? 1 : 0) + (a.rubric ? 1 : 0));
  if (first >= 0 && typeof out[first] === 'string') {
    const before = slots[first][0];
    const after = out[first];
    const m = before.match(/^[“"‘']?([A-Z]{1,})\b/);
    if (m && after.length === before.length + 1) {
      const letter = after.replace(/^[“"‘']/, '')[0];
      // the stuck word, as it was before (capital letter in the middle of a sentence)
      const stuck = before.match(new RegExp(`[a-z,;] (${letter}[a-z]{3,})\\b`));
      if (stuck) {
        const w = stuck[1];
        const lower = w[0].toLowerCase() + w.slice(1);
        const fixed = after.includes(` ${w}`) ? after.replace(` ${w}`, ` ${w.slice(1)}`) : after.replace(` ${lower}`, ` ${w.slice(1)}`);
        out[first] = fixed;
      }
    }
  }
  slots.forEach(([old, set], i) => {
    if (out[i] !== old && smallFix(old, out[i])) {
      set(out[i]);
      n++;
    }
  });
  return n;
}

// Proofreads one finished issue; returns when done or near the deadline (and carries on next time).
export async function proofreadWork(fileId, deadline) {
  const store = issuesStore();
  let index = (await store.get('index', { type: 'json' })) || {};
  const item = index[fileId];
  if (!item || !item.imagesDone || !item.processed || item.proofed) return { skip: true };
  const issue = await store.get(`issue/${item.processed}`, { type: 'json' });
  if (!issue) return { skip: true };
  const doneIds = new Set(issue.proofedIds || []);
  let changed = 0;
  const todo = issue.articles.filter((a) => !doneIds.has(a.id));
  for (let i = 0; i < todo.length && Date.now() < deadline - 150000; i += 6) {
    await Promise.all(
      todo.slice(i, i + 6).map(async (a) => {
        try {
          changed += await proofArticle(a);
        } catch (e) {
          console.log('proofread failed', a.id, e.message);
        }
        doneIds.add(a.id);
      })
    );
  }
  const finished = issue.articles.every((a) => doneIds.has(a.id));
  issue.proofedIds = finished ? undefined : [...doneIds];
  await store.setJSON(`issue/${item.processed}`, issue);
  index = (await store.get('index', { type: 'json' })) || {};
  if (index[fileId]) {
    Object.assign(index[fileId], finished ? { proofed: true, proofUntil: 0, finishedAt: Date.now() } : { proofUntil: 0 });
    await store.setJSON('index', index);
  }
  return { finished, changed };
}
