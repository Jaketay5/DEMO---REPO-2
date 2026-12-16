import { useSyncExternalStore } from 'react';
import { DEFAULT_EXERCISES, DEFAULT_PLAN } from '../data/exercises.js';
import { BENCHMARK_SESSIONS } from '../data/benchmark.js';

const KEY = 'repforge:v1';
const VERSION = 6;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function defaults() {
  return {
    version: VERSION,
    settings: {
      unit: 'kg',
      machineMax: 77,
      machineStep: 4,
      weeklyGoal: 3,
      sessionGoalMin: 40,
      paceRest: true,
      sound: true,
      notifications: false,
      autoRest: true,
      warmup: true,
      bagRounds: 3,
      bagWork: 120,
      bagRest: 30,
      stretch: true,
      voice: true,
      soundMode: 'mix',
      intro: true,
    },
    exercises: Object.fromEntries(DEFAULT_EXERCISES.map((e) => [e.id, { ...e }])),
    plan: DEFAULT_PLAN.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i })) })),
    sessions: BENCHMARK_SESSIONS.map((x) => ({ ...x })),
    active: null,
    amraps: [], // finished at-home ab AMRAPs
    amrapActive: null,
    photos: [], // { id, date, weekKey, bodyweight, note }
    overload: {}, // exId -> technique level when capped
    seen: { photoPromptWeek: null, stallNotified: {}, achievements: [] },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    const base = defaults();
    return migrate({
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings },
      exercises: { ...base.exercises, ...parsed.exercises },
      seen: { ...base.seen, ...parsed.seen },
    }, parsed.version || 1);
  } catch {
    return defaults();
  }
}

// v2: form notes from the workout log, plus the benchmark sessions.
const NOTE_FIELDS = ['cues', 'avoid', 'note', 'link', 'repMin', 'repMax', 'rest', 'baseline'];
function migrate(st, from) {
  if (from >= VERSION) return st;
  // v3: 40-minute countdown sessions
  if (from < 3 && st.settings.sessionGoalMin === 60) st = { ...st, settings: { ...st.settings, sessionGoalMin: 40 } };
  // v4: music first. Voice mixes over Spotify instead of pausing it.
  if (from < 4) st = { ...st, settings: { ...st.settings, soundMode: 'mix' } };
  // v5: incline press is done on the multi-press (capped at the machine max), not dumbbells.
  if (from < 5 && st.exercises?.incline_db_press) {
    const x = st.exercises.incline_db_press;
    st = { ...st, exercises: { ...st.exercises, incline_db_press: {
      ...x, equipment: 'machine', anim: 'incline_smith', name: x.name === 'Incline Dumbbell Press' ? 'Incline Bench Press' : x.name,
    } } };
    const max = st.settings.machineMax || 77;
    if (st.active) st = { ...st, active: { ...st.active, entries: st.active.entries.map((en) => en.exId !== 'incline_db_press' ? en
      : { ...en, sets: en.sets.map((y) => (!y.done && Number(y.w) > max ? { ...y, w: max } : y)) }) } };
  }
  // v6: multi-press moves in 4 kg steps; decline sit-up plate tops out at 9 kg.
  if (from < 6) {
    st = { ...st, settings: { machineStep: 4, ...st.settings } };
    const d = st.exercises?.decline_situp;
    if (d && d.maxW === undefined) st = { ...st, exercises: { ...st.exercises, decline_situp: { ...d, maxW: 9 } } };
  }
  if (from >= 2) return { ...st, version: VERSION };
  const exercises = { ...st.exercises };
  for (const d of DEFAULT_EXERCISES) {
    if (!exercises[d.id]) continue;
    const patch = Object.fromEntries(NOTE_FIELDS.filter((k) => d[k] !== undefined).map((k) => [k, d[k]]));
    exercises[d.id] = { ...exercises[d.id], ...patch };
  }
  const have = new Set(st.sessions.map((x) => x.id));
  const sessions = [...st.sessions, ...BENCHMARK_SESSIONS.filter((x) => !have.has(x.id))].sort((a, b) => a.start - b.start);
  return { ...st, version: VERSION, exercises, sessions };
}

let state = load();
const listeners = new Set();
let saveTimer = null;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('save failed', e);
    }
  }, 50);
}

export function getState() {
  return state;
}

export function setState(updater) {
  const next = typeof updater === 'function' ? updater(state) : updater;
  if (next === state) return;
  state = next;
  persist();
  listeners.forEach((l) => l());
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useStore(selector = (s) => s) {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export function resetAll() {
  setState(defaults());
}

export function replaceState(obj) {
  const base = defaults();
  setState(migrate({ ...base, ...obj, settings: { ...base.settings, ...obj.settings }, seen: { ...base.seen, ...obj.seen } }, obj.version || 1));
}

// Flush on page hide so nothing is lost if iOS kills the tab.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  });
}
