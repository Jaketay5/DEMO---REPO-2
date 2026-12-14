// Reads the Economist folder straight from Google Drive, in the browser, with
// the user's own Google sign-in (read-only). Needs an OAuth client ID.
import { kvGet, kvSet } from './db.js';

export const DEFAULT_FOLDER = '1iMdoA7t1et219jjDghiYUkzTva7g-cDV';
const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
let gisLoaded = null;
let token = null;
let tokenExp = 0;

function loadGis() {
  if (gisLoaded) return gisLoaded;
  gisLoaded = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = res;
    s.onerror = () => rej(new Error('Could not load Google sign-in'));
    document.head.appendChild(s);
  });
  return gisLoaded;
}

export async function getClientId() {
  return (await kvGet('googleClientId', '')) || import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
}

export async function signIn({ prompt = '' } = {}) {
  if (token && Date.now() < tokenExp - 60000) return token;
  const clientId = await getClientId();
  if (!clientId) throw new Error('NO_CLIENT_ID');
  await loadGis();
  return new Promise((res, rej) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      prompt,
      callback: (r) => {
        if (r.error) return rej(new Error(r.error));
        token = r.access_token;
        tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
        kvSet('driveConnected', true);
        res(token);
      },
      error_callback: (e) => rej(new Error(e.type || 'Sign-in closed')),
    });
    client.requestAccessToken();
  });
}

export async function listFolder() {
  const t = await signIn();
  const folder = (await kvGet('driveFolder', '')) || DEFAULT_FOLDER;
  const q = encodeURIComponent(`'${folder}' in parents and trashed=false and mimeType='application/pdf'`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,modifiedTime)&pageSize=200&orderBy=name desc&supportsAllDrives=true&includeItemsFromAllDrives=true`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${t}` } });
  if (!r.ok) throw new Error(`Drive said ${r.status}`);
  const { files } = await r.json();
  // the same PDF is sometimes saved twice under two dates: keep the newest name
  const bySize = new Map();
  for (const f of files) {
    const prev = bySize.get(f.size);
    if (!prev || f.name > prev.name) bySize.set(f.size, f);
  }
  return [...bySize.values()].sort((a, b) => (a.name < b.name ? 1 : -1));
}

export async function download(file, onProgress = () => {}) {
  const t = await signIn();
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${t}` },
  });
  if (!r.ok) throw new Error(`Download failed (${r.status})`);
  const total = +file.size || +r.headers.get('content-length') || 0;
  const reader = r.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) onProgress(got / total);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
