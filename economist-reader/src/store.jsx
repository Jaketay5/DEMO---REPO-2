import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { deleteHighlight, kvGet, kvSet, listHighlights, listIssues, putHighlight } from './lib/db.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [issues, setIssues] = useState(null);
  const [read, setRead] = useState({});
  const [bookmarks, setBookmarks] = useState({});
  const [highlights, setHighlights] = useState([]);

  const refresh = useCallback(async () => {
    setIssues(await listIssues());
    setRead(await kvGet('read', {}));
    // the site keeps the master copy of what's been read
    const r = await fetch('/api/state').catch(() => null);
    if (r && r.ok) {
      const { read: remote } = await r.json();
      await kvSet('read', remote);
      setRead(remote);
    }
    setBookmarks(await kvGet('bookmarks', {}));
    setHighlights(await listHighlights());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const toggleRead = useCallback(async (key, value) => {
    const cur = await kvGet('read', {});
    const next = { ...cur };
    const on = value === undefined ? !next[key] : value;
    if (on) next[key] = Date.now();
    else delete next[key];
    await kvSet('read', next);
    setRead(next);
    fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, on }),
    }).catch(() => {});
  }, []);

  const toggleBookmark = useCallback(async (key) => {
    const cur = await kvGet('bookmarks', {});
    const next = { ...cur };
    if (next[key]) delete next[key];
    else next[key] = Date.now();
    await kvSet('bookmarks', next);
    setBookmarks(next);
  }, []);

  const addHighlight = useCallback(async (h) => {
    await putHighlight(h);
    setHighlights(await listHighlights());
  }, []);
  const removeHighlight = useCallback(async (id) => {
    await deleteHighlight(id);
    setHighlights(await listHighlights());
  }, []);

  return (
    <Ctx.Provider value={{ issues, refresh, read, toggleRead, bookmarks, toggleBookmark, highlights, addHighlight, removeHighlight }}>
      {children}
    </Ctx.Provider>
  );
}
