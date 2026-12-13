import { useSyncExternalStore } from 'react';
import { DEFAULT_EXERCISES, DEFAULT_PLAN } from '../data/exercises.js';

const KEY = 'repforge:v1';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function defaults() {
  return {
    version: 1,
    settings: {
      unit: 'kg',
      machineMax: 77,
      weeklyGoal: 3,
      sessionGoalMin: 60,
      sound: true,
      notifications: false,
      autoRest: true,
      warmup: true,
      bagRounds: 3,
      bagWork: 120,
      bagRest: 30,
      stretch: true,
    },
    exercises: Object.fromEntries(DEFAULT_EXERCISES.map((e) => [e.id, { ...e }])),
    plan: DEFAULT_PLAN.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i })) })),
    sessions: [],
    active: null,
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
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings },
      exercises: { ...base.exercises, ...parsed.exercises },
      seen: { ...base.seen, ...parsed.seen },
    };
  } catch {
    return defaults();
  }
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
  setState({ ...base, ...obj, settings: { ...base.settings, ...obj.settings }, seen: { ...base.seen, ...obj.seen } });
}

// Flush on page hide so nothing is lost if iOS kills the tab.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  });
}
