import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { articleKey, fmtDate, useImage } from '../lib/util.js';
import { deleteIssue, kvGet, kvSet } from '../lib/db.js';
import { DEFAULT_FOLDER, getClientId } from '../lib/drive.js';
import { DEFAULT_PROFILE } from '../lib/ai.js';
import { IconDownload, IconTrash } from '../icons.jsx';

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
  const [clientId, setClientId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [profile, setProfile] = useState('');
  const [folder, setFolder] = useState('');
  useEffect(() => {
    (async () => {
      setClientId(await getClientId());
      setPasscode(await kvGet('passcode', ''));
      setProfile(await kvGet('profile', DEFAULT_PROFILE));
      setFolder((await kvGet('driveFolder', '')) || DEFAULT_FOLDER);
    })();
  }, []);
  const save = async () => {
    await kvSet('googleClientId', clientId.trim());
    await kvSet('passcode', passcode.trim());
    await kvSet('profile', profile.trim());
    await kvSet('driveFolder', folder.trim());
    onClose();
  };
  return (
    <div className="sheet">
      <h2>Settings</h2>
      <label>
        About you (shapes the "why it matters" and questions)
        <textarea rows={4} value={profile} onChange={(e) => setProfile(e.target.value)} />
      </label>
      <label>
        AI passcode
        <input value={passcode} onChange={(e) => setPasscode(e.target.value)} autoCapitalize="off" autoCorrect="off" />
      </label>
      <label>
        Google client ID (for Drive sync)
        <input value={clientId} onChange={(e) => setClientId(e.target.value)} autoCapitalize="off" autoCorrect="off" />
      </label>
      <label>
        Drive folder ID
        <input value={folder} onChange={(e) => setFolder(e.target.value)} autoCapitalize="off" autoCorrect="off" />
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

export default function Library({ onPickIssue, drive, importFile, busy }) {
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
        <h2 className="lib-h">Google Drive</h2>
        {!drive.files && (
          <div className="panel">
            <p>Pull new issues straight from your shared Economist folder. Everything is stored only on this phone.</p>
            <button className="btn" onClick={drive.connect} disabled={drive.loading}>
              {drive.loading ? 'Connecting…' : 'Connect Google Drive'}
            </button>
            {drive.error && <p className="err">{drive.error}</p>}
          </div>
        )}
        {drive.files && (
          <div className="drive-list">
            {drive.files.slice(0, drive.showAll ? 200 : 8).map((f) => {
              const id = (f.name.match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
              const got = have.has(id);
              return (
                <div key={f.id} className="drive-row">
                  <div>
                    <div className="drive-name">{id ? fmtDate(id) : f.name}</div>
                    <div className="drive-size">{Math.round(f.size / 1e6)} MB</div>
                  </div>
                  {got ? (
                    <span className="pill ok">In library</span>
                  ) : (
                    <button className="btn small" onClick={() => drive.importOne(f)} disabled={!!busy}>
                      <IconDownload size={16} /> Get
                    </button>
                  )}
                </div>
              );
            })}
            {!drive.showAll && drive.files.length > 8 && (
              <button className="btn ghost small" onClick={drive.toggleAll}>
                Show all {drive.files.length}
              </button>
            )}
          </div>
        )}
      </section>

      <section className="lib-section">
        <h2 className="lib-h">Or import a PDF</h2>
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
