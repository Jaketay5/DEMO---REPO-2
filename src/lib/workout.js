import { getState, setState, uid } from './store.js';
import { suggest, exerciseHistory, bests, setPRs, addSetToBests, isCapped } from './stats.js';
import { sessionXP, weekStreak } from './gamify.js';
import { paceInfo } from './pace.js';

export function startWorkout(dayId) {
  const st = getState();
  const day = st.plan.find((d) => d.id === dayId) || st.plan[0];
  const entries = day.items
    .filter((it) => st.exercises[it.exId])
    .map((it) => {
      const sg = suggest(st, it.exId, it.sets);
      return { exId: it.exId, sets: sg.targets.map((t) => ({ w: t.w === '' ? '' : t.w, r: t.r, done: false })) };
    });
  setState((s) => ({
    ...s,
    active: {
      id: uid(), dayId: day.id, title: `${day.code} · ${day.title}`, start: Date.now(), entries, cur: { e: 0, s: 0 }, restUntil: null, restTotal: 0,
      phase: st.settings.warmup ? 'warmup' : 'lift', timer: newTimer(), warmup: null, cooldown: null,
    },
  }));
}

const newTimer = () => ({ startedAt: Date.now(), pausedAt: null, offset: 0 });

// Timed phases (bag warm-up, stretch). Clock survives minimising and reloads.
export { timerElapsed } from './timer.js';
export const pauseTimer = () => mapActive((a) => (a.timer.pausedAt ? a : { ...a, timer: { ...a.timer, pausedAt: Date.now() } }));
export const resumeTimer = () => mapActive((a) => (!a.timer.pausedAt ? a : { ...a, timer: { ...a.timer, offset: a.timer.offset + Date.now() - a.timer.pausedAt, pausedAt: null } }));
export const jumpTimer = (sec) => mapActive((a) => ({ ...a, timer: { ...a.timer, offset: a.timer.offset - sec * 1000 } }));

export function endWarmup(result) {
  mapActive((a) => ({ ...a, phase: 'lift', warmup: result, timer: newTimer() }));
}
// Back into the bag warm-up. fromSecs > 0 picks up where you left it.
export function restartWarmup(fromSecs = 0) {
  mapActive((a) => ({ ...a, phase: 'warmup', timer: { ...newTimer(), startedAt: Date.now() - fromSecs * 1000 }, restUntil: null }));
}
export function startCooldown() {
  mapActive((a) => ({ ...a, phase: 'cooldown', timer: newTimer(), restUntil: null, cooldownOpts: null }));
}
// Chosen on the stretch setup card: where = 'mat' | 'stand', posture = add the sore-shoulder set.
export function beginStretch(opts) {
  setState((s) => ({ ...s, settings: { ...s.settings, stretchWhere: opts.where } }));
  mapActive((a) => ({ ...a, cooldownOpts: opts, timer: newTimer() }));
}
export function endCooldown(result) {
  mapActive((a) => ({ ...a, cooldown: result }));
}

const mapActive = (fn) => setState((s) => (s.active ? { ...s, active: fn(s.active, s) } : s));

export function updateSet(e, si, patch) {
  mapActive((a) => ({
    ...a,
    entries: a.entries.map((en, i) => (i !== e ? en : { ...en, sets: en.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) })),
  }));
}

function nextCursor(entries, from) {
  // first undone set after `from`, wrapping around to catch skipped sets
  const flat = [];
  entries.forEach((en, e) => en.sets.forEach((x, s) => flat.push({ e, s, done: x.done })));
  const idx = flat.findIndex((f) => f.e === from.e && f.s === from.s);
  const order = [...flat.slice(idx + 1), ...flat.slice(0, idx + 1)];
  return order.find((f) => !f.done) || null;
}

export function restFor(st, exId) {
  const ex = st.exercises[exId];
  const lvl = st.overload?.[exId] || 0;
  return lvl === 3 ? Math.min(60, ex.rest) : ex.rest;
}

// Returns { prs: [...] } so the UI can celebrate
export function completeSet(e, si, { w, r }) {
  const st = getState();
  const a = st.active;
  const en = a.entries[e];
  const hist = exerciseHistory(st, en.exId, a.id);
  const b = bests(hist);
  a.entries.forEach((x) => x.exId === en.exId && x.sets.forEach((y, j) => y.done && !(x === en && j === si) && addSetToBests(b, y)));
  const set = { w: Number(w) || 0, r: Number(r) || 0 };
  const prs = setPRs(b, set, hist.length > 0);
  const entries = a.entries.map((x, i) => (i !== e ? x : { ...x, sets: x.sets.map((y, j) => (j === si ? { ...y, ...set, done: true, ts: Date.now(), pr: prs } : y)) }));
  // Carry this set's weight and reps into the later sets you haven't touched yet.
  const later = entries[e].sets;
  for (let j = si + 1; j < later.length; j++) if (!later[j].done && !later[j].edited) later[j] = { ...later[j], w: set.w, r: set.r };
  const cur = nextCursor(entries, { e, s: si });
  let rest = cur ? restFor(st, en.exId) : 0;
  // Behind the countdown? Trim this rest (max 30 s, never under 45 s) to claw time back.
  let cut = 0;
  if (cur && st.settings.paceRest && rest > 45) {
    const { delta, setsLeft } = paceInfo(st, { ...a, entries, restUntil: null });
    if (delta !== null && delta < 0 && setsLeft) {
      cut = Math.min(30, rest - 45, Math.ceil(-delta / 1000 / setsLeft / 5) * 5);
      rest -= cut;
    }
  }
  setState((s) => ({
    ...s,
    active: { ...a, entries, cur: cur ? { e: cur.e, s: cur.s } : a.cur, restUntil: cur && s.settings.autoRest ? Date.now() + rest * 1000 : null, restTotal: rest, allDone: !cur },
  }));
  return { prs, next: cur, cut, rest };
}

// Fill this set and the later unlogged sets of an exercise with given numbers (e.g. last time's).
export function fillSets(e, from, pick) {
  mapActive((a) => ({
    ...a,
    entries: a.entries.map((en, i) => (i !== e ? en : {
      ...en,
      sets: en.sets.map((x, j) => (j < from || x.done ? x : { ...x, ...pick(j), edited: false })),
    })),
  }));
}

export function uncompleteSet(e, si) {
  updateSet(e, si, { done: false, pr: [] });
  mapActive((a) => ({ ...a, cur: { e, s: si }, allDone: false }));
}

export const setCursor = (e, s) => mapActive((a) => ({ ...a, cur: { e, s }, restUntil: null }));
export const adjustRest = (sec) => mapActive((a) => (a.restUntil ? { ...a, restUntil: a.restUntil + sec * 1000, restTotal: Math.max(1, a.restTotal + sec) } : a));
export const skipRest = () => mapActive((a) => ({ ...a, restUntil: null }));
export const startRest = (sec) => mapActive((a) => ({ ...a, restUntil: Date.now() + sec * 1000, restTotal: sec }));

export function addSet(e) {
  mapActive((a) => ({
    ...a,
    entries: a.entries.map((en, i) => {
      if (i !== e) return en;
      const last = en.sets[en.sets.length - 1] || { w: '', r: 10 };
      return { ...en, sets: [...en.sets, { w: last.w, r: last.r, done: false }] };
    }),
    allDone: false,
  }));
}

export function removeSet(e, si) {
  mapActive((a) => {
    const entries = a.entries.map((en, i) => (i !== e ? en : { ...en, sets: en.sets.filter((_, j) => j !== si) }));
    const cur = nextCursor(entries, { e: Math.min(e, entries.length - 1), s: Math.max(0, si - 1) }) || a.cur;
    return { ...a, entries, cur };
  });
}

export function addExercise(exId) {
  const st = getState();
  const sg = suggest(st, exId, 3);
  mapActive((a) => ({ ...a, entries: [...a.entries, { exId, sets: sg.targets.map((t) => ({ w: t.w, r: t.r, done: false })) }], allDone: false }));
}

// Throw away this attempt and start the same day again: fresh 40-min clock, warm-up first.
export function restartWorkout() {
  const a = getState().active;
  if (a) startWorkout(a.dayId);
}

export function discardWorkout() {
  setState((s) => ({ ...s, active: null }));
}

export function finishWorkout() {
  const st = getState();
  const a = st.active;
  if (!a) return null;
  const entries = a.entries
    .map((en) => ({ exId: en.exId, sets: en.sets.filter((x) => x.done) }))
    .filter((en) => en.sets.length);
  const session = { id: a.id, dayId: a.dayId, title: a.title, start: a.start, end: Date.now(), entries, warmup: a.warmup || null, cooldown: a.cooldown || null };
  const { streak } = weekStreak(st);
  session.xp = entries.length || session.warmup ? sessionXP(session, { streak, goalMin: st.settings.sessionGoalMin }) : 0;

  // Overload ladder: at machine max, hitting the rep ceiling on every set unlocks the next technique
  const overload = { ...st.overload };
  const unlocked = [];
  for (const en of entries) {
    const ex = st.exercises[en.exId];
    const lvl = overload[en.exId] || 0;
    const ceiling = lvl === 0 ? 20 : 15;
    if (en.sets.every((x) => isCapped(st, ex, x.w) && x.r >= ceiling)) {
      overload[en.exId] = lvl + 1;
      unlocked.push(ex.name);
    }
  }
  setState((s) => ({ ...s, active: null, sessions: entries.length || session.warmup ? [...s.sessions, session] : s.sessions, overload }));
  return { session, unlocked };
}
