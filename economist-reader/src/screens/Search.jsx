import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { fmtDate, plain } from '../lib/util.js';

function snippet(text, q) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text.slice(0, 140) + '…';
  const s = Math.max(0, i - 60);
  return (s ? '…' : '') + text.slice(s, i + q.length + 90) + '…';
}

export default function Search({ onOpen }) {
  const { issues, highlights } = useStore();
  const [q, setQ] = useState('');
  const index = useMemo(
    () => (issues || []).flatMap((issue) => issue.articles.map((a) => ({ issue, a, hay: `${a.title} ${a.rubric} ${a.flytitle} ${a.section}`.toLowerCase(), body: plain(a) }))),
    [issues]
  );
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const words = t.split(/\s+/);
    return index
      .map((r) => {
        const body = r.body.toLowerCase();
        let score = 0;
        for (const w of words) {
          if (r.hay.includes(w)) score += 5;
          if (body.includes(w)) score += 1;
          else if (!r.hay.includes(w)) return null;
        }
        return { ...r, score };
      })
      .filter(Boolean)
      .sort((x, y) => y.score - x.score || (x.issue.date < y.issue.date ? 1 : -1))
      .slice(0, 60);
  }, [q, index]);
  const hl = q.trim().length > 1 ? highlights.filter((h) => h.text.toLowerCase().includes(q.trim().toLowerCase())) : [];

  return (
    <div className="screen">
      <header className="masthead">
        <h1 className="mast-title">Search</h1>
        <label htmlFor="sq" className="sr">Search all issues</label>
        <input id="sq" className="search" type="search" placeholder="Search every issue and your highlights" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </header>
      <div className="list pad">
        {hl.length > 0 && <div className="label">Your highlights</div>}
        {hl.map((h) => (
          <button key={h.id} className="result" onClick={() => onOpen(h.issueId, h.articleId)}>
            <blockquote>{h.text}</blockquote>
            <div className="hl-src">{h.title}</div>
          </button>
        ))}
        {results.length > 0 && <div className="label">Articles</div>}
        {results.map(({ issue, a, body }) => (
          <button key={issue.id + a.id} className="result" onClick={() => onOpen(issue.id, a.id)}>
            <div className="kicker">
              {a.section} · {fmtDate(issue.date)}
            </div>
            <div className="result-title">{a.title}</div>
            <div className="result-snip">{snippet(body, q.trim().split(/\s+/)[0])}</div>
          </button>
        ))}
        {q.trim().length > 1 && !results.length && !hl.length && <div className="empty small">Nothing found.</div>}
      </div>
    </div>
  );
}
