import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Pause, Play, SkipBack, Check, Trophy } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { useNow } from '../lib/hooks.js';
import { fmtClock } from '../lib/date.js';
import { ABS_AMRAP } from '../data/amrap.js';
import { amrapLeft, amrapNext, amrapBack, amrapPause, amrapResume, finishAmrap, discardAmrap, amrapScore, bestAmrap } from '../lib/amrap.js';
import { beep, buzz, speak, unlockAudio, keepAwake } from '../lib/feedback.js';
import { Ring, toast, confetti } from '../components/ui.jsx';
import { RollingClock, ClickSpark, NumberTicker } from '../components/fx.jsx';

const say = (m) => `${m.n} ${m.name}.`;

export default function Amrap({ onMinimize, onDone }) {
  const st = useStore();
  const a = st.amrapActive;
  const now = useNow(250);
  const [result, setResult] = useState(null);
  const marks = useRef({ sec: null, fired: false });
  const best = bestAmrap(st);

  useEffect(() => { keepAwake(true); return () => keepAwake(false); }, []);

  const left = a ? Math.max(0, amrapLeft(a, now)) : 0;
  const sec = Math.ceil(left);

  // Time calls and the final bell.
  useEffect(() => {
    if (!a || a.timer.pausedAt) return;
    const m = marks.current;
    if (sec !== m.sec) {
      if (sec === 300) speak('Five minutes left.');
      if (sec === 60) speak('One minute left. Empty the tank.');
      if (sec === 10) speak('Ten seconds!');
      if (sec <= 3 && sec >= 1) beep(660, 0.08);
      m.sec = sec;
    }
    if (left <= 0 && !m.fired) {
      m.fired = true;
      beep(1046, 0.5, 0.3); buzz([200, 80, 200]);
      speak('Time! Abs done.');
      end();
    }
  }, [sec, left <= 0]);

  const end = () => {
    const prevBest = best;
    const rec = finishAmrap();
    if (!rec) return;
    if (rec.score > prevBest && prevBest > 0) { confetti(); toast(`New best: ${rec.rounds} rounds + ${rec.moves}`, 'good'); }
    setResult({ ...rec, prevBest });
  };

  if (result) return <Summary r={result} onClose={onDone} />;
  if (!a) return null;

  const mv = ABS_AMRAP.moves[a.idx];
  const nextMv = ABS_AMRAP.moves[(a.idx + 1) % ABS_AMRAP.moves.length];
  const paused = !!a.timer.pausedAt;

  const done = () => {
    unlockAudio();
    const newRound = amrapNext();
    buzz([30]);
    if (newRound) { beep(988, 0.25, 0.3); speak(`Round ${a.round + 1}. ${say(ABS_AMRAP.moves[0])}`); }
    else { beep(880, 0.08); speak(say(nextMv)); }
  };

  return (
    <div className="workout amrap">
      <header className="w-top">
        <button className="icon-btn" onClick={onMinimize} aria-label="Minimize"><ChevronDown size={22} /></button>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="w-title">Abs AMRAP / at home</div>
          <div className="label">{best ? `Best ${fmtScore(best)}` : 'First go. Set the bar.'}</div>
        </div>
        <button className="btn primary sm" onClick={() => { if (confirm('End now and save your rounds?')) end(); }}>Finish</button>
      </header>

      <div className="phase">
        <div className="row between gap">
          <div className="label accent">Round {a.round}</div>
          <span className="label metric">{fmtScore(amrapScore(a))} done</span>
        </div>
        <div className="phase-track">
          {ABS_AMRAP.moves.map((m, i) => <i key={i} className={i < a.idx ? 'done' : i === a.idx ? 'on' : ''} style={{ flex: 1 }} />)}
        </div>
        <div className="phase-main">
          <Ring pct={left / (ABS_AMRAP.mins * 60)} size={200} stroke={4} color={left < 60 ? 'var(--c-danger)' : 'var(--c-accent)'}>
            <div className={'timer' + (left < 4 && !paused ? ' pulse' : '')}><RollingClock text={fmtClock(sec * 1000)} /></div>
          </Ring>
        </div>
        <div className="call-panel">
          <div className="step-no">{mv.n}</div>
          <div className="grow">
            <div className="call">{mv.name}</div>
            <div className="muted small">{mv.cue}</div>
          </div>
        </div>
        <div className="small muted">Next <span className="strong" style={{ color: 'var(--c-text)' }}>{nextMv.n} {nextMv.name}</span></div>
        <ClickSpark>
          <button className="btn primary xl block split" onClick={done} disabled={paused}>
            <span><Check size={20} /> Done</span><span className="metric" style={{ fontSize: 15 }}>{mv.n} {mv.name.toUpperCase()}</span>
          </button>
        </ClickSpark>
        <div className="adjust" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button className="btn" onClick={amrapBack}><SkipBack size={18} /> Back</button>
          <button className="btn" onClick={paused ? amrapResume : amrapPause}>{paused ? <><Play size={18} /> Resume</> : <><Pause size={18} /> Pause</>}</button>
        </div>
        <button className="btn quiet block" onClick={() => { if (confirm('Throw this one away?')) { discardAmrap(); onDone(); } }}>Discard</button>
      </div>
    </div>
  );
}

export const fmtScore = (x) => {
  const r = Math.floor(x + 1e-9), m = Math.round((x - r) * ABS_AMRAP.moves.length);
  return m ? `${r} rounds + ${m}` : `${r} rounds`;
};

function Summary({ r, onClose }) {
  const pb = r.score > r.prevBest;
  return (
    <div className="workout amrap">
      <div className="phase" style={{ textAlign: 'center' }}>
        <div className="label accent">Abs AMRAP done</div>
        <div className="amrap-big"><NumberTicker value={r.rounds} /></div>
        <div className="h3">rounds{r.moves ? ` + ${r.moves} moves` : ''}</div>
        {pb && <div className="row gap-sm" style={{ justifyContent: 'center' }}><Trophy size={18} color="var(--c-accent)" /><span className="label accent">{r.prevBest ? 'New best' : 'First benchmark set'}</span></div>}
        <div className="muted">+{r.xp} XP. Counted as ab work on your body map.</div>
        <button className="btn primary xl block" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
