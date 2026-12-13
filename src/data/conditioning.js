// Muay Thai bag warm-up and post-session stretch plans.

export const COMBOS = [
  { call: 'Jab · Cross', type: 'punch', tip: 'Snap it back to guard. Exhale on every shot.' },
  { call: 'Jab · Cross · Left hook', type: 'punch', tip: 'Pivot the lead foot on the hook.' },
  { call: 'Teep (push kick)', type: 'kick', tip: 'Ball of the foot, push through the bag.' },
  { call: 'Right roundhouse', type: 'kick', tip: 'Turn the hip over, swing the arm down, kick with the shin.' },
  { call: 'Left switch kick', type: 'kick', tip: 'Quick switch, then hip through.' },
  { call: 'Jab · Cross · Right kick', type: 'kick', tip: 'The cross loads the kick. Flow, do not pause.' },
  { call: 'Clinch knees: alternate', type: 'knee', tip: 'Pull the bag down, drive hips forward, up on the toes.' },
  { call: 'Skip knee', type: 'knee', tip: 'Small skip, explode the knee up and through.' },
  { call: 'Elbows: horizontal L · R', type: 'punch', tip: 'Short, tight, rotate the shoulders.' },
  { call: 'Low kick · Low kick', type: 'kick', tip: 'Chop the thigh line. Return to stance fast.' },
  { call: 'Uppercut · Hook · Cross', type: 'punch', tip: 'Dip the knees on the uppercut.' },
  { call: 'Jab · Teep', type: 'kick', tip: 'Long range: jab to measure, teep to push.' },
  { call: 'Cross · Left knee', type: 'knee', tip: 'Cross loads the lead side for the knee.' },
  { call: 'Defence: check · kick back', type: 'kick', tip: 'Lift the shin to check, return a roundhouse.' },
];

const BURNOUT = { call: 'BURNOUT: fastest 1-2s', type: 'punch', tip: 'All out. Do not stop until the bell.' };

const shuffle = (arr, seed) => {
  const a = [...arr];
  let s = seed + 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Segments: { kind: 'work'|'rest', secs, label, sub, calls?: [{at, ...combo}] }
export function warmupPlan(settings, seed = Date.now()) {
  const n = settings.bagRounds, work = settings.bagWork, rest = settings.bagRest;
  const pool = shuffle(COMBOS, Math.floor(seed / 86400000));
  let k = 0;
  const segs = [];
  for (let r = 0; r < n; r++) {
    const calls = [];
    for (let t = 0; t < work - 20; t += 15) calls.push({ at: t, ...pool[k++ % pool.length] });
    calls.push({ at: Math.max(0, work - 20), ...BURNOUT });
    segs.push({ kind: 'work', secs: work, label: `Round ${r + 1} of ${n}`, sub: 'Bag work', calls, round: r + 1 });
    if (r < n - 1 && rest > 0) segs.push({ kind: 'rest', secs: rest, label: 'Rest', sub: `Shake it out. Round ${r + 2} next.` });
  }
  return segs;
}

export const STRETCHES = [
  { id: 'doorway', name: 'Doorway chest stretch', emoji: '🚪', muscles: ['chest', 'chest_upper', 'front_delts'], cue: 'Forearms on the door frame, step through until the chest opens.', secs: 40 },
  { id: 'lat', name: 'Kneeling bench lat stretch', emoji: '🧎', muscles: ['lats', 'triceps'], cue: 'Elbows on the bench, sink the hips back, chest to the floor.', secs: 40 },
  { id: 'crossbody', name: 'Cross-body shoulder', emoji: '🤝', muscles: ['rear_delts', 'side_delts'], cue: 'Pull the arm across with the other hand. Shoulder down.', secs: 25, sides: true },
  { id: 'ohtri', name: 'Overhead triceps stretch', emoji: '🙆', muscles: ['triceps'], cue: 'Hand down the spine, gently push the elbow back.', secs: 25, sides: true },
  { id: 'biceps', name: 'Wall biceps stretch', emoji: '🧱', muscles: ['biceps', 'forearms'], cue: 'Palm on the wall behind you, thumb down, turn away.', secs: 25, sides: true },
  { id: 'thread', name: 'Thread the needle', emoji: '🧵', muscles: ['upper_back', 'traps', 'rear_delts'], cue: 'On all fours, slide one arm under the body, shoulder to the floor.', secs: 25, sides: true },
  { id: 'cobra', name: 'Cobra', emoji: '🐍', muscles: ['abs', 'obliques'], cue: 'Hips down, press up, long breaths into the belly.', secs: 30 },
  { id: 'child', name: "Child's pose", emoji: '🧘', muscles: ['lower_back', 'lats'], cue: 'Knees wide, reach long, breathe into the back.', secs: 40 },
  { id: 'hipflexor', name: 'Hip flexor lunge', emoji: '🦵', muscles: ['quads', 'glutes'], cue: 'Back knee down, squeeze that glute, hips forward. Kicks will thank you.', secs: 30, sides: true, muayThai: true },
  { id: 'pigeon', name: 'Pigeon', emoji: '🕊️', muscles: ['glutes', 'hamstrings'], cue: 'Front shin across, sink the hips square.', secs: 30, sides: true, muayThai: true },
];

// Pick stretches for the muscles trained today, ~300 s total.
export function stretchPlan(exercises, entries, { didBag = false, total = 300 } = {}) {
  const score = {};
  for (const en of entries) {
    const ex = exercises[en.exId];
    if (!ex) continue;
    const n = Math.max(1, en.sets.filter((s) => s.done).length || en.sets.length);
    ex.primary.forEach((m) => (score[m] = (score[m] || 0) + n));
    ex.secondary.forEach((m) => (score[m] = (score[m] || 0) + n / 2));
  }
  const ranked = STRETCHES.map((s) => ({ s, v: s.muscles.reduce((a, m) => a + (score[m] || 0), 0) + (didBag && s.muayThai ? 6 : 0) }))
    .sort((a, b) => b.v - a.v);
  const picked = [];
  let t = 0;
  for (const { s } of ranked) {
    const cost = s.sides ? s.secs * 2 : s.secs;
    if (t + cost > total + 10) continue;
    picked.push(s);
    t += cost;
    if (t >= total - 15) break;
  }
  const segs = [];
  for (const s of picked) {
    if (s.sides) {
      segs.push({ kind: 'work', secs: s.secs, label: s.name, sub: 'Left side', stretch: s });
      segs.push({ kind: 'work', secs: s.secs, label: s.name, sub: 'Right side', stretch: s });
    } else segs.push({ kind: 'work', secs: s.secs, label: s.name, sub: 'Hold and breathe', stretch: s });
  }
  return segs;
}

export const planSecs = (segs) => segs.reduce((a, s) => a + s.secs, 0);
