import { useCallback, useEffect, useState } from 'react';
import { StoreProvider, useStore } from './store.jsx';
import Home from './screens/Home.jsx';
import Article from './screens/Article.jsx';
import Library from './screens/Library.jsx';
import Saved from './screens/Saved.jsx';
import Search from './screens/Search.jsx';
import { importPdf } from './lib/importer.js';
import { listFolder, download } from './lib/drive.js';
import { kvGet } from './lib/db.js';
import { fmtDate } from './lib/util.js';
import { IconHome, IconLibrary, IconSaved, IconSearch } from './icons.jsx';

function Shell() {
  const { issues, refresh } = useStore();
  const [tab, setTab] = useState('home');
  const [issueId, setIssueId] = useState(null);
  const [open, setOpen] = useState(null); // {issueId, articleId}
  const [busy, setBusy] = useState(null); // {name, stage, pct}
  const [drive, setDrive] = useState({ files: null, loading: false, error: '', showAll: false });
  const [driveKnown, setDriveKnown] = useState(false);

  useEffect(() => {
    kvGet('driveConnected', false).then(setDriveKnown);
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

  const run = async (name, getData, driveId) => {
    setBusy({ name, stage: 'Starting', pct: 0 });
    try {
      const data = await getData((p) => setBusy({ name, stage: 'Downloading', pct: p * 0.3 }));
      const issue = await importPdf(data, {
        name,
        driveId,
        onProgress: ({ stage, pct }) => setBusy({ name, stage, pct: 0.3 + pct * 0.7 }),
      });
      await refresh();
      setIssueId(issue.id);
      setTab('home');
    } catch (e) {
      alert(`Import failed: ${e.message}`);
    }
    setBusy(null);
  };

  const connect = async () => {
    setDrive((d) => ({ ...d, loading: true, error: '' }));
    try {
      const files = await listFolder();
      setDrive((d) => ({ ...d, files, loading: false }));
      setDriveKnown(true);
    } catch (e) {
      const msg = e.message === 'NO_CLIENT_ID' ? 'Add your Google client ID in Settings first (see the setup note).' : e.message;
      setDrive((d) => ({ ...d, loading: false, error: msg }));
    }
  };
  const importOne = (f) => run(f.name, (onP) => download(f, onP), f.id);
  const importFile = (file) => run(file.name, async () => new Uint8Array(await file.arrayBuffer()));

  const have = new Set((issues || []).map((i) => i.id));
  const newest = drive.files && drive.files.find((f) => !have.has((f.name.match(/\d{4}-\d{2}-\d{2}/) || [''])[0]));
  const syncBanner = driveKnown ? (
    <div className="sync">
      {!drive.files && (
        <button className="sync-btn" onClick={connect} disabled={drive.loading}>
          {drive.loading ? 'Checking Drive…' : 'Check Drive for new issues'}
        </button>
      )}
      {drive.files && newest && (
        <button className="sync-btn new" onClick={() => importOne(newest)} disabled={!!busy}>
          New in Drive: {fmtDate((newest.name.match(/\d{4}-\d{2}-\d{2}/) || [''])[0] || '2000-01-01')} issue · Get it
        </button>
      )}
      {drive.files && !newest && <div className="sync-ok">Up to date with Drive</div>}
      {drive.error && <div className="err">{drive.error}</div>}
    </div>
  ) : null;

  const current = open && (issues || []).find((i) => i.id === open.issueId);
  const art = current && current.articles.find((a) => a.id === open.articleId);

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
            drive={{ ...drive, connect, importOne, toggleAll: () => setDrive((d) => ({ ...d, showAll: !d.showAll })) }}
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
      {busy && (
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
