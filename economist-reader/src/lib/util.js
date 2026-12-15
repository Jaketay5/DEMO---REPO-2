import { useEffect, useState } from 'react';
import { getImage } from './db.js';

export function readMins(a) {
  return Math.max(1, Math.round(a.words / 230));
}

export function fmtDate(d) {
  const dt = new Date(d + 'T12:00:00');
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function articleKey(issueId, articleId) {
  return `${issueId}/${articleId}`;
}

// First photo for cards; charts only if there is no photo.
export function cardImage(a) {
  return a.images.find((i) => !i.chart && i.ratio < 1.6) || a.images.find((i) => !i.chart) || null;
}

const urlCache = new Map();
export function useImage(key) {
  const [url, setUrl] = useState(urlCache.get(key) || null);
  useEffect(() => {
    let live = true;
    if (!key) return;
    if (urlCache.has(key)) {
      setUrl(urlCache.get(key));
      return;
    }
    getImage(key).then((b) => {
      if (!live) return;
      // pictures of issues prepared on the site are served by the site itself
      const u = b ? URL.createObjectURL(b) : `/api/img?k=${encodeURIComponent(key)}`;
      urlCache.set(key, u);
      setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [key]);
  return url;
}

export function plain(a) {
  return a.paras.filter((p) => typeof p === 'string').join(' ');
}
