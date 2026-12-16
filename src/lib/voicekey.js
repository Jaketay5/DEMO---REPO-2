// Shared by the app and scripts/voice-lines.mjs: how a line of coach text maps to recorded clips.

// Sentences of a line, decimals spoken as "point".
export function sentences(text) {
  return String(text)
    .replace(/(\d)\.(\d)/g, '$1 point $2')
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Words of a sentence, lowercased, punctuation dropped.
export const words = (s) => String(s).toLowerCase()
  .replace(/(\d)\.(\d)/g, '$1 point $2')
  .replace(/['’]/g, '')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
  .split(' ')
  .filter(Boolean);

export const keyOf = (s) => words(s).join(' ');

// Small stable hash for clip file names.
export function clipFile(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + '.mp3';
}

// Greedy longest match of a sentence's words against the recorded keys.
export function chunk(sentence, has, maxWords = 24) {
  const w = words(sentence);
  const out = [];
  for (let i = 0; i < w.length;) {
    let hit = 0;
    for (let n = Math.min(maxWords, w.length - i); n > 0; n--) {
      if (has(w.slice(i, i + n).join(' '))) { hit = n; break; }
    }
    if (hit) { out.push(w.slice(i, i + hit).join(' ')); i += hit; } else { out.push(null); i += 1; }
  }
  return out;
}
