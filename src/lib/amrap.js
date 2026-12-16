import { getState, setState, uid } from './store.js';
import { ABS_AMRAP } from '../data/amrap.js';
import { timerElapsed } from './timer.js';

// Running AMRAP lives in state.amrapActive so it survives minimising and reloads:
// { id, start, timer: { startedAt, pausedAt, offset }, round, idx }
const map = (fn) => setState((s) => (s.amrapActive ? { ...s, amrapActive: fn(s.amrapActive) } : s));

export const amrapLeft = (a, now = Date.now()) => ABS_AMRAP.mins * 60 - timerElapsed(a.timer, now);

export function startAmrap() {
  const now = Date.now();
  setState((s) => ({ ...s, amrapActive: { id: uid(), start: now, timer: { startedAt: now, pausedAt: null, offset: 0 }, round: 1, idx: 0 } }));
}
// Done with the current move: on to the next, and a new round after the last one.
export function amrapNext() {
  let newRound = false;
  map((a) => {
    const last = a.idx >= ABS_AMRAP.moves.length - 1;
    newRound = last;
    return last ? { ...a, idx: 0, round: a.round + 1 } : { ...a, idx: a.idx + 1 };
  });
  return newRound;
}
export function amrapBack() {
  map((a) => (a.idx > 0 ? { ...a, idx: a.idx - 1 } : a.round > 1 ? { ...a, idx: ABS_AMRAP.moves.length - 1, round: a.round - 1 } : a));
}
export const amrapPause = () => map((a) => (a.timer.pausedAt ? a : { ...a, timer: { ...a.timer, pausedAt: Date.now() } }));
export const amrapResume = () => map((a) => (!a.timer.pausedAt ? a : { ...a, timer: { ...a.timer, offset: a.timer.offset + Date.now() - a.timer.pausedAt, pausedAt: null } }));

// Rounds as a decimal: 3 full rounds and 4 of 8 moves = 3.5.
export const amrapScore = (a) => a.round - 1 + a.idx / ABS_AMRAP.moves.length;

export function finishAmrap() {
  const a = getState().amrapActive;
  if (!a) return null;
  const rounds = a.round - 1, moves = a.idx;
  const score = amrapScore(a);
  const secs = Math.round(Math.min(ABS_AMRAP.mins * 60, timerElapsed(a.timer)));
  const xp = Math.round(30 + 10 * score);
  const rec = { id: a.id, kind: ABS_AMRAP.id, start: a.start, end: Date.now(), rounds, moves, score, secs, xp };
  setState((s) => ({ ...s, amraps: [...(s.amraps || []), rec], amrapActive: null }));
  return rec;
}
export const discardAmrap = () => setState((s) => ({ ...s, amrapActive: null }));

export const bestAmrap = (st) => (st.amraps || []).reduce((b, x) => Math.max(b, x.score), 0);
