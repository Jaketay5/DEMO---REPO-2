import { useCallback, useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store.jsx';
import Home from './screens/Home.jsx';
import Article from './screens/Article.jsx';
import Library from './screens/Library.jsx';
import Saved from './screens/Saved.jsx';
import Search from './screens/Search.jsx';
import { importPdf } from './lib/importer.js';
import { checkSession, listRemote, getRemoteIssue, unlock } from './lib/remote.js';
import { kvSet, listIssues, putIssue } from './lib/db.js';
import { fmtDate } from './lib/util.js';

const KEEP = 5; // newest issue + the 4 before it

function Lock({ onOpen }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    setWait(true);
    setErr('');
    try {
      const d = await unlock(code);
      if (d.profile) await kvSet('serverProfile', d.profile);
      onOpen();
    } catch (x) {
      setErr(x.message);
      setCode('');
    }
    setWait(false);
  };
  return (
    <form className="lock" onSubmit={go}>
      <div className="lock-logo">W</div>
      <h1>Weekly</h1>
      <p>Enter your passcode. This phone stays unlocked for a week.</p>
      <input
        className="lock-input"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        maxLength={12}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoFocus
        aria-label="Passcode"
      />
      <button className="btn" disabled={!code || wait}>
        {wait ? 'Checking…' : 'Open'}
      </button>
      {err && <p className="err">{err}</p>}
    </form>
  );
}
import { IconHome, IconLibrary, IconSaved, IconSearch } from './icons.jsx';

function Shell() {
  const { issues, refresh } = useStore();
  const [tab, setTab] = useState('home');
  const [issueId, setIssueId] = useState(null);
  const [open, setOpen] = useState(null); // {issueId, articleId}
  const [busy, setBusy] = useState(null); // {name, stage, pct}
  const [auth, setAuth] = useState('checking'); // checking | locked | open
  const [sync, setSync] = useState({ state: 'idle', msg: '' }); // idle | checking | getting | done | error

  useEffect(() => {
    checkSession().then(async (r) => {
      if (r.profile) await kvSet('serverProfile', r.profile);
      setAuth(r.ok ? 'open' : 'locked');
    });
  }, []);

  // phone back gesture closes the article
  useEffect(() => {
    const onPop = () => setOpen(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openArticle = useCallback((iid, aid) => {
    history.pushState({ a: aid }, '');
    setOpen({ issueId: iid, articleId: aid });
  }, []);
  const closeArticle = () => history.back();

  const run = async (name, getData, driveId, auto = false) => {
    setBusy({ name, stage: 'Starting', pct: 0, auto });
    try {
      const data = await getData((p) => setBusy({ name, stage: 'Downloading', pct: p * 0.4, auto }));
      const issue = await importPdf(data, {
        name,
        driveId,
        onProgress: ({ stage, pct }) => setBusy({ name, stage, pct: 0.4 + pct * 0.6, auto }),
      });
      await refresh();
      if (!auto) {
        setIssueId(issue.id);
        setTab('home');
      }
      return issue;
    } catch (e) {
      if (!auto) alert(`Import failed: ${e.message}`);
      else throw e;
    } finally {
      setBusy(null);
    }
  };
  const importFile = (file) => run(file.name, async () => new Uint8Array(await file.arrayBuffer()));

  // The site prepares every issue; the app just fetches what it doesn't have yet.
  const syncNow = useCallback(async () => {
    setSync({ state: 'checking', msg: '' });
    try {
      const { issues: remote, preparing, problems, copying } = await listRemote();
      const have = new Set((await listIssues()).map((i) => i.id));
      for (const r of remote.slice(0, KEEP)) {
        if (have.has(r.id)) continue;
        setSync({ state: 'getting', msg: fmtDate(r.date) });
        await putIssue(await getRemoteIssue(r.id));
        await refresh();
      }
      // help the site prepare new issues, newest first; each call is one ~40 s step
      for (const p of (preparing || []).slice(0, KEEP)) {
        let r = { done: false };
        let shown = have.has(p.date);
        while (!r.done) {
          setSync({ state: 'preparing', msg: fmtDate(p.date), pct: r.progress || p.progress || 0, readable: shown });
          const res = await fetch('/api/library', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileId: p.fileId }),
          });
          if (res.status === 401) throw new Error('LOCKED');
          r = await res.json().catch(() => ({ error: `server error ${res.status}` }));
          if (r.error) throw new Error(r.error);
          if (r.id && !shown) {
            await putIssue(await getRemoteIssue(r.id));
            await refresh();
            shown = true;
          }
        }
        if (shown) await putIssue(await getRemoteIssue(r.id)); // pictures are all in now
      }
      await refresh();
      setSync({ state: 'done', msg: remote.length ? '' : 'none', preparing: preparing || [], problems: problems || [], copying: copying || 0 });
    } catch (e) {
      if (e.message === 'LOCKED') setAuth('locked');
      setSync({ state: 'error', msg: e.message });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (auth === 'open') syncNow();
  }, [auth, syncNow]);

  const syncBanner =
    sync.state === 'error' ? (
      <div className="sync">
        <div className="err">Couldn't get new issues: {sync.msg}</div>
        <button className="sync-btn" onClick={syncNow}>
          Try again
        </button>
      </div>
    ) : sync.state === 'preparing' ? (
      <div className="sync">
        <div className="sync-ok">
          {sync.readable
            ? `The ${sync.msg} issue is readable now. Adding its pictures (${Math.round(sync.pct * 100)}%)…`
            : `Reading in the ${sync.msg} issue… usually under a minute.`}
        </div>
      </div>
    ) : sync.state === 'getting' ? (
      <div className="sync">
        <div className="sync-ok">Getting the {sync.msg} issue…</div>
      </div>
    ) : sync.state === 'done' && sync.problems && sync.problems.length ? (
      <div className="sync">
        <div className="err">
          Couldn't prepare the {sync.problems.map((p) => fmtDate(p.date)).join(', ')} issue: {sync.problems[0].error.split('\n')[0]}
        </div>
      </div>
    ) : sync.state === 'done' && sync.preparing && sync.preparing.length ? (
      <div className="sync">
        <div className="sync-ok">Preparing {sync.preparing.length === 1 ? 'a new issue' : `${sync.preparing.length} new issues`}. Pull down to refresh in a few minutes.</div>
      </div>
    ) : sync.state === 'done' && sync.copying ? (
      <div className="sync">
        <div className="sync-ok">Still copying {sync.copying} issue{sync.copying > 1 ? 's' : ''} from Drive. This finishes on its own within a few hours.</div>
      </div>
    ) : sync.state === 'done' && sync.msg === 'none' && issues && !issues.length ? (
      <div className="sync">
        <div className="sync-ok">Waiting for the first issues from your Drive folder.</div>
      </div>
    ) : null;

  const current = open && (issues || []).find((i) => i.id === open.issueId);
  const art = current && current.articles.find((a) => a.id === open.articleId);

  if (auth === 'checking') return <div className="app" />;
  if (auth === 'locked') return <Lock onOpen={() => setAuth('open')} />;

  return (
    <div className="app">
      <main className={open ? 'under' : ''}>
        {tab === 'home' && <Home issueId={issueId} setIssueId={setIssueId} onOpen={openArticle} syncBanner={syncBanner} />}
        {tab === 'search' && <Search onOpen={openArticle} />}
        {tab === 'saved' && <Saved onOpen={openArticle} />}
        {tab === 'library' && (
          <Library
            onPickIssue={(id) => {
              setIssueId(id);
              setTab('home');
            }}
            sync={sync}
            syncNow={syncNow}
            importFile={importFile}
            busy={busy}
          />
        )}
      </main>
      <nav className="tabs" aria-label="Main">
        {[
          ['home', 'Today', IconHome],
          ['search', 'Search', IconSearch],
          ['saved', 'Saved', IconSaved],
          ['library', 'Library', IconLibrary],
        ].map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
            <Icon size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {art && <Article issue={current} a={art} onBack={closeArticle} />}
      {busy && busy.auto && (
        <div className="toast-sync" role="status">
          <div>
            New issue arriving: {busy.stage.toLowerCase()} {Math.round(busy.pct * 100)}%
          </div>
          <div className="bar">
            <div style={{ width: `${Math.round(busy.pct * 100)}%` }} />
          </div>
        </div>
      )}
      {busy && !busy.auto && (
        <div className="busy" role="status">
          <div className="busy-card">
            <div className="busy-title">Preparing {busy.name.replace(/\.pdf$/i, '')}</div>
            <div className="busy-stage">{busy.stage}… keep this screen open</div>
            <div className="bar">
              <div style={{ width: `${Math.round(busy.pct * 100)}%` }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
