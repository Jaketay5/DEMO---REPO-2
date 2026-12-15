import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { articleKey, cardImage, fmtDate, readMins, useImage } from '../lib/util.js';
import { IconCheck } from '../icons.jsx';

function Thumb({ img, className }) {
  const url = useImage(img && img.key);
  if (!img) return null;
  return <div className={className} style={url ? { backgroundImage: `url(${url})` } : undefined} role="img" aria-label={img.caption || 'Article picture'} />;
}

export function ArticleCard({ issue, a, onOpen, big }) {
  const { read, toggleRead } = useStore();
  const key = articleKey(issue.id, a.id);
  const isRead = !!read[key];
  const img = cardImage(a);
  return (
    <article className={`card ${big ? 'card-big' : ''} ${isRead ? 'is-read' : ''}`}>
      <button className="card-hit" onClick={() => onOpen(issue.id, a.id)} aria-label={`Open ${a.title}`} />
      {big && <Thumb img={img} className="card-hero" />}
      <div className="card-body">
        <div className="kicker">{a.flytitle ? `${a.section} · ${a.flytitle}` : a.section}</div>
        <h3 className="card-title">{a.title}</h3>
        {a.rubric && <p className="card-rubric">{a.rubric}</p>}
        <div className="card-meta">
          <span>{readMins(a)} min read</span>
          <button
            className={`check ${isRead ? 'on' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleRead(key);
            }}
            aria-label={isRead ? 'Mark as unread' : 'Mark as read'}
          >
            <IconCheck size={15} /> {isRead ? 'Read' : 'Mark read'}
          </button>
        </div>
      </div>
      {!big && <Thumb img={img} className="card-thumb" />}
    </article>
  );
}

export default function Home({ issueId, setIssueId, onOpen, syncBanner }) {
  const { issues, read } = useStore();
  const [section, setSection] = useState('All');
  const [hideRead, setHideRead] = useState(false);
  const issue = (issues || []).find((i) => i.id === issueId) || (issues || [])[0];

  const sections = useMemo(() => {
    if (!issue) return [];
    const seen = [];
    for (const a of issue.articles) if (!seen.includes(a.section)) seen.push(a.section);
    return ['All', ...seen];
  }, [issue]);

  if (!issues) return <div className="empty">Loading…</div>;
  if (!issue)
    return (
      <div className="screen">
        {syncBanner}
        <div className="empty">
          <h2>No issues yet</h2>
          <p>New issues from your Drive folder will show up here by themselves.</p>
        </div>
      </div>
    );

  const doneCount = issue.articles.filter((a) => read[articleKey(issue.id, a.id)]).length;
  let list = issue.articles.filter((a) => section === 'All' || a.section === section);
  if (hideRead) list = list.filter((a) => !read[articleKey(issue.id, a.id)]);
  const worldIdx = list.findIndex((a) => /world this week/i.test(a.title));
  const world = worldIdx >= 0 ? list[worldIdx] : null;
  const rest = list.filter((a) => a !== world);
  const hero = section === 'All' ? rest.find((a) => cardImage(a)) : null;
  const others = rest.filter((a) => a !== hero);
  const pct = Math.round((doneCount / issue.articles.length) * 100);

  return (
    <div className="screen">
      <header className="masthead">
        <div className="masthead-row">
          <div>
            <div className="mast-date">Issue of {fmtDate(issue.date)}</div>
            <h1 className="mast-title">This week</h1>
          </div>
          <div className="ring" style={{ '--p': pct }} aria-label={`${doneCount} of ${issue.articles.length} read`}>
            <span>{doneCount}/{issue.articles.length}</span>
          </div>
        </div>
        <div className="issue-chips" role="tablist" aria-label="Issues">
          {issues.slice(0, 8).map((i) => (
            <button key={i.id} role="tab" aria-selected={i.id === issue.id} className={`chip ${i.id === issue.id ? 'on' : ''}`} onClick={() => setIssueId(i.id)}>
              {fmtDate(i.date).replace(/ \d{4}$/, '')}
            </button>
          ))}
        </div>
      </header>
      {syncBanner}
      <div className="section-chips" role="tablist" aria-label="Sections">
        {sections.map((s) => (
          <button key={s} className={`chip small ${s === section ? 'on' : ''}`} onClick={() => setSection(s)}>
            {s}
          </button>
        ))}
        <button className={`chip small ghost ${hideRead ? 'on' : ''}`} onClick={() => setHideRead(!hideRead)}>
          {hideRead ? 'Showing unread' : 'Hide read'}
        </button>
      </div>

      {world && (
        <button className="world" onClick={() => onOpen(issue.id, world.id)}>
          <span className="world-k">Catch up in {readMins(world)} min</span>
          <span className="world-t">The world this week</span>
          <span className="world-s">Every big story, one page</span>
        </button>
      )}
      {hero && <ArticleCard issue={issue} a={hero} onOpen={onOpen} big />}
      <div className="list">
        {others.map((a) => (
          <ArticleCard key={a.id} issue={issue} a={a} onOpen={onOpen} />
        ))}
        {!others.length && !hero && <div className="empty small">Nothing left here. Nice.</div>}
      </div>
    </div>
  );
}
