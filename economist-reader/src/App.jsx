import { useCallback, useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store.jsx';
import Home from './screens/Home.jsx';
import Article from './screens/Article.jsx';
import Library from './screens/Library.jsx';
import Saved from './screens/Saved.jsx';
import Search from './screens/Search.jsx';
import { importPdf } from './lib/importer.js';
import { checkSession, listRemote, getRemoteIssue, unlock } from './lib/remote.js';
import { deleteIssue, getImage, kvSet, listIssues, putImage, putIssue } from './lib/db.js';
import { fmtDate } from './lib/util.js';

const KEEP = 5; // newest issue + the 4 before it

// Keep every picture of the kept issues on the phone, so reading works with no connection.
async function savePictures(ids) {
  const issues = (await listIssues()).filter((i) => ids.includes(i.id));
  const keys = [];
  for (const i of issues) {
    keys.push(`${i.id}/cover`);
    for (const a of i.articles || []) for (const img of a.images || []) if (img.key) keys.push(img.key);
  }
  const todo = [];
  for (const k of keys) if (!(await getImage(k))) todo.push(k);
  let at = 0;
  const worker = async () => {
    while (at < todo.length) {
      const k = todo[at++];
      try {
        const r = await fetch(`/api/img?k=${encodeURIComponent(k)}`);
        if (r.ok) await putImage(k, await r.blob());
      } catch {
        return; // offline: try again next time
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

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
  // The site holds finished issues only. Mirror exactly that list: add new ones, replace changed ones,
  // drop anything the site no longer has (e.g. old empty copies).
  const syncNow = useCallback(async () => {
    try {
      const { issues: remote } = await listRemote();
      const local = await listIssues();
      const want = remote.slice(0, KEEP);
      for (const l of local) {
        const r = want.find((x) => x.id === l.id);
        if (l.remote && (!r || !l.articles?.length)) await deleteIssue(l.id);
      }
      const byId = Object.fromEntries((await listIssues()).map((i) => [i.id, i]));
      for (const r of want) {
        const l = byId[r.id];
        if (!l || l.version !== r.importedAt) {
          const fresh = await getRemoteIssue(r.id);
          if (l) await deleteIssue(r.id); // drops its old pictures too
          await putIssue({ ...fresh, version: r.importedAt });
        }
      }
      await refresh();
      await savePictures(want.map((r) => r.id));
    } catch (e) {
      if (e.message === 'LOCKED') setAuth('locked');
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (auth === 'open') syncNow();
  }, [auth, syncNow]);

  const syncBanner = null; // nothing to show: issues appear only when they are finished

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
