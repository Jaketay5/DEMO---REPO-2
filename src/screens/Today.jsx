import { useMemo, useState } from 'react';
import { Flame, Camera, TriangleAlert, ChevronRight, Check, Target, PersonStanding, ArrowRight } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { nextDay, dayMuscles, muscleVolume, allStalls, suggest, finishedSessions, sessionTotals } from '../lib/stats.js';
import { totalXP, levelInfo, weekStreak } from '../lib/gamify.js';
import { weekKey, weekStart, isoWeekNumber, DAY } from '../lib/date.js';
import { MUSCLES } from '../data/exercises.js';
import MuscleMap from '../components/MuscleMap.jsx';
import PhotoCheckin from '../components/PhotoCheckin.jsx';
import { Ring, Meter } from '../components/ui.jsx';
import { startWorkout } from '../lib/workout.js';
import { unlockAudio, speak } from '../lib/feedback.js';
import { planMinutes } from '../lib/pace.js';
import { startAmrap, bestAmrap } from '../lib/amrap.js';
import { ABS_AMRAP } from '../data/amrap.js';
import { fmtScore } from './Amrap.jsx';

export default function Today({ openWorkout, openAbs, goto }) {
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
  const estMin = planMinutes(st, day);
  const over = estMin - S.sessionGoalMin;
  const isNext = day.id === nextDay(st).id;

  // Abs AMRAP: a home session for days you don't lift (or any day you want extra).
  const dayStart = new Date().setHours(0, 0, 0, 0);
  const liftedToday = fin.some((x) => x.start >= dayStart) || !!st.active;
  const absToday = (st.amraps || []).filter((x) => x.start >= dayStart).pop();
  const absWeek = (st.amraps || []).filter((x) => x.start >= ws).length;
  const absBest = bestAmrap(st);
  const goAbs = () => {
    unlockAudio();
    if (!st.amrapActive) { startAmrap(); const m = ABS_AMRAP.moves[0]; speak(`Abs AMRAP. Twenty minutes. Go! ${m.n} ${m.name}.`); }
    openAbs();
  };

  const go = () => {
    unlockAudio();
    if (!st.active && !S.warmup) speak("Let's work.");
    if (!st.active) startWorkout(day.id);
    openWorkout();
  };

  return (
    <div className="screen">
      <header className="top">
        <div>
          <div className="label">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
          <h1 className="h1" style={{ marginTop: 6 }}>SKRR</h1>
        </div>
        <button className="lvl" onClick={() => goto('me')} aria-label={`Level ${lvl.level}`}>
          <Ring pct={lvl.pct} size={48} stroke={3}><span className="lvl-num">{lvl.level}</span></Ring>
          <div className="col" style={{ alignItems: 'flex-start' }}>
            <span className="label" style={{ color: 'var(--c-text)' }}>{lvl.title}</span>
            <span className="label metric">{lvl.into}/{lvl.need} XP</span>
          </div>
        </button>
      </header>

      <section className="panel">
        <div className="week-row">
          <div>
            <div className="label">Week {isoWeekNumber()} / sessions</div>
            <div className="week-big" style={{ marginTop: 8 }}>{thisWeek}<small>/{goal}</small></div>
          </div>
          <div className="col" style={{ alignItems: 'flex-end' }}>
            <div className="streak"><Flame size={22} /><b>{streak}</b></div>
            <span className="label">Week streak</span>
          </div>
        </div>
        <Meter pct={thisWeek / goal} />
        <div className="week-days">
          {days.map((d) => (
            <div key={d.t} className={'wd' + (d.s ? ' done' : '') + (d.today ? ' today' : '')}>
              <span>{d.s ? <Check size={16} /> : new Date(d.t).getDate()}</span>
              <small className="label" style={{ fontSize: 10 }}>{new Date(d.t).toLocaleDateString(undefined, { weekday: 'narrow' })}</small>
            </div>
          ))}
        </div>
        {thisWeek >= goal && <div className="label accent">Weekly goal hit</div>}
      </section>

      {!hasPhoto && (
        <button className="panel accent" onClick={() => setPhotoOpen(true)}>
          <div className="cta-row">
            <div className="cta-icon"><Camera size={20} /></div>
            <div className="grow">
              <div className="h3">Week {isoWeekNumber()} progress photo</div>
              <div className="small muted" style={{ marginTop: 4 }}>Twenty seconds. +75 XP.</div>
            </div>
            <ChevronRight size={20} color="var(--c-text-2)" />
          </div>
        </button>
      )}

      <button className={'panel' + (!liftedToday && !absToday ? ' accent' : '')} onClick={goAbs}>
        <div className="cta-row">
          <div className="cta-icon"><Flame size={20} /></div>
          <div className="grow">
            <div className="h3">{st.amrapActive ? 'Abs AMRAP running' : absToday ? 'Abs done today' : liftedToday ? 'Abs AMRAP at home' : 'Not lifting today? Abs at home'}</div>
            <div className="small muted" style={{ marginTop: 4 }}>
              {absToday ? `${fmtScore(absToday.score)}. ` : `${ABS_AMRAP.mins} min, just a mat. `}
              {absBest ? `Best ${fmtScore(absBest)}. ` : ''}{absWeek ? `${absWeek} this week.` : liftedToday && !absToday ? 'Optional tonight.' : ''}
            </div>
          </div>
          <ChevronRight size={20} color="var(--c-text-2)" />
        </div>
      </button>

      {stalls.length > 0 && (
        <section className="panel danger">
          <div className="panel-head">
            <span className="row gap-sm label danger"><TriangleAlert size={16} /> Plateau alert</span>
            <button className="link" onClick={() => goto('progress')}>Details</button>
          </div>
          {stalls.slice(0, 3).map((s) => (
            <div key={s.exId} className="stall">
              <div className="strong">{st.exercises[s.exId].name}</div>
              <div className="label">No progress / {s.sessionsSince} sessions / {s.daysSince} days</div>
              <div className="small muted">{s.fix}</div>
            </div>
          ))}
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <div className="seg">
            {st.plan.map((d) => (
              <button key={d.id} className={d.id === day.id ? 'on' : ''} onClick={() => setDayId(d.id)}>{d.code}</button>
            ))}
          </div>
          <span className={'label metric' + (over > 0 ? ' danger' : ' accent')}>{S.sessionGoalMin} min clock</span>
        </div>
        <div className="hero-body">
          <div className="grow">
            <div className="label accent">{isNext ? 'Up next' : 'Selected'} / {day.tag}</div>
            <h2 className="h1 hero-title" style={{ margin: '8px 0 12px' }}>{day.title}</h2>
            <div className="tags">
              {primaries.map((m) => <span key={m} className="tag accent">{MUSCLES[m]}</span>)}
            </div>
          </div>
          <MuscleMap values={dm} size={52} />
        </div>
        <ol className="plan-list">
          <li className="cond" onClick={S.warmup ? undefined : () => goto('me')}>
            <span className="pl-n"><Target size={16} /></span>
            <span className="pl-name">Muay Thai bag warm-up</span>
            <span className="pl-t">{S.warmup ? `${S.bagRounds}x${Math.round(S.bagWork / 60 * 10) / 10}m` : 'Off'}</span>
          </li>
          {day.items.map((it, i) => {
            const ex = st.exercises[it.exId];
            if (!ex) return null;
            const sg = suggest(st, it.exId, it.sets);
            const t = sg.targets[0];
            return (
              <li key={i}>
                <span className="pl-n">{it.sets}x</span>
                <span className="pl-name">{ex.name}</span>
                <span className={'pl-t ' + sg.mode}>{sg.mode === 'start' ? 'New' : `${t.w || 'BW'} x ${t.r}`}</span>
              </li>
            );
          })}
          {S.stretch && (
            <li className="cond"><span className="pl-n"><PersonStanding size={16} /></span><span className="pl-name">Cool-down stretch</span><span className="pl-t">5m</span></li>
          )}
        </ol>
        {over > 0 && !st.active && (
          <div className="small muted">At normal rests this day runs ~{estMin} min. The clock trims rests by up to 30s when you fall behind.</div>
        )}

      </section>

      <section className="panel">
        <div className="panel-head">
          <span className="label">This week / muscle load</span>
          <button className="link" onClick={() => goto('progress', 'body')}>Breakdown</button>
        </div>
        <MuscleMap values={muscleVolume(st)} max={12} size={110} labels />
      </section>

      {fin.length > 0 && (
        <section className="panel">
          <span className="label">Recent sessions</span>
          <div>
            {fin.slice(-4).reverse().map((s) => {
              const t = sessionTotals(s);
              return (
                <div key={s.id} className="recent">
                  <div className="date-box">
                    <span className="label" style={{ fontSize: 9 }}>{new Date(s.start).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                    <b>{new Date(s.start).getDate()}</b>
                  </div>
                  <div className="grow">
                    <div className="strong" style={{ fontSize: 14 }}>{s.title}</div>
                    <div className="label metric" style={{ marginTop: 4, letterSpacing: '.04em' }}>
                      {t.sets} sets / {Math.round(t.volume).toLocaleString()} kg / {Math.round((s.end - s.start) / 60000)} min{t.prs ? ` / ${t.prs} PR` : ''}
                    </div>
                  </div>
                  <span className="xp">+{s.xp}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!st.active && !st.amrapActive && (
        <button className="resume-bar start-bar" onClick={go}>
          <span className="start-txt"><b>Start {day.code}</b> / {day.title}</span>
          <ArrowRight size={20} />
        </button>
      )}

      {photoOpen && <PhotoCheckin onClose={() => setPhotoOpen(false)} lastBodyweight={lastBw} />}
    </div>
  );
}
