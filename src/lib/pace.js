// Session pacing against the countdown (settings.sessionGoalMin).
// Assumes ~45 s under the bar per set plus that exercise's rest.
import { timerElapsed } from './timer.js';

export const SET_WORK = 45;

export const warmupSecs = (s) => (s.warmup ? s.bagRounds * s.bagWork + Math.max(0, s.bagRounds - 1) * s.bagRest : 0);
export const stretchSecs = (s) => (s.stretch ? 300 : 0);

const setSecs = (st, exId) => SET_WORK + (st.exercises[exId]?.rest || 90);

// Planned minutes for a plan day, start to finish.
export function planMinutes(st, day) {
  const lift = day.items.reduce((a, it) => a + it.sets * setSecs(st, it.exId), 0);
  return Math.round((warmupSecs(st.settings) + lift + stretchSecs(st.settings)) / 60);
}

// delta > 0: ahead of pace (ms spare). delta < 0: behind.
export function paceInfo(st, a, now = Date.now()) {
  const S = st.settings;
  const end = a.start + S.sessionGoalMin * 60000;
  const left = end - now;
  const phase = a.phase || 'lift';
  if (phase === 'cooldown') return { left, delta: null, setsLeft: 0 };
  let need = 0, setsLeft = 0;
  for (const en of a.entries) for (const x of en.sets) if (!x.done) { need += setSecs(st, en.exId) * 1000; setsLeft++; }
  if (phase === 'warmup' && a.timer) need += Math.max(0, warmupSecs(S) - timerElapsed(a.timer, now)) * 1000;
  if (a.restUntil && a.restUntil > now) need += a.restUntil - now;
  const delta = end - stretchSecs(S) * 1000 - now - need;
  return { left, delta, setsLeft };
}
