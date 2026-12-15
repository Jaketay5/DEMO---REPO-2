// Small, safe repairs of text that came out of a PDF wrongly. Never changes wording.
// - "fiRST" / "fiFA": a joined fi/fl letter pair inside a word in capitals
// - "INEVER MEANT": a big first letter "I" or "A" that is a word on its own
export function fixArticles(articles) {
  const seen = new Map();
  for (const a of articles) for (const p of a.paras) if (typeof p === 'string') for (const w of p.toLowerCase().match(/[a-z]+/g) || []) seen.set(w, (seen.get(w) || 0) + 1);
  const lig = (s) => s.replace(/\b(ffi|ffl|ff|fi|fl)([A-Z]{2,})/g, (m, l, rest) => l.toUpperCase() + rest);
  for (const a of articles) {
    if (a.title) a.title = lig(a.title);
    if (a.rubric) a.rubric = lig(a.rubric);
    a.paras = a.paras.map((p) => (typeof p === 'string' ? lig(p) : p));
    const i = a.paras.findIndex((p) => typeof p === 'string');
    if (i >= 0) {
      a.paras[i] = a.paras[i].replace(/^([“"‘']?)([AI])([A-Z]{2,})\b/, (m, q, letter, rest) => {
        const joined = (letter + rest).toLowerCase();
        // split only if the rest is a word used elsewhere and the joined form appears nowhere else
        return seen.get(rest.toLowerCase()) && (seen.get(joined) || 0) <= 1 ? `${q}${letter} ${rest}` : m;
      });
    }
  }
  return articles;
}
