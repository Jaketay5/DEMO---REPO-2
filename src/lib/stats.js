import { ABS_AMRAP } from '../data/amrap.js';
import { DAY, weekStart } from './date.js';

export const e1rm = (w, r) => (r > 0 ? (w > 0 ? w * (1 + r / 30) : r) : 0);
const EPS = 0.001;

export const OVERLOAD_LADDER = [
  { name: 'Rep climb', tip: 'Add reps at the machine max until you hit 20 on every set.' },
  { name: 'Slow negatives', tip: 'Lower every rep for 3 full seconds (tempo 3-0-1).' },
  { name: 'Pause reps', tip: 'Pause 1 second at the bottom, chest/muscle fully stretched, no bounce.' },
  { name: 'Short rest', tip: 'Cut rest to 60 seconds between sets. Same reps, less recovery.' },
  { name: 'Rest-pause', tip: 'Last set: hit failure, rack it for 15 s, then 2 more mini-sets.' },
  { name: '1.5 reps', tip: 'Full rep, then half rep from the bottom = 1 rep. Brutal.' },
  { name: 'Drop set', tip: 'Last set: to failure, strip to ~60%, go to failure again.' },
];

export function finishedSessions(state) {
  return state.sessions.filter((s) => s.end).sort((a, b) => a.start - b.start);
}

export function exerciseHistory(state, exId, excludeId) {
  const out = [];
  for (const s of finishedSessions(state)) {
    if (s.id === excludeId) continue;
    for (const e of s.entries) {
      if (e.exId !== exId) continue;
      const sets = e.sets.filter((x) => x.done);
      if (sets.length) out.push({ sessionId: s.id, date: s.start, sets, score: scoreSets(sets) });
    }
  }
  return out;
}

export function scoreSets(sets) {
  let topW = 0, best = 0, volume = 0, reps = 0;
  for (const s of sets) {
    topW = Math.max(topW, s.w);
    best = Math.max(best, e1rm(s.w, s.r));
    volume += s.w * s.r;
    reps += s.r;
  }
  const repsAtTop = sets.filter((s) => s.w === topW).reduce((a, s) => a + s.r, 0);
  return { topW, e1rm: best, volume, reps, repsAtTop };
}

export function bests(history) {
  const b = { maxW: 0, maxE1rm: 0, maxVolume: 0, repsAtW: {} };
  for (const h of history) {
    b.maxVolume = Math.max(b.maxVolume, h.score.volume);
    for (const s of h.sets) {
      b.maxW = Math.max(b.maxW, s.w);
      b.maxE1rm = Math.max(b.maxE1rm, e1rm(s.w, s.r));
      b.repsAtW[s.w] = Math.max(b.repsAtW[s.w] || 0, s.r);
    }
  }
  return b;
}

// Which PRs would this set be, compared with everything before it (history + earlier sets this session)?
export function setPRs(b, set, hasHistory) {
  if (!hasHistory || !set.r) return [];
  const prs = [];
  if (set.w > b.maxW + EPS) prs.push('weight');
  // rep PR: more reps than ever at this weight or heavier
  const bestReps = Object.entries(b.repsAtW)
    .filter(([w]) => Number(w) >= set.w - EPS)
    .reduce((m, [, r]) => Math.max(m, r), 0);
  if (set.w <= b.maxW + EPS && set.r > bestReps) prs.push('reps');
  if (e1rm(set.w, set.r) > b.maxE1rm + EPS && !prs.length) prs.push('e1rm');
  return prs;
}

export function addSetToBests(b, set) {
  b.maxW = Math.max(b.maxW, set.w);
  b.maxE1rm = Math.max(b.maxE1rm, e1rm(set.w, set.r));
  b.repsAtW[set.w] = Math.max(b.repsAtW[set.w] || 0, set.r);
}

// Heaviest weight you can load: the multi-press max, or an exercise's own cap (e.g. a 9 kg plate).
export const maxFor = (state, ex) => (ex.equipment === 'machine' ? state.settings.machineMax : ex.maxW || Infinity);
// Weight jumps: the multi-press moves in fixed steps (77, 73, 69...), free weights by 2.5.
export const stepFor = (state, ex) => (ex.equipment === 'bodyweight' ? 0 : ex.equipment === 'machine' ? state.settings.machineStep || 4 : 2.5);
// Next machine weight up or down from w, counting down from the max.
export function machineNext(state, w, dir) {
  const max = state.settings.machineMax, step = state.settings.machineStep || 4;
  const k = (max - (Number(w) || 0)) / step;
  const nk = dir > 0 ? Math.ceil(k - 1e-6) - 1 : Math.floor(k + 1e-6) + 1;
  return Math.max(0, Math.min(max, +(max - Math.max(0, nk) * step).toFixed(2)));
}

export function isCapped(state, ex, weight) {
  return ex.equipment !== 'bodyweight' && weight >= maxFor(state, ex) - EPS;
}

const increment = (ex, state) => stepFor(state, ex);

// Double-progression engine with a machine-cap overload ladder.
export function suggest(state, exId, nSets) {
  const ex = state.exercises[exId];
  const hist = exerciseHistory(state, exId, state.active?.id);
  const last = hist[hist.length - 1];
  const lo = ex.repMin, hi = ex.repMax;
  if (!last && ex.baseline) {
    const b = ex.baseline;
    return {
      mode: 'start',
      headline: `From your log: ${b.w || 'BW'} x ${b.r}. Match it, then build.`,
      targets: Array.from({ length: nSets }, () => ({ w: ex.equipment === 'bodyweight' ? 0 : b.w, r: b.r })),
    };
  }
  if (!last) {
    return {
      mode: 'start',
      headline: `First time: pick a weight you can do for ${lo}-${hi} reps`,
      targets: Array.from({ length: nSets }, () => ({ w: ex.equipment === 'bodyweight' ? 0 : '', r: hi })),
    };
  }
  const topW = last.score.topW;
  const working = last.sets.filter((s) => s.w === topW);
  const ghost = Array.from({ length: nSets }, (_, i) => last.sets[i] || last.sets[last.sets.length - 1]);
  const capped = isCapped(state, ex, topW);
  const level = state.overload?.[exId] || 0;

  if (capped) {
    const ceiling = level === 0 ? 20 : 15;
    const tech = OVERLOAD_LADDER[Math.min(level, OVERLOAD_LADDER.length - 1)];
    return {
      mode: 'overload',
      level,
      technique: tech,
      headline: `${ex.equipment === 'machine' ? 'Machine maxed' : 'Topped out'} at ${maxFor(state, ex)} kg. Overload L${level}: ${tech.name}`,
      tip: tech.tip,
      targets: ghost.map((g) => ({ w: topW, r: Math.min(ceiling, Math.max(g.r + 1, level ? lo : g.r + 1)) })),
      ghost,
    };
  }

  const allHitTop = working.length > 0 && working.every((s) => s.r >= hi);
  if (allHitTop && ex.equipment !== 'bodyweight') {
    const w = Math.min(topW + increment(ex, state), maxFor(state, ex));
    return {
      mode: 'add_weight',
      headline: `You owned ${topW}. Go up to ${w} and aim for ${lo}+ reps`,
      targets: ghost.map(() => ({ w, r: lo })),
      ghost,
    };
  }
  return {
    mode: 'add_reps',
    headline: `Beat last time: +1 rep per set`,
    targets: ghost.map((g) => ({ w: g.w, r: Math.min(Math.max(g.r + 1, lo), ex.equipment === 'bodyweight' ? 99 : hi) })),
    ghost,
  };
}

// Progress timeline: did each session beat everything before it?
export function progressTimeline(hist) {
  const out = [];
  let bestE = 0, bestVol = 0;
  const repsAtW = {};
  hist.forEach((h, i) => {
    let progressed = i === 0;
    if (h.score.e1rm > bestE + EPS) progressed = true;
    if (h.score.volume > bestVol + EPS) progressed = true;
    for (const s of h.sets) if (s.r > (repsAtW[s.w] || 0) && i > 0) progressed = true;
    bestE = Math.max(bestE, h.score.e1rm);
    bestVol = Math.max(bestVol, h.score.volume);
    for (const s of h.sets) repsAtW[s.w] = Math.max(repsAtW[s.w] || 0, s.r);
    out.push({ ...h, progressed });
  });
  return out;
}

export const STALL_DAYS = 14;
export const STALL_SESSIONS = 3;

export function stallInfo(state, exId) {
  const hist = exerciseHistory(state, exId);
  if (hist.length < 2) return null;
  const tl = progressTimeline(hist);
  let lastIdx = 0;
  tl.forEach((h, i) => { if (h.progressed) lastIdx = i; });
  const lastProgress = tl[lastIdx];
  const sessionsSince = tl.length - 1 - lastIdx;
  const daysSince = Math.floor((Date.now() - lastProgress.date) / DAY);
  const stalled = sessionsSince >= STALL_SESSIONS || (daysSince >= STALL_DAYS && sessionsSince >= 2);
  const ex = state.exercises[exId];
  const capped = isCapped(state, ex, hist[hist.length - 1].score.topW);
  return { exId, stalled, sessionsSince, daysSince, lastProgress: lastProgress.date, capped, fix: stallFix(ex, capped) };
}

function stallFix(ex, capped) {
  if (capped) return 'You are at the machine max. Switch to the next overload technique: slow negatives, pauses, shorter rest, or rest-pause.';
  if (ex.equipment === 'bodyweight') return 'Add a pause at the top, slow the lowering to 3 s, or hold a dumbbell between your feet.';
  return 'Next session: drop 10% and do 2 extra reps per set (mini-deload), then rebuild. Check sleep and protein too.';
}

export function allStalls(state) {
  const ids = new Set(state.plan.flatMap((d) => d.items.map((i) => i.exId)));
  return [...ids].map((id) => stallInfo(state, id)).filter((s) => s && s.stalled);
}

export function sessionTotals(s) {
  let sets = 0, volume = 0, reps = 0, prs = 0;
  for (const e of s.entries) for (const x of e.sets) if (x.done) {
    sets++; volume += x.w * x.r; reps += x.r; prs += x.pr?.length ? 1 : 0;
  }
  return { sets, volume, reps, prs };
}

// Weekly sets per muscle: primary = 1, secondary = 0.5
export function muscleVolume(state, from = weekStart(), to = Infinity) {
  const vol = {};
  // Count the workout in progress too, so the map fills in set by set.
  const all = state.active ? [...state.sessions, state.active] : state.sessions;
  for (const s of all) {
    if (s.start < from || s.start >= to) continue;
    for (const e of s.entries) {
      const ex = state.exercises[e.exId];
      if (!ex) continue;
      const n = e.sets.filter((x) => x.done).length;
      ex.primary.forEach((m) => (vol[m] = (vol[m] || 0) + n));
      ex.secondary.forEach((m) => (vol[m] = (vol[m] || 0) + n * 0.5));
    }
  }
  // At-home ab AMRAPs count too: each full round is worth a couple of ab sets.
  for (const x of state.amraps || []) {
    if (x.start < from || x.start >= to) continue;
    for (const [m, n] of Object.entries(ABS_AMRAP.perRound)) vol[m] = (vol[m] || 0) + Math.round(n * x.score * 2) / 2;
  }
  return vol;
}

export function dayMuscles(state, day) {
  const vol = {};
  for (const it of day.items) {
    const ex = state.exercises[it.exId];
    if (!ex) continue;
    ex.primary.forEach((m) => (vol[m] = (vol[m] || 0) + it.sets));
    ex.secondary.forEach((m) => (vol[m] = (vol[m] || 0) + it.sets * 0.5));
  }
  return vol;
}

export function nextDay(state) {
  const fin = finishedSessions(state);
  const last = fin[fin.length - 1];
  if (!last) return state.plan[0];
  const idx = state.plan.findIndex((d) => d.id === last.dayId);
  return state.plan[(idx + 1) % state.plan.length] || state.plan[0];
}
