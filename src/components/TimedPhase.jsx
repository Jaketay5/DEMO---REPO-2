import { useEffect, useRef } from 'react';
import { useNow } from '../lib/hooks.js';
import { fmtClock } from '../lib/date.js';
import { timerElapsed, pauseTimer, resumeTimer, jumpTimer } from '../lib/workout.js';
import { beep, buzz, speak } from '../lib/feedback.js';
import { planSecs } from '../data/conditioning.js';
import { Ring } from './ui.jsx';
import { RollingClock } from './fx.jsx';
import { Pause, Play, SkipForward, ArrowRight } from 'lucide-react';

// Drives a list of timed segments from the persisted workout timer.
export function phaseState(segs, timer, now) {
  const el = Math.max(0, timerElapsed(timer, now));
  const total = planSecs(segs);
  let acc = 0, idx = segs.length - 1;
  for (let i = 0; i < segs.length; i++) {
    if (el < acc + segs[i].secs) { idx = i; break; }
    acc += segs[i].secs;
  }
  if (el >= total) acc = total - segs[segs.length - 1].secs;
  const seg = segs[idx];
  const t = Math.min(seg.secs, el - acc);
  const call = seg.calls ? [...seg.calls].reverse().find((c) => c.at <= t) : null;
  const nextCall = seg.calls?.find((c) => c.at > t);
  return { el, total, idx, seg, t, left: seg.secs - t, call, nextCall, done: el >= total };
}

export default function TimedPhase({ segs, timer, eyebrow, skipLabel, onComplete, onSkip, visual, calm = false, announce }) {
  const now = useNow(200);
  const ps = phaseState(segs, timer, now);
  const paused = !!timer.pausedAt;
  const marks = useRef({ idx: ps.idx, call: ps.call?.at, sec: Math.ceil(ps.left), fired: false });
  const say = (ev) => { const t = announce?.(ev, ps); if (t) speak(t); };

  // Opening call-out when the phase starts fresh (not when reopened mid-round).
  useEffect(() => { if (ps.el < 1.5 && !paused) say('seg'); }, []);

  useEffect(() => {
    const m = marks.current;
    if (ps.done) {
      if (!m.fired) { m.fired = true; beep(1046, 0.4, 0.3); buzz([150, 80, 150]); say('done'); onComplete(ps); }
      return;
    }
    const sec = Math.ceil(ps.left);
    if (ps.idx !== m.idx) { beep(ps.seg.kind === 'rest' ? 520 : 988, 0.35, 0.3); buzz([120, 60, 120]); say('seg'); }
    else if (ps.call && ps.call.at !== m.call && ps.call.at > 0) { beep(784, 0.12); buzz([50]); say('call'); }
    else if (sec !== m.sec && !paused) {
      if (sec === 10 && ps.seg.secs > 20 && ps.seg.kind === 'work') say('ten');
      if (sec === 6 && ps.seg.kind === 'rest') say('soon');
    }
    if (sec !== m.sec && sec <= 3 && sec >= 1 && !paused) beep(660, 0.08);
    m.idx = ps.idx; m.call = ps.call?.at; m.sec = sec;
  }, [ps.idx, ps.call?.at, Math.ceil(ps.left), ps.done]);

  const next = segs[ps.idx + 1];
  const isRest = ps.seg.kind === 'rest';
  return (
    <div className={'phase' + (isRest ? ' resting' : '') + (calm ? ' calm' : '')}>
      <div className="row between gap">
        <div className="label accent">{eyebrow}</div>
        <span className="label metric">{fmtClock((ps.total - ps.el) * 1000)} left</span>
      </div>
      <div className="phase-track">
        {segs.map((s, i) => <i key={i} className={(s.kind === 'rest' ? 'r ' : '') + (i < ps.idx ? 'done' : i === ps.idx ? 'on' : '')} style={{ flex: s.secs }} />)}
      </div>
      <div className="phase-main">
        <div className="phase-head">
          <h2 className="h2">{ps.seg.label}</h2>
          <div className="label" style={{ marginTop: 6 }}>{ps.seg.sub}</div>
        </div>
        <Ring pct={ps.left / ps.seg.secs} size={220} stroke={4} color={!calm && !isRest && ps.left < 10 ? 'var(--c-danger)' : isRest ? 'var(--c-text-2)' : 'var(--c-accent)'}>
          <div className={'timer' + (ps.left < 4 && !paused && !calm ? ' pulse' : '')}><RollingClock text={fmtClock(Math.ceil(ps.left) * 1000)} /></div>
        </Ring>
      </div>
      {visual?.(ps)}
      {next && <div className="small muted">Next <span className="strong" style={{ color: 'var(--c-text)' }}>{next.label}</span>{next.sub ? ` / ${next.sub}` : ''}</div>}
      <div className="adjust" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <button className="btn" onClick={paused ? resumeTimer : pauseTimer}>{paused ? <><Play size={18} /> Resume</> : <><Pause size={18} /> Pause</>}</button>
        <button className="btn" onClick={() => jumpTimer(ps.left)}><SkipForward size={18} /> Skip</button>
      </div>
      <button className="btn quiet block" onClick={() => onSkip(ps)}>{skipLabel} <ArrowRight size={16} /></button>
    </div>
  );
}
