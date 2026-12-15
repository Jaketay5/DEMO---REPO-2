import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { articleKey, fmtDate, useImage } from '../lib/util.js';
import { deleteIssue, kvGet, kvSet } from '../lib/db.js';
import { getProfile } from '../lib/ai.js';
import { IconTrash } from '../icons.jsx';

function Cover({ issue, onPick }) {
  const url = useImage(`${issue.id}/cover`);
  const { read } = useStore();
  const n = issue.articles.filter((a) => read[articleKey(issue.id, a.id)]).length;
  return (
    <button className="cover" onClick={() => onPick(issue.id)}>
      <div className="cover-img" style={url ? { backgroundImage: `url(${url})` } : undefined} />
      <div className="cover-date">{fmtDate(issue.date)}</div>
      <div className="cover-prog">
        {n}/{issue.articles.length} read
      </div>
    </button>
  );
}

function Settings({ onClose }) {
  const [profile, setProfile] = useState('');
  useEffect(() => {
    getProfile().then(setProfile);
  }, []);
  const save = async () => {
    await kvSet('profile', profile.trim());
    onClose();
  };
  return (
    <div className="sheet">
      <h2>Settings</h2>
      <label>
        About you (shapes the "why it matters" and questions)
        <textarea rows={5} value={profile} onChange={(e) => setProfile(e.target.value)} />
      </label>
      <div className="sheet-row">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" onClick={save}>
          Save
        </button>
      </div>
    </div>
  );
}

export default function Library({ onPickIssue, sync, syncNow, importFile, busy }) {
  const { issues, refresh } = useStore();
  const [settings, setSettings] = useState(false);
  const have = new Set((issues || []).map((i) => i.id));

  return (
    <div className="screen">
      <header className="masthead">
        <div className="masthead-row">
          <h1 className="mast-title">Library</h1>
          <button className="btn ghost small" onClick={() => setSettings(true)}>
            Settings
          </button>
        </div>
      </header>

      {settings && <Settings onClose={() => setSettings(false)} />}

      <section className="lib-section">
        <h2 className="lib-h">From your Drive folder</h2>
        <div className="panel">
          <p>New issues are collected from your Economist folder every day and appear here by themselves. The newest 5 are kept.</p>
          <button className="btn ghost small" onClick={syncNow} disabled={!!busy || sync.state === 'checking' || sync.state === 'getting'}>
            {sync.state === 'checking' ? 'Checking…' : sync.state === 'getting' ? `Getting ${sync.msg}…` : 'Check now'}
          </button>
          {sync.state === 'error' && <p className="err">{sync.msg}</p>}
        </div>
      </section>

      <section className="lib-section">
        <h2 className="lib-h">Or add a PDF yourself</h2>
        <label className="btn ghost file-btn">
          Choose PDF from Files
          <input type="file" accept="application/pdf" onChange={(e) => e.target.files[0] && importFile(e.target.files[0])} disabled={!!busy} />
        </label>
      </section>

      <section className="lib-section">
        <h2 className="lib-h">Your issues</h2>
        <div className="covers">
          {(issues || []).map((i) => (
            <div key={i.id} className="cover-wrap">
              <Cover issue={i} onPick={onPickIssue} />
              <button
                className="icon-btn tiny"
                aria-label={`Delete issue ${fmtDate(i.date)}`}
                onClick={async () => {
                  if (!confirm(`Remove the ${fmtDate(i.date)} issue from this phone? Highlights stay.`)) return;
                  await deleteIssue(i.id);
                  refresh();
                }}
              >
                <IconTrash size={16} />
              </button>
            </div>
          ))}
          {issues && !issues.length && <p className="muted-text">No issues yet.</p>}
        </div>
      </section>
    </div>
  );
}
