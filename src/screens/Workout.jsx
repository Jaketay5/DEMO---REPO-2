import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, getState, setState } from '../lib/store.js';
import { useNow } from '../lib/hooks.js';
import { fmtClock } from '../lib/date.js';
import { suggest, sessionTotals, maxFor, stepFor, machineNext } from '../lib/stats.js';
import { totalXP, levelInfo } from '../lib/gamify.js';
import {
  completeSet, uncompleteSet, updateSet, fillSets, setCursor, adjustRest, skipRest, startRest, addSet, removeSet,
  finishWorkout, discardWorkout, restartWorkout, addExercise, restFor, endWarmup, startCooldown, endCooldown, restartWarmup, beginStretch,
} from '../lib/workout.js';
import TimedPhase from '../components/TimedPhase.jsx';
import { RollingClock, ShuffleText, ClickSpark, NumberTicker } from '../components/fx.jsx';
import { warmupPlan, stretchPlan, planSecs, POSTURE } from '../data/conditioning.js';
import { beep, buzz, fanfare, notify, keepAwake, unlockAudio, speak, spoken, stopVoice } from '../lib/feedback.js';
import { ExerciseModelMini, ExerciseNotes } from '../components/ExerciseModel.jsx';
import { Ring, Stepper, Sheet, Meter, confetti, toast } from '../components/ui.jsx';
import { ChevronDown, ChevronUp, Timer, Plus, Check, X, Trophy, Trash2, Info, PersonStanding, Target, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { MUSCLES } from '../data/exercises.js';
import { paceInfo } from '../lib/pace.js';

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
  const [formOpen, setFormOpen] = useState(true);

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
    if (s !== lastBeep.current && s === 10) speak('Ten seconds.');
    if (restLeft <= 0 && lastBeep.current !== 0) {
      beep(1046, 0.35, 0.3); buzz([120, 60, 120]);
      const cur = getState().active;
      const en = cur?.entries[cur.cur.e];
      const nx = en?.sets[cur.cur.s];
      if (nx) {
        const name = getState().exercises[en.exId].name;
        const reps = `${nx.r} ${Number(nx.r) === 1 ? "rep" : "reps"}`;
        const load = nx.w ? `${nx.w} kilos. ${reps}` : reps;
        speak(cur.cur.s === 0 ? `Next up, ${name}. ${load}.` : `Set ${cur.cur.s + 1}. ${load}. Go.`);
      }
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
        notify('Rest over. Get under it.', en ? getState().exercises[en.exId].name : 'Next set', 'rest');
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
  const pace = paceInfo(st, a, now);
  const left = pace.left;
  const behind = pace.delta !== null && pace.delta < -15000;
  const totals = a.entries.reduce((acc, en) => { acc.all += en.sets.length; acc.done += en.sets.filter((x) => x.done).length; return acc; }, { all: 0, done: 0 });
  const sg = ex ? suggest(st, entry.exId, entry.sets.length) : null;
  const ghost = sg?.ghost?.[s];

  const check = () => {
    unlockAudio();
    if (set.r === '' || set.r === 0) return toast('Enter your reps first', 'bad');
    const res = completeSet(e, s, { w: set.w, r: set.r });
    beep(880, 0.08);
    buzz([30]);
    if (res.cut) toast(`Behind the clock. Rest cut to ${res.rest}s.`, 'bad');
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
        <button className="icon-btn" onClick={onMinimize} aria-label="Minimize"><ChevronDown size={22} /></button>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="w-title">{a.title}</div>
          <div className="w-clock">
            <span className={'countdown' + (left < 0 ? ' over' : left < 5 * 60000 ? ' warn' : '')}>{left < 0 ? '+' : ''}{fmtClock(Math.abs(left))}</span>
            {pace.delta !== null && left > 0 && (
              <span className={'pace' + (behind ? ' behind' : '')}>{behind ? `Behind ${fmtClock(-pace.delta)}` : 'On pace'}</span>
            )}
            {left <= 0 && <span className="pace behind">Over time</span>}
          </div>
        </div>
        <button className={'icon-btn' + (st.settings.voice ? '' : ' ghost')} aria-pressed={!!st.settings.voice}
          aria-label={st.settings.voice ? 'Mute voice coach' : 'Turn on voice coach'}
          onClick={() => {
            const on = !st.settings.voice;
            setState((x) => ({ ...x, settings: { ...x.settings, voice: on } }));
            if (on) { unlockAudio(); setTimeout(() => speak('Voice coach on.'), 50); } else stopVoice();
            toast(on ? 'Voice coach on' : 'Voice coach off');
          }}>
          {st.settings.voice ? <Volume2 size={20} /> : <VolumeX size={20} color="var(--c-text-3)" />}
        </button>
        <button className="btn primary sm" onClick={() => setConfirmEnd(true)}>Finish</button>
      </header>
      <Meter pct={totals.done / Math.max(1, totals.all)} thin />

      {phase === 'lift' && <div className="ex-strip">
        {a.entries.map((en, i) => {
          const x = st.exercises[en.exId];
          const d = en.sets.filter((y) => y.done).length;
          return (
            <button key={i} className={'ex-pill' + (i === e ? ' on' : '') + (d === en.sets.length && d ? ' done' : '')}
              onClick={() => setCursor(i, Math.max(0, en.sets.findIndex((y) => !y.done)))}>
              <span>{x?.name}</span>
              <small>{String(i + 1).padStart(2, '0')}  {d}/{en.sets.length}</small>
            </button>
          );
        })}
        <button className="ex-pill add" onClick={() => setAddOpen(true)} aria-label="Add exercise"><Plus size={20} /></button>
      </div>}

      {phase === 'warmup' ? (
        <Warmup a={a} settings={st.settings} />
      ) : phase === 'cooldown' ? (
        <Cooldown a={a} exercises={st.exercises} settings={st.settings} onFinish={finish} />
      ) : resting ? (
        <div className="rest">
          <div className="label accent">Rest / {HYPE[(a.cur.e + a.cur.s) % HYPE.length]}</div>
          <div className="rest-ring">
            <Ring pct={restLeft / (a.restTotal * 1000)} size={250} stroke={4} color={restLeft < 10000 ? 'var(--c-danger)' : 'var(--c-accent)'}>
              <div className={'timer' + (restLeft < 4000 ? ' pulse' : '')}><RollingClock text={fmtClock(restLeft + 999)} /></div>
            </Ring>
          </div>
          <div className="adjust">
            <button className="btn" onClick={() => adjustRest(-15)}>-15s</button>
            <button className="btn primary" onClick={skipRest}>Skip rest</button>
            <button className="btn" onClick={() => adjustRest(15)}>+15s</button>
          </div>
          {nextEx && (
            <div className="panel">
              <div className="row gap">
                <ExerciseModelMini ex={nextEx} />
                <div className="grow">
                  <div className="label">{isNewExercise ? 'Next exercise' : 'Up next'}</div>
                  <div className="h3" style={{ margin: '6px 0' }}>{nextEx.name}</div>
                  <div className="small muted">Set {a.cur.s + 1} of {a.entries[a.cur.e].sets.length}  <span className="metric" style={{ color: 'var(--c-text)' }}>{a.entries[a.cur.e].sets[a.cur.s].w || 'BW'} x {a.entries[a.cur.e].sets[a.cur.s].r}</span></div>
                  {isNewExercise && <div className="label accent" style={{ marginTop: 6 }}>Set up the station now</div>}
                </div>
              </div>
              <ExerciseNotes ex={nextEx} />
            </div>
          )}
        </div>
      ) : a.allDone || !set ? (
        <div className="all-done">
          <div className="label accent">Session complete</div>
          <div className="done-mark">Every set<br />done.</div>
          <div className="stats3">
            <div><span className="metric">{totals.done}</span><span className="label">Sets</span></div>
            <div><span className="metric">{fmtClock(elapsed)}</span><span className="label">Time</span></div>
            <div><span className="metric">{a.entries.length}</span><span className="label">Lifts</span></div>
          </div>
          {stretchOn ? (
            <>
              <button className="btn primary block xl" onClick={goStretch}><PersonStanding size={20} /> Start 5-min stretch</button>
              <button className="btn block" onClick={finish}>Skip stretch and finish</button>
            </>
          ) : <button className="btn primary block xl" onClick={finish}>Finish and collect XP</button>}
          <button className="btn quiet block" onClick={() => setAddOpen(true)}><Plus size={16} /> Add a finisher</button>
        </div>
      ) : (
        <div className="focus">
          <div className="focus-head">
            <div className="grow">
              <div className="label">Exercise {String(e + 1).padStart(2, '0')} / {String(a.entries.length).padStart(2, '0')}</div>
              <h2 className="h2 ex-title">{ex.name}</h2>
              <div className="tags">
                {ex.primary.map((m) => <span key={m} className="tag accent">{MUSCLES[m]}</span>)}
                {ex.secondary.slice(0, 2).map((m) => <span key={m} className="tag">{MUSCLES[m]}</span>)}
              </div>
            </div>
            <ExerciseModelMini ex={ex} />
          </div>

          <div className="setsq" role="list" aria-label="Sets">
            {entry.sets.map((x, j) => (
              <button key={j} role="listitem" className={'sq' + (x.done ? ' done' : j === s ? ' on' : '') + (x.pr?.length ? ' pr' : '')}
                onClick={() => (x.done ? uncompleteSet(e, j) : setCursor(e, j))} aria-label={`Set ${j + 1}${x.done ? ' done' : ''}`}>
                {x.done ? <Check size={18} /> : j + 1}
              </button>
            ))}
            <button className="sq" onClick={() => addSet(e)} aria-label="Add set"><Plus size={18} /></button>
          </div>

          {sg && sg.mode !== 'add_reps' && (
            <div className={'coach ' + sg.mode}>
              <span className="label accent">{sg.mode === 'overload' ? 'Overload mode' : sg.mode === 'add_weight' ? 'Go heavier' : ex.baseline ? 'Benchmark' : 'First session'}</span>
              <b>{sg.headline}</b>
              {sg.tip && <div className="small muted">{sg.tip}</div>}
            </div>
          )}

          <div className="compare-row">
            <button className="cmp" disabled={!ghost} onClick={() => { fillSets(e, s, (j) => ({ w: sg.ghost[j].w, r: sg.ghost[j].r })); toast('Back to last time. Beat it when it feels good.'); }}>
              <span className="label">Last time</span>
              <span className="metric">{ghost ? `${ghost.w || 'BW'} x ${ghost.r}` : '--'}</span>
              {ghost && <span className="cmp-use">Tap to use</span>}
            </button>
            <button className="cmp beat" disabled={!sg?.targets?.[s]} onClick={() => fillSets(e, s, (j) => ({ w: sg.targets[j].w, r: sg.targets[j].r }))}>
              <span className="label">Beat it</span>
              <span className="metric">{sg?.targets?.[s] ? `${sg.targets[s].w || 'BW'} x ${sg.targets[s].r}` : '--'}</span>
              {sg?.targets?.[s] && <span className="cmp-use">Tap to use</span>}
            </button>
          </div>
          {ghost && Number(set.w) <= Number(ghost.w) && Number(set.r) <= Number(ghost.r) && set.r !== '' && (
            <div className="nudge">
              <span>Matching last time. Got one more in you?</span>
              <button className="btn sm" onClick={() => updateSet(e, s, { r: Number(set.r) + 1, edited: true })}>+1 rep</button>
            </div>
          )}

          <div className="numfields">
            {ex.equipment !== 'bodyweight' && (
              <Stepper label="Weight" unit="kg" step={stepFor(st, ex)} value={set.w} onChange={(v) => {
                const max = maxFor(st, ex);
                // +/- buttons walk the machine's real weights (77, 73, 69...); typing a number is left as typed.
                if (ex.equipment === 'machine' && v !== '' && set.w !== '' && Math.abs(Math.abs(v - set.w) - stepFor(st, ex)) < 0.01) v = machineNext(st, set.w, v > set.w ? 1 : -1);
                if (v > max) { toast(ex.equipment === 'machine' ? `Machine tops out at ${max} kg` : `Your max here is ${max} kg. Grab a dumbbell to go heavier.`, 'bad'); v = max; }
                updateSet(e, s, { w: v, edited: true });
              }} />
            )}
            <Stepper label="Reps" step={1} value={set.r} onChange={(v) => updateSet(e, s, { r: v, edited: true })} />
          </div>

          <ClickSpark>
          <button className="btn primary xl block split" onClick={check}>
            <span>Log set {s + 1}</span><span className="metric" style={{ fontSize: 15 }}>REST {restFor(st, entry.exId)}S</span>
          </button>
          </ClickSpark>

          {(ex.cues.length > 0 || ex.avoid.length > 0 || ex.note) && (
            <section className="panel form-panel">
              <button className="panel-head" onClick={() => setFormOpen((o) => !o)} aria-expanded={formOpen}>
                <span className="label accent">Form / max the rep</span>
                {formOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              {formOpen && <ExerciseNotes ex={ex} />}
            </section>
          )}

          <div className="set-table">
            {entry.sets.map((x, j) => (
              <div key={j} className={'set-line' + (x.done ? ' done' : '')}>
                <span className={'sq' + (x.done ? ' done' : j === s ? ' on' : '')}>{x.done ? <Check size={16} /> : j + 1}</span>
                <button className="set-val" onClick={() => setCursor(e, j)}>
                  <span>{x.w === '' ? '?' : x.w || 'BW'}</span><span className="x">x</span><span>{x.r}</span>
                  {x.pr?.length > 0 && <span className="pr-tag">{PR_LABEL[x.pr[0]]}</span>}
                </button>
                {!x.done && entry.sets.length > 1
                  ? <button className="icon-btn ghost" onClick={() => removeSet(e, j)} aria-label="Remove set"><X size={18} /></button>
                  : <span />}
              </div>
            ))}
          </div>
          <div className="row between">
            {!a.warmup?.done && st.settings.bagRounds > 0
              ? <button className="link" onClick={() => { unlockAudio(); restartWarmup(resumeAt(a.warmup?.secs)); }}><Target size={14} /> {a.warmup?.secs > 5 ? 'Resume bag warm-up' : 'Bag warm-up'}</button>
              : <button className="link" onClick={() => setNotesOpen(true)}><Info size={14} /> Form cues</button>}
            <button className="link" onClick={() => startRest(restFor(st, entry.exId))}><Timer size={14} /> Start rest</button>
          </div>
        </div>
      )}

      {prFlash && (
        <div className="pr-flash">
          <Trophy size={40} color="var(--c-accent)" />
          <div className="pr-big">{prFlash.label}</div>
          <div className="label">{prFlash.name}</div>
          <div className="metric">{prFlash.w || 'BW'} x {prFlash.r}</div>
          <div className="label accent">+50 XP</div>
        </div>
      )}

      {notesOpen && ex && (
        <Sheet title={ex.name} onClose={() => setNotesOpen(false)}>
          <ExerciseNotes ex={ex} />
          {!ex.cues.length && !ex.note && <p className="muted">No notes yet. Add cues in the Split tab.</p>}
        </Sheet>
      )}
      {addOpen && (
        <Sheet title="Add exercise" onClose={() => setAddOpen(false)}>
          <div>
            {Object.values(st.exercises).map((x) => (
              <button key={x.id} className="pick" onClick={() => { addExercise(x.id); setAddOpen(false); setCursor(a.entries.length, 0); }}>
                <span className="strong">{x.name}</span><span className="label">{x.primary.map((m) => MUSCLES[m]).join(' / ')}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {confirmEnd && (
        <Sheet title="End or restart?" onClose={() => setConfirmEnd(false)}>
          <p className="muted">{totals.done} of {totals.all} sets done. Unfinished sets are dropped.</p>
          {stretchOn && phase === 'lift' && <button className="btn primary block" onClick={() => { setConfirmEnd(false); goStretch(); }}><PersonStanding size={18} /> Stretch, then finish</button>}
          <button className={'btn block ' + (stretchOn && phase === 'lift' ? '' : 'primary')} onClick={() => { setConfirmEnd(false); finish(); }}>Finish and save now</button>
          <button className="btn block" onClick={() => { if (confirm('Restart from the beginning? Sets logged so far are cleared and the clock resets.')) { setConfirmEnd(false); unlockAudio(); restartWorkout(); speak('Starting over. Let\'s go.'); } }}><RotateCcw size={18} /> Restart workout</button>
          <button className="btn danger block" onClick={() => { if (confirm('Discard this whole workout?')) { discardWorkout(); onDone(); } }}><Trash2 size={18} /> Discard workout</button>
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
      <div className="label accent" style={{ marginTop: 'var(--s-5)' }}>{session.title}</div>
      <h1 className="h1" style={{ fontSize: 64, lineHeight: .9 }}>{prs.length ? `${prs.length} new PR${prs.length > 1 ? 's' : ''}` : 'Workout banked'}</h1>
      <div className="stats3">
        <div><span className="metric">{Math.round((session.end - session.start) / 60000)}</span><span className="label">Min</span></div>
        <div><span className="metric"><NumberTicker value={t.sets} /></span><span className="label">Sets</span></div>
        <div><span className="metric"><NumberTicker value={Math.round(t.volume)} duration={1200} /></span><span className="label">Kg moved</span></div>
      </div>
      <div className="panel">
        <div className="panel-head"><span className="metric accent" style={{ fontSize: 28 }}>+<NumberTicker value={session.xp} /> XP</span><span className="label">Level {after.level} / {after.title}</span></div>
        <Meter pct={shown} />
        {after.level > before.level && <div className="levelup">Level up / {after.level}</div>}
      </div>
      {(session.warmup?.rounds > 0 || session.cooldown?.complete) && (
        <div className="panel">
          {session.warmup?.rounds > 0 && <div className="panel-head"><span className="row gap-sm"><Target size={16} color="var(--c-accent)" />{session.warmup.rounds} bag round{session.warmup.rounds > 1 ? 's' : ''}</span><span className="metric accent">+{session.warmup.rounds * 15}</span></div>}
          {session.cooldown?.complete && <div className="panel-head"><span className="row gap-sm"><PersonStanding size={16} color="var(--c-accent)" />Stretch complete</span><span className="metric accent">+40</span></div>}
        </div>
      )}
      {prs.length > 0 && (
        <div className="panel">
          <div className="label">Records</div>
          {prs.map((p, i) => <div key={i} className="panel-head small"><span>{p.name}</span><span className="metric accent">{p.w || 'BW'} x {p.r}</span></div>)}
        </div>
      )}
      {unlocked.length > 0 && (
        <div className="coach overload">
          <span className="label accent">Overload level up</span>
          <div className="small">You maxed out: {unlocked.join(', ')}. Next session unlocks a harder technique since the machine can't go heavier.</div>
        </div>
      )}
      <button className="btn primary block xl" onClick={onClose}>Done</button>
    </div>
  );
}

// Pick the warm-up back up at the start of the segment you left it in.
function resumeAt(secs) {
  if (!secs) return 0;
  const segs = warmupPlan(getState().settings, getState().active?.start);
  let acc = 0;
  for (const sg of segs) { if (secs < acc + sg.secs) return acc; acc += sg.secs; }
  return 0;
}

const BAG_EX = (type, call) => ({ id: 'bag_' + (call || type), anim: 'combo:' + (call || 'Jab · Cross'), name: call, primary: [], secondary: [], cues: [], avoid: [], link: '', note: '' });

function Warmup({ a, settings }) {
  const segs = useMemo(() => warmupPlan(settings, a.start), [settings.bagRounds, settings.bagWork, settings.bagRest, a.start]);
  const result = (ps) => {
    const rounds = segs.filter((sg, i) => sg.kind === 'work' && (i < ps.idx || ps.done || (i === ps.idx && ps.t >= sg.secs / 2))).length;
    return { rounds, secs: Math.round(ps.el), done: ps.done };
  };
  return (
    <TimedPhase
      segs={segs}
      timer={a.timer}
      eyebrow="Muay Thai bag warm-up"
      skipLabel="Skip to lifting"
      announce={(ev, ps) => {
        const seg = ps.seg;
        const callText = (c) => c ? (c.say || spoken(c.call)) : '';
        if (ev === 'seg') {
          if (seg.kind === 'rest') {
            const nxt = segs[ps.idx + 1];
            return `Rest, ${seg.secs} seconds.${nxt?.calls ? ` Next round opens with ${callText(nxt.calls[0])}.` : ''}`;
          }
          return `${seg.label}. Fight! ${callText(seg.calls?.[0])}`;
        }
        if (ev === 'call') return callText(ps.call);
        if (ev === 'ten') return 'Ten seconds!';
        if (ev === 'soon') { const nxt = segs[ps.idx + 1]; return nxt ? `${nxt.label}. Get ready.` : ''; }
        if (ev === 'done') return 'Time! Warm-up done. Now lift.';
        return '';
      }}
      onComplete={(ps) => { endWarmup(result(ps)); toast('Warm-up done. Now lift.', 'good'); }}
      onSkip={(ps) => endWarmup(result(ps))}
      visual={(ps) => ps.seg.kind === 'rest' ? (
        <div className="call-panel"><div><div className="call">Breathe</div><span className="muted small">Shake out the arms, bounce on your toes.</span></div></div>
      ) : (
        <div className="call-panel">
          <ExerciseModelMini ex={BAG_EX(ps.call?.type || 'punch', ps.call?.call)} />
          <div className="grow">
            <div className="label accent">Call</div>
            <div className="call"><ShuffleText text={ps.call?.call || ''} /></div>
            <div className="muted small">{ps.call?.tip}</div>
            {ps.nextCall && <div className="small" style={{ marginTop: 6 }}><span className="label">Next in <span className="metric">{Math.ceil(ps.nextCall.at - ps.t)}s</span></span> {ps.nextCall.call}</div>}
          </div>
        </div>
      )}
    />
  );
}

function StretchSetup({ settings, onStart, onSkip }) {
  const [where, setWhere] = useState(settings.stretchWhere || 'mat');
  const [posture, setPosture] = useState(false);
  const extra = Math.round(planSecs(POSTURE.filter((x) => x.where === 'any' || x.where === where).flatMap((x) => (x.sides ? [x, x] : [x]))) / 60);
  return (
    <div className="phase calm stretch-setup">
      <div className="label accent">Cool-down stretch</div>
      <h2 className="h2">How are you stretching?</h2>
      <div className="seg full big">
        <button className={where === 'mat' ? 'on' : ''} onClick={() => setWhere('mat')}>On the mat</button>
        <button className={where === 'stand' ? 'on' : ''} onClick={() => setWhere('stand')}>Standing</button>
      </div>
      <label className="setting">
        <span>Shoulders feel sore? Add posture stretches <span className="muted">(+{extra} min)</span></span>
        <input type="checkbox" checked={posture} onChange={(e) => setPosture(e.target.checked)} />
      </label>
      <button className="btn primary xl block" onClick={() => onStart({ where, posture })}>Start stretch</button>
      <button className="btn quiet block" onClick={onSkip}>Skip stretch & finish</button>
    </div>
  );
}

function Cooldown({ a, exercises, settings, onFinish }) {
  const o = a.cooldownOpts;
  const segs = useMemo(() => stretchPlan(exercises, a.entries, { didBag: !!a.warmup?.rounds, where: o?.where, posture: o?.posture }), [a.id, o?.where, o?.posture]);
  const done = (ps, complete) => { endCooldown({ complete, secs: Math.round(ps.el) }); onFinish(); };
  if (!o) return <StretchSetup settings={settings} onStart={(opts) => { unlockAudio(); beginStretch(opts); }} onSkip={() => { endCooldown({ complete: false, secs: 0 }); onFinish(); }} />;
  return (
    <TimedPhase
      segs={segs}
      timer={a.timer}
      eyebrow={`Cool-down stretch / ${Math.round(planSecs(segs) / 60)} min`}
      calm
      announce={(ev, ps) => {
        if (ev === 'seg') return ps.seg.sub === 'Right side' ? 'Switch sides.' : `${ps.seg.label}. ${ps.seg.stretch.cue}`;
        if (ev === 'done') return 'Stretch done. Good session.';
        return '';
      }}
      skipLabel="End stretch & finish"
      onComplete={(ps) => done(ps, true)}
      onSkip={(ps) => done(ps, ps.el >= planSecs(segs) * 0.8)}
      visual={(ps) => (
        <div className="call-panel">
          <div className="step-no">{String(segs.filter((x, i) => i <= ps.idx && (i === 0 || x.stretch !== segs[i - 1].stretch)).length).padStart(2, '0')}</div>
          <div className="grow">
            <div className="call"><ShuffleText text={ps.seg.stretch.name} /></div>
            <div className="muted small">{ps.seg.stretch.cue}</div>
          </div>
        </div>
      )}
    />
  );
}
