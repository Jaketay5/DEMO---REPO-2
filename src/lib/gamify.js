import { weekStart, DAY } from './date.js';
import { finishedSessions, sessionTotals } from './stats.js';

export const XP = { set: 10, pr: 50, finish: 100, photo: 75, onTime: 50, bagRound: 15, stretch: 40 };

export function totalXP(state) {
  const fromSessions = finishedSessions(state).reduce((a, s) => a + (s.xp || 0), 0);
  const fromAbs = (state.amraps || []).reduce((a, x) => a + (x.xp || 0), 0);
  return fromSessions + fromAbs + state.photos.length * XP.photo;
}

const TITLES = ['Rookie', 'Regular', 'Grinder', 'Iron', 'Steel', 'Titan', 'Beast', 'Olympian', 'Mythic', 'Legend'];

// XP needed to reach level n (level 1 = 0 XP)
export const xpForLevel = (n) => 150 * (n - 1) * n;

export function levelInfo(xp) {
  let lvl = 1;
  while (xp >= xpForLevel(lvl + 1)) lvl++;
  const cur = xpForLevel(lvl), next = xpForLevel(lvl + 1);
  return { level: lvl, title: TITLES[Math.min(Math.floor((lvl - 1) / 3), TITLES.length - 1)], into: xp - cur, need: next - cur, pct: (xp - cur) / (next - cur) };
}

export function weekCounts(state) {
  const map = {};
  for (const s of finishedSessions(state)) {
    const k = weekStart(s.start);
    map[k] = (map[k] || 0) + 1;
  }
  return map;
}

// Consecutive weeks hitting the weekly goal. The current week counts if already hit, otherwise it is "in play".
export function weekStreak(state) {
  const goal = state.settings.weeklyGoal;
  const counts = weekCounts(state);
  let wk = weekStart();
  let streak = 0;
  if ((counts[wk] || 0) >= goal) streak++;
  wk = weekStart(wk - DAY);
  while ((counts[wk] || 0) >= goal) {
    streak++;
    wk = weekStart(wk - DAY);
  }
  return { streak, thisWeek: counts[weekStart()] || 0, goal };
}

export function sessionXP(session, { streak, goalMin }) {
  const t = sessionTotals(session);
  let xp = t.sets * XP.set + t.prs * XP.pr + XP.finish;
  const mins = (session.end - session.start) / 60000;
  if (mins <= goalMin && t.sets >= 10) xp += XP.onTime;
  xp += (session.warmup?.rounds || 0) * XP.bagRound;
  if (session.cooldown?.complete) xp += XP.stretch;
  xp = Math.round(xp * (1 + Math.min(streak, 10) * 0.05)); // up to +50% for a 10-week streak
  return xp;
}

export function achievements(state) {
  const fin = finishedSessions(state);
  let sets = 0, prs = 0, bigSession = 0, early = 0, capped20 = 0, fast = 0, bag = 0, rounds = 0, stretches = 0;
  for (const s of fin) {
    const t = sessionTotals(s);
    sets += t.sets; prs += t.prs;
    bigSession = Math.max(bigSession, t.volume);
    if (new Date(s.start).getHours() < 8) early++;
    if (s.warmup?.rounds) { bag++; rounds += s.warmup.rounds; }
    if (s.cooldown?.complete) stretches++;
    if ((s.end - s.start) / 60000 <= state.settings.sessionGoalMin && t.sets >= 10) fast++;
    for (const e of s.entries) {
      const ex = state.exercises[e.exId];
      if (ex?.equipment === 'machine' && e.sets.some((x) => x.done && x.w >= state.settings.machineMax && x.r >= 20)) capped20++;
    }
  }
  const { streak } = weekStreak(state);
  const list = [
    { id: 'first', icon: 'flame', name: 'First Blood', desc: 'Finish your first workout', done: fin.length >= 1 },
    { id: 'ten', icon: 'dumbbell', name: 'Habit Forming', desc: 'Finish 10 workouts', done: fin.length >= 10, prog: [fin.length, 10] },
    { id: 'fifty', icon: 'landmark', name: 'Iron Regular', desc: 'Finish 50 workouts', done: fin.length >= 50, prog: [fin.length, 50] },
    { id: 'pr1', icon: 'trophy', name: 'Record Breaker', desc: 'Set your first PR', done: prs >= 1 },
    { id: 'pr25', icon: 'crown', name: 'PR Machine', desc: 'Set 25 PRs', done: prs >= 25, prog: [prs, 25] },
    { id: 'streak4', icon: 'calendar', name: 'Month Locked', desc: 'Hit your weekly goal 4 weeks in a row', done: streak >= 4, prog: [streak, 4] },
    { id: 'streak12', icon: 'mountain', name: 'Unbreakable', desc: '12-week goal streak', done: streak >= 12, prog: [streak, 12] },
    { id: 'photos4', icon: 'camera', name: 'Receipts', desc: '4 weekly progress photos', done: state.photos.length >= 4, prog: [state.photos.length, 4] },
    { id: 'sets500', icon: 'layers', name: 'Brick by Brick', desc: '500 total sets', done: sets >= 500, prog: [sets, 500] },
    { id: 'tonnage', icon: 'truck', name: 'Moving Truck', desc: '10,000 kg in one session', done: bigSession >= 10000, prog: [Math.round(bigSession), 10000] },
    { id: 'capped', icon: 'bomb', name: 'Broke the Machine', desc: '20 reps at the machine max', done: capped20 >= 1 },
    { id: 'bag10', icon: 'target', name: 'Nak Muay', desc: '10 bag warm-ups', done: bag >= 10, prog: [bag, 10] },
    { id: 'rounds100', icon: 'medal', name: 'Lumpinee Ready', desc: '100 bag rounds', done: rounds >= 100, prog: [rounds, 100] },
    { id: 'stretch10', icon: 'stretch', name: 'Bendy', desc: 'Finish the stretch 10 times', done: stretches >= 10, prog: [stretches, 10] },
    { id: 'early', icon: 'sunrise', name: 'Early Bird', desc: 'Train before 8am', done: early >= 1 },
    { id: 'fast', icon: 'zap', name: 'No Loafing', desc: 'Finish 10+ sets inside your time goal', done: fast >= 1 },
  ];
  return list;
}
