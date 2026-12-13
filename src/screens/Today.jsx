import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.js';
import { nextDay, dayMuscles, muscleVolume, allStalls, suggest, finishedSessions, sessionTotals } from '../lib/stats.js';
import { totalXP, levelInfo, weekStreak, weekCounts } from '../lib/gamify.js';
import { weekKey, weekStart, isoWeekNumber, fmtDate, DAY } from '../lib/date.js';
import { MUSCLES } from '../data/exercises.js';
import MuscleMap from '../components/MuscleMap.jsx';
import PhotoCheckin from '../components/PhotoCheckin.jsx';
import { Ring } from '../components/ui.jsx';
import { startWorkout } from '../lib/workout.js';
import { unlockAudio } from '../lib/feedback.js';

export default function Today({ openWorkout, goto }) {
  const st = useStore();
  const [dayId, setDayId] = useState(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const day = st.plan.find((d) => d.id === dayId) || nextDay(st);
  const xp = totalXP(st);
  const lvl = levelInfo(xp);
  const { streak, thisWeek, goal } = weekStreak(st);
  const stalls = useMemo(() => allStalls(st), [st.sessions, st.plan]);
  const hasPhoto = st.photos.some((p) => p.weekKey === weekKey());
  const fin = finishedSessions(st);
  const lastBw = [...st.photos].reverse().find((p) => p.bodyweight)?.bodyweight;

  const ws = weekStart();
  const days = Array.from({ length: 7 }, (_, i) => {
    const t = ws + i * DAY;
    const s = fin.find((x) => x.start >= t && x.start < t + DAY);
    return { t, s, today: new Date(t).toDateString() === new Date().toDateString() };
  });

  const dm = dayMuscles(st, day);
  const primaries = Object.entries(dm).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m]) => m);
  const S = st.settings;
  const bagMin = S.warmup ? Math.round((S.bagRounds * S.bagWork + (S.bagRounds - 1) * S.bagRest) / 60) : 0;
  const estMin = Math.round(day.items.reduce((a, it) => a + it.sets * (0.75 + (st.exercises[it.exId]?.rest || 90) / 60), 0)) + bagMin + (S.stretch ? 5 : 0);

  const go = () => {
    unlockAudio();
    if (!st.active) startWorkout(day.id);
    openWorkout();
  };

  return (
    <div className="screen">
      <header className="top">
        <div>
          <div className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
          <h1 className="h1">Let's work.</h1>
        </div>
        <button className="lvl-badge" onClick={() => goto('me')}>
          <Ring pct={lvl.pct} size={52} stroke={5}><b>{lvl.level}</b></Ring>
          <div className="lvl-txt"><b>{lvl.title}</b><span>{lvl.into}/{lvl.need} XP</span></div>
        </button>
      </header>

      <section className="card week-card">
        <div className="row between">
          <div className="row gap">
            <Ring pct={thisWeek / goal} size={60} stroke={7} color="var(--hot)"><b>{thisWeek}/{goal}</b></Ring>
            <div>
              <div className="eyebrow">Week {isoWeekNumber()}</div>
              <div className="big">{thisWeek >= goal ? 'Goal smashed 🔥' : `${goal - thisWeek} to go this week`}</div>
            </div>
          </div>
          <div className="streak" title="Weeks in a row hitting your goal">
            <span className="flame">🔥</span><b>{streak}</b><small>wk streak</small>
          </div>
        </div>
        <div className="week-dots">
          {days.map((d) => (
            <div key={d.t} className={'wd' + (d.s ? ' done' : '') + (d.today ? ' today' : '')}>
              <small>{new Date(d.t).toLocaleDateString(undefined, { weekday: 'narrow' })}</small>
              <span>{d.s ? '✓' : new Date(d.t).getDate()}</span>
            </div>
          ))}
        </div>
      </section>

      {!hasPhoto && (
        <button className="card photo-cta" onClick={() => setPhotoOpen(true)}>
          <div className="photo-cta-icon">📸</div>
          <div>
            <b>Week {isoWeekNumber()} progress photo</b>
            <div className="muted">New week, new receipts. Takes 20 seconds. +75 XP</div>
          </div>
          <span className="chev">›</span>
        </button>
      )}

      {stalls.length > 0 && (
        <section className="card alert-card">
          <div className="row between">
            <b>⚠️ Plateau alert</b>
            <button className="link" onClick={() => goto('progress')}>Details</button>
          </div>
          {stalls.slice(0, 3).map((s) => (
            <div key={s.exId} className="stall">
              <div><b>{st.exercises[s.exId].name}</b> <span className="muted">· no progress in {s.sessionsSince} sessions ({s.daysSince}d)</span></div>
              <div className="muted small">{s.fix}</div>
            </div>
          ))}
        </section>
      )}

      <section className="card hero" style={{ '--day': day.color }}>
        <div className="row between">
          <div className="seg small">
            {st.plan.map((d) => (
              <button key={d.id} className={d.id === day.id ? 'on' : ''} onClick={() => setDayId(d.id)}>{d.code}</button>
            ))}
          </div>
          <span className="muted small">~{estMin} min</span>
        </div>
        <div className="hero-body">
          <div className="hero-txt">
            <div className="eyebrow" style={{ color: day.color }}>{day.id === nextDay(st).id ? 'Up next' : 'Selected'} · {day.tag}</div>
            <h2 className="h2">{day.title}</h2>
            <div className="chips">
              {primaries.map((m) => <span key={m} className="chip hot">{MUSCLES[m]}</span>)}
            </div>
          </div>
          <MuscleMap values={dm} size={58} />
        </div>
        <ol className="plan-list">
          {S.warmup && <li className="cond"><span className="pl-n">🥊</span><span className="pl-name">Bag warm-up: punches, kicks, knees</span><span className="pl-t">{S.bagRounds}×{Math.round(S.bagWork / 60 * 10) / 10}m</span></li>}
          {day.items.map((it, i) => {
            const ex = st.exercises[it.exId];
            if (!ex) return null;
            const sg = suggest(st, it.exId, it.sets);
            const t = sg.targets[0];
            return (
              <li key={i}>
                <span className="pl-n">{it.sets}×</span>
                <span className="pl-name">{ex.name}</span>
                <span className={'pl-t ' + sg.mode}>{sg.mode === 'start' ? 'new' : `${t.w || 'BW'}×${t.r}`}{sg.mode === 'add_weight' ? ' ↑' : ''}{sg.mode === 'overload' ? ' ⚡' : ''}</span>
              </li>
            );
          })}
          {S.stretch && <li className="cond"><span className="pl-n">🧘</span><span className="pl-name">Cool-down stretch</span><span className="pl-t">5m</span></li>}
        </ol>
        <button className="btn primary block xl" onClick={go}>{st.active ? 'Resume workout' : `Start ${day.code}`}</button>
      </section>

      <section className="card">
        <div className="row between">
          <b>This week's muscle heat</b>
          <button className="link" onClick={() => goto('progress', 'body')}>Breakdown</button>
        </div>
        <MuscleMap values={muscleVolume(st)} max={12} size={110} labels />
      </section>

      {fin.length > 0 && (
        <section className="card">
          <b>Recent</b>
          {fin.slice(-4).reverse().map((s) => {
            const t = sessionTotals(s);
            return (
              <div key={s.id} className="recent">
                <div className="date-pill"><small>{new Date(s.start).toLocaleDateString(undefined, { weekday: 'short' })}</small><b>{new Date(s.start).getDate()}</b></div>
                <div className="grow">
                  <b>{s.title}</b>
                  <div className="muted small">{t.sets} sets · {Math.round(t.volume).toLocaleString()} kg · {Math.round((s.end - s.start) / 60000)} min{t.prs ? ` · 🏆 ${t.prs} PR` : ''}</div>
                </div>
                <span className="xp-pill">+{s.xp} XP</span>
              </div>
            );
          })}
        </section>
      )}

      {photoOpen && <PhotoCheckin onClose={() => setPhotoOpen(false)} lastBodyweight={lastBw} />}
    </div>
  );
}
