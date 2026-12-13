import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, getState } from '../lib/store.js';
import { useNow } from '../lib/hooks.js';
import { fmtClock } from '../lib/date.js';
import { suggest, sessionTotals } from '../lib/stats.js';
import { totalXP, levelInfo } from '../lib/gamify.js';
import {
  completeSet, uncompleteSet, updateSet, setCursor, adjustRest, skipRest, startRest, addSet, removeSet,
  finishWorkout, discardWorkout, addExercise, restFor, endWarmup, startCooldown, endCooldown,
} from '../lib/workout.js';
import TimedPhase from '../components/TimedPhase.jsx';
import { warmupPlan, stretchPlan, planSecs } from '../data/conditioning.js';
import { beep, buzz, fanfare, notify, keepAwake, unlockAudio } from '../lib/feedback.js';
import { ExerciseModelMini, ExerciseNotes } from '../components/ExerciseModel.jsx';
import { Ring, Stepper, Sheet, confetti, toast } from '../components/ui.jsx';
import { MUSCLES } from '../data/exercises.js';

const PR_LABEL = { weight: 'Weight PR', reps: 'Rep PR', e1rm: 'Strength PR' };
const HYPE = ['Light work.', 'Next one.', 'Keep the pace.', 'Locked in.', "Don't sit down.", 'Breathe. Reset. Go.', 'Stay hungry.'];

export default function Workout({ onMinimize, onDone }) {
  const st = useStore();
  const a = st.active;
  const now = useNow(250);
  const [summary, setSummary] = useState(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [prFlash, setPrFlash] = useState(null);

  useEffect(() => {
    keepAwake(true);
    const vis = () => document.visibilityState === 'visible' && keepAwake(true);
    document.addEventListener('visibilitychange', vis);
    return () => { keepAwake(false); document.removeEventListener('visibilitychange', vis); };
  }, []);

  // Rest countdown sounds + background notification
  const restLeft = a?.restUntil ? a.restUntil - now : null;
  const lastBeep = useRef(null);
  useEffect(() => {
    if (restLeft === null) return;
    const s = Math.ceil(restLeft / 1000);
    if (s !== lastBeep.current && s <= 3 && s >= 1) { beep(660, 0.1); buzz([40]); }
    if (restLeft <= 0 && lastBeep.current !== 0) {
      beep(1046, 0.35, 0.3); buzz([120, 60, 120]);
      lastBeep.current = 0;
      skipRest();
      return;
    }
    lastBeep.current = s;
  }, [restLeft]);
  useEffect(() => {
    if (!a?.restUntil) return;
    const ms = a.restUntil - Date.now();
    const t = setTimeout(() => {
      if (document.hidden) {
        const en = getState().active?.entries[getState().active.cur.e];
        notify('Rest over. Get under it 💥', en ? getState().exercises[en.exId].name : 'Next set', 'rest');
      }
    }, Math.max(0, ms));
    return () => clearTimeout(t);
  }, [a?.restUntil]);

  if (summary) return <Summary data={summary} onClose={() => { setSummary(null); onDone(); }} />;
  if (!a) return null;

  const { e, s } = a.cur;
  const entry = a.entries[e];
  const ex = st.exercises[entry?.exId];
  const set = entry?.sets[s];
  const elapsed = now - a.start;
  const goalMs = st.settings.sessionGoalMin * 60000;
  const left = goalMs - elapsed;
  const totals = a.entries.reduce((acc, en) => { acc.all += en.sets.length; acc.done += en.sets.filter((x) => x.done).length; return acc; }, { all: 0, done: 0 });
  const sg = ex ? suggest(st, entry.exId, entry.sets.length) : null;
  const ghost = sg?.ghost?.[s];

  const check = () => {
    unlockAudio();
    if (set.r === '' || set.r === 0) return toast('Enter your reps first', 'bad');
    const res = completeSet(e, s, { w: set.w, r: set.r });
    beep(880, 0.08);
    buzz([30]);
    if (res.prs.length) {
      fanfare(); confetti(90); buzz([80, 40, 80, 40, 160]);
      setPrFlash({ name: ex.name, label: PR_LABEL[res.prs[0]], w: set.w, r: set.r });
      setTimeout(() => setPrFlash(null), 2600);
    }
  };

  const finish = () => {
    const res = finishWorkout();
    if (!res) return;
    if (res.session.entries.length) { fanfare(); confetti(140); }
    setSummary(res);
  };

  const phase = a.phase || 'lift';
  const resting = phase === 'lift' && restLeft !== null && restLeft > 0;
  const stretchOn = st.settings.stretch;
  const goStretch = () => { unlockAudio(); startCooldown(); };
  const nextEx = st.exercises[a.entries[a.cur.e]?.exId];
  const isNewExercise = resting && a.cur.s === 0;

  return (
    <div className="workout">
      <header className="w-top">
        <button className="icon-btn" onClick={onMinimize} aria-label="Minimize">⌄</button>
        <div className="w-clocks">
          <div className="w-title">{a.title}</div>
          <div className="row gap small">
            <span className="mono">⏱ {fmtClock(elapsed)}</span>
            <span className={'mono time-left' + (left < 0 ? ' over' : left < 10 * 60000 ? ' warn' : '')}>
              {left >= 0 ? `${fmtClock(left)} left` : `${fmtClock(left)} over`}
            </span>
          </div>
        </div>
        <button className="btn primary sm" onClick={() => setConfirmEnd(true)}>Finish</button>
      </header>
      <div className="w-progress"><i style={{ width: (totals.done / Math.max(1, totals.all)) * 100 + '%' }} /></div>

      {phase === 'lift' && <div className="ex-strip">
        {a.entries.map((en, i) => {
          const x = st.exercises[en.exId];
          const d = en.sets.filter((y) => y.done).length;
          return (
            <button key={i} className={'ex-pill' + (i === e ? ' on' : '') + (d === en.sets.length && d ? ' done' : '')}
              onClick={() => setCursor(i, Math.max(0, en.sets.findIndex((y) => !y.done)))}>
              <span>{x?.name}</span>
              <small>{d}/{en.sets.length}</small>
            </button>
          );
        })}
        <button className="ex-pill add" onClick={() => setAddOpen(true)}>＋ Exercise</button>
      </div>}

      {phase === 'warmup' ? (
        <Warmup a={a} settings={st.settings} />
      ) : phase === 'cooldown' ? (
        <Cooldown a={a} exercises={st.exercises} onFinish={finish} />
      ) : resting ? (
        <div className="rest">
          <div className="eyebrow">Rest · {HYPE[(a.cur.e + a.cur.s) % HYPE.length]}</div>
          <Ring pct={restLeft / (a.restTotal * 1000)} size={230} stroke={14} color={restLeft < 10000 ? 'var(--hot)' : 'var(--accent)'}>
            <div className={'rest-time mono' + (restLeft < 4000 ? ' pulse' : '')}>{fmtClock(restLeft + 999)}</div>
          </Ring>
          <div className="row gap">
            <button className="btn ghost" onClick={() => adjustRest(-15)}>−15s</button>
            <button className="btn primary" onClick={skipRest}>Skip rest</button>
            <button className="btn ghost" onClick={() => adjustRest(15)}>+15s</button>
          </div>
          {nextEx && (
            <div className="card up-next">
              <div className="row gap">
                <ExerciseModelMini ex={nextEx} />
                <div className="grow">
                  <div className="eyebrow">{isNewExercise ? 'Next exercise' : 'Up next'}</div>
                  <b>{nextEx.name}</b>
                  <div className="muted small">Set {a.cur.s + 1} of {a.entries[a.cur.e].sets.length} · target {a.entries[a.cur.e].sets[a.cur.s].w || 'BW'} × {a.entries[a.cur.e].sets[a.cur.s].r}</div>
                  {isNewExercise && <div className="small hot-txt">Set up the bench now ⚙️</div>}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : a.allDone || !set ? (
        <div className="all-done">
          <div className="big-emoji">🏁</div>
          <h2 className="h2">Every set done.</h2>
          <p className="muted">{totals.done} sets in {fmtClock(elapsed)}. Bank it.</p>
          {stretchOn ? (
            <>
              <button className="btn primary block xl" onClick={goStretch}>🧘 Start 5-min stretch</button>
              <button className="btn ghost block" onClick={finish}>Skip stretch & finish</button>
            </>
          ) : <button className="btn primary block xl" onClick={finish}>Finish & collect XP</button>}
          <button className="link" onClick={() => setAddOpen(true)}>Add a finisher</button>
        </div>
      ) : (
        <div className="focus">
          <div className="focus-head">
            <div className="grow">
              <div className="eyebrow">Exercise {e + 1}/{a.entries.length} · Set {s + 1}/{entry.sets.length}</div>
              <h2 className="h2">{ex.name}</h2>
              <div className="chips">
                {ex.primary.map((m) => <span key={m} className="chip hot">{MUSCLES[m]}</span>)}
                {ex.secondary.slice(0, 2).map((m) => <span key={m} className="chip">{MUSCLES[m]}</span>)}
              </div>
              <button className="link small" onClick={() => setNotesOpen(true)}>Form cues & notes</button>
            </div>
            <ExerciseModelMini ex={ex} />
          </div>

          {sg && sg.mode !== 'add_reps' && (
            <div className={'coach ' + sg.mode}>
              <b>{sg.mode === 'overload' ? '⚡ ' : sg.mode === 'add_weight' ? '⬆️ ' : '👋 '}{sg.headline}</b>
              {sg.tip && <div className="small">{sg.tip}</div>}
            </div>
          )}

          <div className="target-row">
            <div className="ghost-box">
              <small>Last time</small>
              <b>{ghost ? `${ghost.w || 'BW'} × ${ghost.r}` : '—'}</b>
            </div>
            <div className="ghost-box beat">
              <small>Beat it</small>
              <b>{sg?.targets?.[s] ? `${sg.targets[s].w || 'BW'} × ${sg.targets[s].r}` : '—'}</b>
            </div>
          </div>

          <div className="steppers">
            {ex.equipment !== 'bodyweight' && (
              <Stepper label="Weight" unit="kg" step={2.5} value={set.w} onChange={(v) => {
                const max = st.settings.machineMax;
                if (ex.equipment === 'machine' && v > max) { toast(`Machine tops out at ${max} kg`, 'bad'); v = max; }
                updateSet(e, s, { w: v });
              }} />
            )}
            <Stepper label="Reps" step={1} value={set.r} onChange={(v) => updateSet(e, s, { r: v })} />
          </div>

          <button className="btn check xl block" onClick={check}>✓ Done · start rest {restFor(st, entry.exId)}s</button>

          <div className="set-list">
            {entry.sets.map((x, j) => (
              <div key={j} className={'set-row' + (j === s ? ' on' : '') + (x.done ? ' done' : '')}>
                <button className="set-n" onClick={() => (x.done ? uncompleteSet(e, j) : setCursor(e, j))}>{x.done ? '✓' : j + 1}</button>
                <button className="grow set-val" onClick={() => setCursor(e, j)}>
                  <b>{x.w === '' ? '?' : x.w || 'BW'}</b> × <b>{x.r}</b>
                  {x.pr?.length > 0 && <span className="pr-badge">🏆 {PR_LABEL[x.pr[0]]}</span>}
                </button>
                {!x.done && entry.sets.length > 1 && <button className="icon-btn sm" onClick={() => removeSet(e, j)} aria-label="Remove set">✕</button>}
              </div>
            ))}
            <div className="row between">
              <button className="link" onClick={() => addSet(e)}>＋ Add set</button>
              <button className="link" onClick={() => startRest(restFor(st, entry.exId))}>⏲ Start rest timer</button>
            </div>
          </div>
        </div>
      )}

      {prFlash && (
        <div className="pr-flash">
          <div className="pr-trophy">🏆</div>
          <div className="pr-label">{prFlash.label}!</div>
          <div className="pr-sub">{prFlash.name} · {prFlash.w || 'BW'} × {prFlash.r}</div>
          <div className="pr-xp">+50 XP</div>
        </div>
      )}

      {notesOpen && ex && (
        <Sheet title={ex.name} onClose={() => setNotesOpen(false)}>
          <ExerciseNotes ex={ex} />
          {!ex.cues.length && !ex.note && <p className="muted">No notes yet. Add cues in the Plan tab.</p>}
        </Sheet>
      )}
      {addOpen && (
        <Sheet title="Add exercise" onClose={() => setAddOpen(false)}>
          <div className="pick-list">
            {Object.values(st.exercises).map((x) => (
              <button key={x.id} className="pick" onClick={() => { addExercise(x.id); setAddOpen(false); setCursor(a.entries.length, 0); }}>
                <b>{x.name}</b><span className="muted small">{x.primary.map((m) => MUSCLES[m]).join(', ')}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {confirmEnd && (
        <Sheet title="End workout?" onClose={() => setConfirmEnd(false)}>
          <p className="muted">{totals.done} of {totals.all} sets done. Unfinished sets are dropped.</p>
          {stretchOn && phase === 'lift' && <button className="btn primary block" onClick={() => { setConfirmEnd(false); goStretch(); }}>🧘 Stretch, then finish</button>}
          <button className={'btn block ' + (stretchOn && phase === 'lift' ? 'ghost' : 'primary')} onClick={() => { setConfirmEnd(false); finish(); }}>Finish & save now</button>
          <button className="btn danger block" onClick={() => { if (confirm('Discard this whole workout?')) { discardWorkout(); onDone(); } }}>Discard workout</button>
        </Sheet>
      )}
    </div>
  );
}

function Summary({ data, onClose }) {
  const st = useStore();
  const { session, unlocked } = data;
  const t = sessionTotals(session);
  const xpNow = totalXP(st);
  const before = levelInfo(xpNow - session.xp);
  const after = levelInfo(xpNow);
  const [shown, setShown] = useState(before.pct);
  useEffect(() => { const id = setTimeout(() => setShown(after.level > before.level ? 1 : after.pct), 300); return () => clearTimeout(id); }, []);
  const prs = session.entries.flatMap((en) => en.sets.filter((x) => x.pr?.length).map((x) => ({ name: st.exercises[en.exId]?.name, ...x })));
  if (!session.entries.length) {
    return (
      <div className="workout summary">
        <h2 className="h2">Nothing logged</h2>
        <button className="btn primary block" onClick={onClose}>Close</button>
      </div>
    );
  }
  return (
    <div className="workout summary">
      <div className="big-emoji">{prs.length ? '🏆' : '💪'}</div>
      <h1 className="h1">{prs.length ? `${prs.length} new PR${prs.length > 1 ? 's' : ''}!` : 'Workout banked.'}</h1>
      <p className="muted">{session.title}</p>
      <div className="stats3">
        <div><b>{Math.round((session.end - session.start) / 60000)}</b><small>min</small></div>
        <div><b>{t.sets}</b><small>sets</small></div>
        <div><b>{Math.round(t.volume).toLocaleString()}</b><small>kg moved</small></div>
      </div>
      <div className="card">
        <div className="row between"><b>+{session.xp} XP</b><span className="muted">Level {after.level} · {after.title}</span></div>
        <div className="xpbar"><i style={{ width: shown * 100 + '%' }} /></div>
        {after.level > before.level && <div className="levelup">⬆️ LEVEL UP → {after.level}</div>}
      </div>
      {(session.warmup || session.cooldown) && (
        <div className="card row gap">
          {session.warmup?.rounds > 0 && <span className="chip hot">🥊 {session.warmup.rounds} bag round{session.warmup.rounds > 1 ? 's' : ''} · +{session.warmup.rounds * 15} XP</span>}
          {session.cooldown?.complete && <span className="chip on">🧘 Stretch done · +40 XP</span>}
        </div>
      )}
      {prs.length > 0 && (
        <div className="card">
          <b>Records</b>
          {prs.map((p, i) => <div key={i} className="row between small"><span>{p.name}</span><span className="hot-txt">{p.w || 'BW'} × {p.r} · {PR_LABEL[p.pr[0]]}</span></div>)}
        </div>
      )}
      {unlocked.length > 0 && (
        <div className="card coach overload">
          <b>⚡ Overload level up</b>
          <div className="small">You maxed out: {unlocked.join(', ')}. Next session unlocks a harder technique since the machine can't go heavier.</div>
        </div>
      )}
      <button className="btn primary block xl" onClick={onClose}>Done</button>
    </div>
  );
}

const BAG_EX = (type, call) => ({ id: 'bag_' + type, anim: 'bag_' + type, name: call, primary: [], secondary: [], cues: [], avoid: [], link: '', note: '' });

function Warmup({ a, settings }) {
  const segs = useMemo(() => warmupPlan(settings, a.start), [settings.bagRounds, settings.bagWork, settings.bagRest, a.start]);
  const result = (ps) => {
    const rounds = segs.filter((sg, i) => sg.kind === 'work' && (i < ps.idx || ps.done || (i === ps.idx && ps.t >= sg.secs / 2))).length;
    return { rounds, secs: Math.round(ps.el) };
  };
  return (
    <TimedPhase
      segs={segs}
      timer={a.timer}
      eyebrow="🥊 Muay Thai bag warm-up"
      skipLabel="Skip to lifting →"
      onComplete={(ps) => { endWarmup(result(ps)); toast('Warm-up done. Now lift. 💪', 'good'); }}
      onSkip={(ps) => endWarmup(result(ps))}
      visual={(ps) => ps.seg.kind === 'rest' ? (
        <div className="call-card rest"><b>Breathe.</b><span className="muted small">Shake out the arms, bounce on your toes.</span></div>
      ) : (
        <div className="call-card">
          <ExerciseModelMini ex={BAG_EX(ps.call?.type || 'punch', ps.call?.call)} />
          <div className="grow">
            <div className="eyebrow">Call</div>
            <div className="call">{ps.call?.call}</div>
            <div className="muted small">{ps.call?.tip}</div>
            {ps.nextCall && <div className="small" style={{ marginTop: 4 }}>Next in {Math.ceil(ps.nextCall.at - ps.t)}s: <b>{ps.nextCall.call}</b></div>}
          </div>
        </div>
      )}
    />
  );
}

function Cooldown({ a, exercises, onFinish }) {
  const segs = useMemo(() => stretchPlan(exercises, a.entries, { didBag: !!a.warmup?.rounds }), [a.id]);
  const done = (ps, complete) => { endCooldown({ complete, secs: Math.round(ps.el) }); onFinish(); };
  return (
    <TimedPhase
      segs={segs}
      timer={a.timer}
      eyebrow={`🧘 Cool-down stretch · ${Math.round(planSecs(segs) / 60)} min`}
      calm
      skipLabel="End stretch & finish"
      onComplete={(ps) => done(ps, true)}
      onSkip={(ps) => done(ps, ps.el >= planSecs(segs) * 0.8)}
      visual={(ps) => (
        <div className="call-card">
          <div className="stretch-emoji">{ps.seg.stretch.emoji}</div>
          <div className="grow">
            <div className="call">{ps.seg.stretch.name}</div>
            <div className="muted small">{ps.seg.stretch.cue}</div>
          </div>
        </div>
      )}
    />
  );
}
