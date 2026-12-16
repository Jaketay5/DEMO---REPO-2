import { useEffect, useRef, useState } from 'react';
import { useStore, setState, getState } from './lib/store.js';
import { useNow } from './lib/hooks.js';
import { fmtClock, weekKey, isoWeekNumber } from './lib/date.js';
import { allStalls, nextDay } from './lib/stats.js';
import { achievements } from './lib/gamify.js';
import { notify, beep, buzz } from './lib/feedback.js';
import Today from './screens/Today.jsx';
import Workout from './screens/Workout.jsx';
import Plan from './screens/Plan.jsx';
import Progress from './screens/Progress.jsx';
import Me from './screens/Me.jsx';
import Amrap from './screens/Amrap.jsx';
import { amrapLeft } from './lib/amrap.js';
import PhotoCheckin from './components/PhotoCheckin.jsx';
import Intro from './components/Intro.jsx';
import { Toaster, Confetti, toast, confetti } from './components/ui.jsx';
import { Zap, LayoutList, TrendingUp, User, ChevronUp } from 'lucide-react';

const TABS = [
  ['today', 'Today', Zap],
  ['plan', 'Split', LayoutList],
  ['progress', 'Progress', TrendingUp],
  ['me', 'You', User],
];

export default function App() {
  const st = useStore();
  const [tab, setTab] = useState('today');
  const [sub, setSub] = useState(null);
  const [wOpen, setWOpen] = useState(!!st.active);
  const [abOpen, setAbOpen] = useState(!!st.amrapActive && !st.active);
  const [photoPrompt, setPhotoPrompt] = useState(false);
  const [intro, setIntro] = useState(() => st.settings.intro !== false);
  const introDay = st.active ? null : nextDay(st);
  const now = useNow(1000);

  // Weekly photo prompt: once per week, on the first open of the week
  useEffect(() => {
    const wk = weekKey();
    const s = getState();
    if (!s.photos.some((p) => p.weekKey === wk) && s.seen.photoPromptWeek !== wk && !s.active) {
      setPhotoPrompt(true);
      setState((x) => ({ ...x, seen: { ...x.seen, photoPromptWeek: wk } }));
      notify('New week, new photo', `Week ${isoWeekNumber()} check-in is open.`, 'photo');
    }
    // Plateau alerts: notify once per exercise per week
    const stalls = allStalls(s);
    const fresh = stalls.filter((x) => s.seen.stallNotified[x.exId] !== wk);
    if (fresh.length) {
      const names = fresh.map((x) => s.exercises[x.exId].name);
      toast(`Plateau: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`, 'bad');
      notify('You are stalling', `${names.join(', ')}: no progress lately. Open the app for the fix.`, 'stall');
      setState((x) => ({ ...x, seen: { ...x.seen, stallNotified: { ...x.seen.stallNotified, ...Object.fromEntries(fresh.map((f) => [f.exId, wk])) } } }));
    }
  }, []);

  // New badge unlocked? First run after load syncs silently (no toast spam after imports/updates).
  const badgeSynced = useRef(false);
  useEffect(() => {
    const quiet = !badgeSynced.current;
    badgeSynced.current = true;
    const got = achievements(st).filter((a) => a.done).map((a) => a.id);
    const seen = st.seen.achievements || [];
    const fresh = got.filter((id) => !seen.includes(id));
    if (fresh.length) {
      const all = achievements(st);
      if (!quiet) {
        fresh.forEach((id, i) => setTimeout(() => { const a = all.find((x) => x.id === id); toast(`Badge unlocked: ${a.name}`, 'good'); confetti(50); }, 1200 + i * 900));
      }
      setState((x) => ({ ...x, seen: { ...x.seen, achievements: got } }));
    }
  }, [st.sessions.length, st.photos.length]);

  // Countdown alerts at 10 min, 5 min and time-up
  const goalMin = st.settings.sessionGoalMin;
  const alerted = useRef(null);
  useEffect(() => {
    const a = st.active;
    if (!a) return;
    const minsLeft = (a.start + goalMin * 60000 - now) / 60000;
    const mark = minsLeft <= 0 ? 0 : minsLeft <= 5 ? 5 : minsLeft <= 10 ? 10 : null;
    if (mark === null || alerted.current === `${a.id}:${mark}`) return;
    if (alerted.current === null && mark !== null && minsLeft < mark - 0.1) { alerted.current = `${a.id}:${mark}`; return; } // reopened late: no stale alarm
    alerted.current = `${a.id}:${mark}`;
    beep(mark === 0 ? 523 : 784, 0.3, 0.25); buzz(mark === 0 ? [200, 80, 200, 80, 200] : [120, 60, 120]);
    const msg = mark === 0 ? `${goalMin} minutes up. Last set, then stretch.` : `${mark} minutes left.`;
    toast(msg, mark === 0 ? 'bad' : undefined);
    if (document.hidden) notify(msg, a.title, 'clock');
  }, [now]);

  const goto = (t, s) => { setTab(t); setSub(s || null); window.scrollTo(0, 0); };
  const a = st.active;
  const restLeft = a?.restUntil ? a.restUntil - now : 0;

  return (
    <div className="app">
      {intro && (
        <Intro
          title={st.active ? 'Back at it' : 'Lock in'}
          sub={st.active ? st.active.title.replace(' · ', ' / ') : introDay && `${introDay.code} / ${introDay.title}`}
          onDone={() => setIntro(false)}
        />
      )}
      <main>
        {tab === 'today' && <Today openWorkout={() => setWOpen(true)} openAbs={() => setAbOpen(true)} goto={goto} />}
        {tab === 'plan' && <Plan />}
        {tab === 'progress' && <Progress initialTab={sub} />}
        {tab === 'me' && <Me />}
      </main>

      {a && !wOpen && (
        <button className="resume-bar" onClick={() => setWOpen(true)}>
          <span className="row gap-sm"><ChevronUp size={18} /> {restLeft > 0 ? 'Resting' : 'Resume'} / {a.title}</span>
          <span className="metric">{restLeft > 0 ? fmtClock(restLeft + 999) : fmtClock(a.start + st.settings.sessionGoalMin * 60000 - now)}</span>
        </button>
      )}

      {st.amrapActive && !abOpen && !(a && !wOpen) && (
        <button className="resume-bar" onClick={() => setAbOpen(true)}>
          <span className="row gap-sm"><ChevronUp size={18} /> Resume / Abs AMRAP</span>
          <span className="metric">{fmtClock(Math.max(0, amrapLeft(st.amrapActive, now)) * 1000)}</span>
        </button>
      )}

      <nav className="tabs">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => goto(k)} aria-current={tab === k ? 'page' : undefined}>
            <Icon size={22} strokeWidth={tab === k ? 2.2 : 1.8} /><span>{label}</span>
          </button>
        ))}
      </nav>

      {wOpen && <Workout onMinimize={() => setWOpen(false)} onDone={() => { setWOpen(false); goto('today'); }} />}
      {abOpen && <Amrap onMinimize={() => setAbOpen(false)} onDone={() => { setAbOpen(false); goto('today'); }} />}
      {photoPrompt && <PhotoCheckin onClose={() => setPhotoPrompt(false)} />}
      <Toaster />
      <Confetti />
    </div>
  );
}
