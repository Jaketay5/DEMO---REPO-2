import { useState } from 'react';
import { useStore } from '../store.jsx';
import { fmtDate } from '../lib/util.js';
import { ArticleCard } from './Home.jsx';
import { IconTrash } from '../icons.jsx';

export default function Saved({ onOpen }) {
  const { issues, bookmarks, highlights, removeHighlight, read } = useStore();
  const [tab, setTab] = useState('highlights');
  const saved = Object.keys(bookmarks)
    .sort((a, b) => bookmarks[b] - bookmarks[a])
    .map((k) => {
      const [iid, aid] = k.split('/');
      const issue = (issues || []).find((i) => i.id === iid);
      const a = issue && issue.articles.find((x) => x.id === aid);
      return issue && a ? { issue, a } : null;
    })
    .filter(Boolean);

  const finished = Object.keys(read)
    .sort((a, b) => read[b] - read[a])
    .map((k) => {
      const [iid, aid] = k.split('/');
      const issue = (issues || []).find((i) => i.id === iid);
      const a = issue && issue.articles.find((x) => x.id === aid);
      return issue && a ? { issue, a } : null;
    })
    .filter(Boolean);

  const copyAll = async () => {
    const txt = highlights.map((h) => `“${h.text}”\n(${h.title}, The Economist, ${fmtDate(h.date)})`).join('\n\n');
    await navigator.clipboard.writeText(txt);
    alert('Copied all highlights');
  };

  return (
    <div className="screen">
      <header className="masthead">
        <h1 className="mast-title">Saved</h1>
        <div className="issue-chips">
          <button className={`chip ${tab === 'highlights' ? 'on' : ''}`} onClick={() => setTab('highlights')}>
            Highlights ({highlights.length})
          </button>
          <button className={`chip ${tab === 'articles' ? 'on' : ''}`} onClick={() => setTab('articles')}>
            Articles ({saved.length})
          </button>
          <button className={`chip ${tab === 'read' ? 'on' : ''}`} onClick={() => setTab('read')}>
            Read ({finished.length})
          </button>
        </div>
      </header>
      {tab === 'highlights' && (
        <div className="list pad">
          {highlights.length > 0 && (
            <button className="btn ghost small" onClick={copyAll}>
              Copy all
            </button>
          )}
          {!highlights.length && <div className="empty small">Select any text in an article and tap “Save highlight”.</div>}
          {highlights.map((h) => (
            <div key={h.id} className="hl">
              <button className="hl-open" onClick={() => onOpen(h.issueId, h.articleId)}>
                <blockquote>{h.text}</blockquote>
                <div className="hl-src">
                  {h.title} · {fmtDate(h.date)}
                </div>
              </button>
              <button className="icon-btn tiny" aria-label="Delete highlight" onClick={() => removeHighlight(h.id)}>
                <IconTrash size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      {tab === 'read' && (
        <div className="list">
          {!finished.length && <div className="empty small">Articles you finish or tick off land here.</div>}
          {finished.map(({ issue, a }) => (
            <ArticleCard key={issue.id + a.id} issue={issue} a={a} onOpen={onOpen} />
          ))}
        </div>
      )}
      {tab === 'articles' && (
        <div className="list">
          {!saved.length && <div className="empty small">Tap the bookmark on any article to keep it here.</div>}
          {saved.map(({ issue, a }) => (
            <ArticleCard key={issue.id + a.id} issue={issue} a={a} onOpen={onOpen} />
          ))}
        </div>
      )}
    </div>
  );
}
