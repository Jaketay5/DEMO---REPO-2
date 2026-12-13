import { useEffect, useRef } from 'react';
import { useNow } from '../lib/hooks.js';
import { fmtClock } from '../lib/date.js';
import { timerElapsed, pauseTimer, resumeTimer, jumpTimer } from '../lib/workout.js';
import { beep, buzz } from '../lib/feedback.js';
import { planSecs } from '../data/conditioning.js';
import { Ring } from './ui.jsx';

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

export default function TimedPhase({ segs, timer, eyebrow, skipLabel, onComplete, onSkip, visual, calm = false }) {
  const now = useNow(200);
  const ps = phaseState(segs, timer, now);
  const paused = !!timer.pausedAt;
  const marks = useRef({ idx: ps.idx, call: ps.call?.at, sec: Math.ceil(ps.left), fired: false });

  useEffect(() => {
    const m = marks.current;
    if (ps.done) {
      if (!m.fired) { m.fired = true; beep(1046, 0.4, 0.3); buzz([150, 80, 150]); onComplete(ps); }
      return;
    }
    if (ps.idx !== m.idx) { beep(ps.seg.kind === 'rest' ? 520 : 988, 0.35, 0.3); buzz([120, 60, 120]); }
    else if (ps.call && ps.call.at !== m.call && ps.call.at > 0) { beep(784, 0.12); buzz([50]); }
    const sec = Math.ceil(ps.left);
    if (sec !== m.sec && sec <= 3 && sec >= 1 && !paused) beep(660, 0.08);
    m.idx = ps.idx; m.call = ps.call?.at; m.sec = sec;
  }, [ps.idx, ps.call?.at, Math.ceil(ps.left), ps.done]);

  const next = segs[ps.idx + 1];
  const isRest = ps.seg.kind === 'rest';
  return (
    <div className={'phase' + (isRest ? ' resting' : '') + (calm ? ' calm' : '')}>
      <div className="row between">
        <div className="eyebrow">{eyebrow}</div>
        <span className="mono small muted">{fmtClock((ps.total - ps.el) * 1000)} left total</span>
      </div>
      <div className="phase-dots">
        {segs.map((s, i) => <i key={i} className={(s.kind === 'rest' ? 'r ' : '') + (i < ps.idx ? 'done' : i === ps.idx ? 'on' : '')} style={{ flex: s.secs }} />)}
      </div>
      <div className="phase-main">
        <div className="phase-head">
          <h2 className="h2">{ps.seg.label}</h2>
          <div className="muted">{ps.seg.sub}</div>
        </div>
        <Ring pct={ps.left / ps.seg.secs} size={190} stroke={12} color={isRest || calm ? 'var(--accent)' : ps.left < 10 ? 'var(--bad)' : 'var(--hot)'}>
          <div className={'rest-time mono' + (ps.left < 4 && !paused ? ' pulse' : '')}>{fmtClock(Math.ceil(ps.left) * 1000)}</div>
        </Ring>
      </div>
      {visual?.(ps)}
      {next && <div className="muted small center">Next: <b>{next.label}</b>{next.sub ? ` · ${next.sub}` : ''}</div>}
      <div className="row gap center-row">
        <button className="btn ghost" onClick={paused ? resumeTimer : pauseTimer}>{paused ? '▶ Resume' : '❚❚ Pause'}</button>
        <button className="btn ghost" onClick={() => jumpTimer(ps.left)}>Skip ⏭</button>
      </div>
      <button className="link center" onClick={() => onSkip(ps)}>{skipLabel}</button>
    </div>
  );
}
