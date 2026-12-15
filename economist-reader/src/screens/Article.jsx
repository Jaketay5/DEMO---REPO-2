import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { articleKey, fmtDate, readMins, useImage } from '../lib/util.js';
import { getBrief, ask } from '../lib/ai.js';
import { aiGet, aiSet } from '../lib/db.js';
import { IconBack, IconBookmark, IconCheck, IconHeadphones, IconPause, IconSpark } from '../icons.jsx';

function Figure({ img }) {
  const url = useImage(img.key);
  return (
    <figure className={`fig ${img.chart ? 'fig-chart' : ''}`}>
      <div className="fig-img" style={{ aspectRatio: img.ratio ? `1 / ${img.ratio}` : undefined }}>
        {url && <img src={url} alt={img.caption || (img.chart ? 'Chart' : 'Picture')} />}
      </div>
      {img.caption && <figcaption>{img.caption}</figcaption>}
    </figure>
  );
}

function withMarks(text, marks) {
  if (!marks.length) return text;
  const out = [];
  let rest = text;
  let k = 0;
  for (;;) {
    let best = null;
    for (const m of marks) {
      const i = rest.indexOf(m);
      if (i >= 0 && (!best || i < best.i)) best = { i, m };
    }
    if (!best) break;
    out.push(rest.slice(0, best.i));
    out.push(<mark key={k++}>{best.m}</mark>);
    rest = rest.slice(best.i + best.m.length);
  }
  out.push(rest);
  return out;
}

function Brief({ issue, a }) {
  const [brief, setBrief] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState({});
  useEffect(() => {
    let live = true;
    setBrief(null);
    setErr('');
    getBrief(issue, a)
      .then((b) => live && (b.error ? setErr(b.error) : setBrief(b)))
      .catch((e) => live && setErr(e.message));
    return () => {
      live = false;
    };
  }, [issue.id, a.id]);

  if (err)
    return (
      <div className="topline muted">
        <div className="label">Topline</div>
        <p>Brief not available: {err}</p>
      </div>
    );
  if (!brief)
    return (
      <div className="topline">
        <div className="label">Topline</div>
        <div className="shimmer" />
        <div className="shimmer short" />
      </div>
    );
  return (
    <>
      <div className="topline">
        <div className="label">Topline</div>
        <p>{brief.topline}</p>
      </div>
      <section className="block">
        <div className="label">Key facts</div>
        <ul className="dots">
          {brief.keyFacts.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      </section>
      <section className="block">
        <div className="label">Key background</div>
        <p className="serif">{brief.background}</p>
        {brief.terms && brief.terms.length > 0 && (
          <dl className="terms">
            {brief.terms.map((t, i) => (
              <div key={i}>
                <dt>{t.term}</dt>
                <dd>{t.meaning}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <section className="block why">
        <div className="label">Why it matters to you</div>
        <p className="serif">{brief.whyItMatters}</p>
      </section>
      <Brief.Questions brief={brief} open={open} setOpen={setOpen} />
    </>
  );
}
Brief.Questions = function Questions({ brief, open, setOpen }) {
  return (
    <section className="block qs" id="questions">
      <div className="label">Questions you might have</div>
      {brief.questions.map((q, i) => (
        <div key={i} className={`q ${open[i] ? 'open' : ''}`}>
          <button onClick={() => setOpen({ ...open, [i]: !open[i] })} aria-expanded={!!open[i]}>
            {q.q}
          </button>
          {open[i] && <p>{q.a}</p>}
        </div>
      ))}
    </section>
  );
};

function Ask({ issue, a }) {
  const key = `ask/${issue.id}/${a.id}`;
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    aiGet(key).then((v) => setItems(v || []));
  }, [key]);
  const send = async (e) => {
    e.preventDefault();
    const question = q.trim();
    if (!question || busy) return;
    setBusy(true);
    setQ('');
    const next = [...items, { q: question, a: '…' }];
    setItems(next);
    try {
      const r = await ask(issue, a, question, items);
      next[next.length - 1] = { q: question, a: r.answer };
    } catch (err) {
      next[next.length - 1] = { q: question, a: `Couldn't answer: ${err.message}` };
    }
    setItems([...next]);
    aiSet(key, next);
    setBusy(false);
  };
  return (
    <section className="block ask">
      <div className="label">Ask about this</div>
      {items.map((it, i) => (
        <div key={i} className="qa">
          <div className="qa-q">{it.q}</div>
          <div className="qa-a">{it.a}</div>
        </div>
      ))}
      <form onSubmit={send} className="ask-row">
        <label htmlFor="askq" className="sr">Your question</label>
        <input id="askq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. What does this mean for my business?" />
        <button type="submit" disabled={busy || !q.trim()} aria-label="Ask">
          <IconSpark size={18} />
        </button>
      </form>
    </section>
  );
}

export default function Article({ issue, a, onBack }) {
  const { read, toggleRead, bookmarks, toggleBookmark, highlights, addHighlight } = useStore();
  const key = articleKey(issue.id, a.id);
  const scroller = useRef(null);
  const [progress, setProgress] = useState(0);
  const [sel, setSel] = useState('');
  const [speaking, setSpeaking] = useState(-1);
  const [toast, setToast] = useState('');
  const stopped = useRef(false);
  const marks = useMemo(() => highlights.filter((h) => h.issueId === issue.id && h.articleId === a.id).map((h) => h.text), [highlights, issue.id, a.id]);

  // layout: first photo as hero, other pictures spread through the text
  const { hero, placed } = useMemo(() => {
    const imgs = [...a.images];
    const heroIdx = imgs.findIndex((i) => !i.chart);
    const hero = heroIdx >= 0 ? imgs.splice(heroIdx, 1)[0] : null;
    const textIdx = a.paras.map((p, i) => i);
    const placed = {};
    imgs.forEach((img, k) => {
      const at = textIdx[Math.min(textIdx.length - 1, Math.round(((k + 1) * textIdx.length) / (imgs.length + 1)))];
      (placed[at] = placed[at] || []).push(img);
    });
    return { hero, placed };
  }, [a]);

  // only a new article goes back to the top; marking it read must not move the page
  const readRef = useRef(read);
  readRef.current = read;
  useEffect(() => {
    const el = scroller.current;
    el.scrollTop = 0;
    let marked = false;
    const on = () => {
      const p = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight);
      setProgress(p);
      if (p > 0.97 && !marked && !readRef.current[key]) {
        marked = true;
        toggleRead(key, true);
      }
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [key]);

  useEffect(() => {
    const onSel = () => {
      const s = window.getSelection();
      const t = s ? s.toString().trim() : '';
      const inBody = s && s.anchorNode && scroller.current && scroller.current.contains(s.anchorNode);
      setSel(inBody && t.length > 6 ? t : '');
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  useEffect(
    () => () => {
      stopped.current = true;
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    },
    []
  );

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(''), 1600);
  };

  const saveSel = async () => {
    await addHighlight({ id: `${Date.now()}`, issueId: issue.id, articleId: a.id, title: a.title, section: a.section, date: issue.date, text: sel, created: Date.now() });
    window.getSelection().removeAllRanges();
    setSel('');
    flash('Highlight saved');
  };

  const listen = () => {
    const synth = window.speechSynthesis;
    if (!synth) return flash('Listening is not supported here');
    if (speaking >= 0) {
      stopped.current = true;
      synth.cancel();
      setSpeaking(-1);
      return;
    }
    stopped.current = false;
    const queue = [a.title + '. ' + (a.rubric || ''), ...a.paras.map((p) => (typeof p === 'string' ? p : p.h))];
    const voices = synth.getVoices();
    const voice = voices.find((v) => /en-GB/.test(v.lang) && /Daniel|Arthur|Serena|Kate/.test(v.name)) || voices.find((v) => /en-GB/.test(v.lang)) || null;
    const say = (i) => {
      if (i >= queue.length) return setSpeaking(-1);
      const u = new SpeechSynthesisUtterance(queue[i]);
      if (voice) u.voice = voice;
      u.rate = 1.02;
      u.onend = () => {
        if (stopped.current) return;
        say(i + 1);
      };
      setSpeaking(i);
      const el = document.getElementById(`p-${i - 1}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      synth.speak(u);
    };
    synth.cancel();
    say(0);
  };

  const isRead = !!read[key];
  return (
    <div className="reader" ref={scroller}>
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <IconBack />
        </button>
        <div className="topbar-title">{a.section}</div>
        <button className={`icon-btn ${speaking >= 0 ? 'on' : ''}`} onClick={listen} aria-label={speaking >= 0 ? 'Stop listening' : 'Listen'}>
          {speaking >= 0 ? <IconPause /> : <IconHeadphones />}
        </button>
        <button className={`icon-btn ${bookmarks[key] ? 'on' : ''}`} onClick={() => toggleBookmark(key)} aria-label={bookmarks[key] ? 'Remove from saved' : 'Save article'}>
          <IconBookmark on={!!bookmarks[key]} />
        </button>
        <div className="progress" style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="article">
        <div className="kicker red">{a.flytitle || a.section}</div>
        <h1 className="headline">{a.title}</h1>
        {a.rubric && <p className="dek">{a.rubric}</p>}
        <div className="byline">
          <span>The Economist · {fmtDate(issue.date)}</span>
          <span>{readMins(a)} min read</span>
        </div>

        <Brief issue={issue} a={a} />
        {hero && <Figure img={hero} />}

        <div className="label body-label">The article</div>
        <div className="article-body">
          {a.paras.map((p, i) => (
            <div key={i}>
              {typeof p === 'string' ? (
                <p id={`p-${i}`} className={speaking === i + 1 ? 'speaking' : ''}>
                  {withMarks(p, marks)}
                </p>
              ) : (
                <h2 id={`p-${i}`} className="crosshead">
                  {p.h}
                </h2>
              )}
              {(placed[i] || []).map((img) => (
                <Figure key={img.key} img={img} />
              ))}
            </div>
          ))}
        </div>

        <button className={`done ${isRead ? 'on' : ''}`} onClick={() => toggleRead(key)}>
          <IconCheck size={18} /> {isRead ? 'Read' : 'Mark as read'}
        </button>

        <Ask issue={issue} a={a} />
      </div>

      {sel && (
        <button className="sel-pill" onMouseDown={(e) => e.preventDefault()} onClick={saveSel}>
          Save highlight
        </button>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
