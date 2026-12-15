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

const BURNOUT = { call: 'BURNOUT: fastest 1-2s', say: 'Burnout! Fastest one twos. Do not stop.', type: 'punch', tip: 'All out. Do not stop until the bell.' };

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

// where: 'mat' (on the floor), 'stand' (standing), 'any' (works either way).
// Stretches that share a `slot` are the mat and standing versions of the same idea.
export const STRETCHES = [
  { id: 'doorway', name: 'Doorway chest stretch', muscles: ['chest', 'chest_upper', 'front_delts'], cue: 'Forearms on the door frame, step through until the chest opens.', secs: 40, where: 'any' },
  { id: 'lat', slot: 'lat', name: 'Kneeling bench lat stretch', muscles: ['lats', 'triceps'], cue: 'Elbows on the bench, sink the hips back, chest to the floor.', secs: 40, where: 'mat' },
  { id: 'lat_stand', slot: 'lat', name: 'Standing lat stretch', muscles: ['lats', 'triceps'], cue: 'Hold the machine upright, hinge at the hips and sink back until the lats pull.', secs: 40, where: 'stand' },
  { id: 'crossbody', name: 'Cross-body shoulder', muscles: ['rear_delts', 'side_delts'], cue: 'Pull the arm across with the other hand. Shoulder down.', secs: 25, sides: true, where: 'any' },
  { id: 'ohtri', name: 'Overhead triceps stretch', muscles: ['triceps'], cue: 'Hand down the spine, gently push the elbow back.', secs: 25, sides: true, where: 'any' },
  { id: 'biceps', name: 'Wall biceps stretch', muscles: ['biceps', 'forearms'], cue: 'Palm on the wall behind you, thumb down, turn away.', secs: 25, sides: true, where: 'any' },
  { id: 'thread', slot: 'thread', name: 'Thread the needle', muscles: ['upper_back', 'traps', 'rear_delts'], cue: 'On all fours, slide one arm under the body, shoulder to the floor.', secs: 25, sides: true, where: 'mat' },
  { id: 'thread_stand', slot: 'thread', name: 'Standing upper back reach', muscles: ['upper_back', 'traps', 'rear_delts'], cue: 'Clasp your hands in front, round the upper back and push the hands away.', secs: 30, where: 'stand' },
  { id: 'cobra', slot: 'cobra', name: 'Cobra', muscles: ['abs', 'obliques'], cue: 'Hips down, press up, long breaths into the belly.', secs: 30, where: 'mat' },
  { id: 'cobra_stand', slot: 'cobra', name: 'Standing back bend', muscles: ['abs', 'obliques'], cue: 'Hands on the lower back, lift the chest and lean back gently.', secs: 30, where: 'stand' },
  { id: 'child', slot: 'child', name: "Child's pose", muscles: ['lower_back', 'lats'], cue: 'Knees wide, reach long, breathe into the back.', secs: 40, where: 'mat' },
  { id: 'child_stand', slot: 'child', name: 'Standing forward fold', muscles: ['lower_back', 'lats', 'hamstrings'], cue: 'Soft knees, let the head and arms hang heavy.', secs: 40, where: 'stand' },
  { id: 'hipflexor', slot: 'hipflexor', name: 'Hip flexor lunge', muscles: ['quads', 'glutes'], cue: 'Back knee down, squeeze that glute, hips forward. Kicks will thank you.', secs: 30, sides: true, muayThai: true, where: 'mat' },
  { id: 'hipflexor_stand', slot: 'hipflexor', name: 'Standing hip flexor stretch', muscles: ['quads', 'glutes'], cue: 'Long split stance, tuck the hips under and squeeze the back glute.', secs: 30, sides: true, muayThai: true, where: 'stand' },
  { id: 'pigeon', slot: 'pigeon', name: 'Pigeon', muscles: ['glutes', 'hamstrings'], cue: 'Front shin across, sink the hips square.', secs: 30, sides: true, muayThai: true, where: 'mat' },
  { id: 'pigeon_stand', slot: 'pigeon', name: 'Standing figure four', muscles: ['glutes', 'hamstrings'], cue: 'Ankle over the other knee, hold on and sit back.', secs: 30, sides: true, muayThai: true, where: 'stand' },
];

// Posture add-on for days the shoulders feel beat up. Runs first, on top of the normal stretch.
export const POSTURE = [
  { id: 'chin_tuck', name: 'Chin tucks', muscles: ['traps'], cue: 'Slide the chin straight back, make a double chin, hold two seconds, repeat.', secs: 30, where: 'any' },
  { id: 'upper_trap', name: 'Upper trap stretch', muscles: ['traps'], cue: 'Ear to shoulder, other hand reaching down. Breathe.', secs: 20, sides: true, where: 'any' },
  { id: 'angels', slot: 'angels', name: 'Floor angels', muscles: ['upper_back', 'rear_delts'], cue: 'On your back, arms in a W, slide them up and down slowly. Keep the elbows down.', secs: 40, where: 'mat' },
  { id: 'angels_stand', slot: 'angels', name: 'Wall angels', muscles: ['upper_back', 'rear_delts'], cue: 'Back flat on the wall, arms in a W, slide them up and down slowly.', secs: 40, where: 'stand' },
  { id: 'tspine', slot: 'tspine', name: 'Bench thoracic extension', muscles: ['upper_back'], cue: 'Elbows on the bench, hands together, sink the chest toward the floor.', secs: 30, where: 'mat' },
  { id: 'tspine_stand', slot: 'tspine', name: 'Doorway Y stretch', muscles: ['upper_back', 'chest'], cue: 'Hands high on the door frame in a Y, lean through and open the chest.', secs: 30, where: 'stand' },
];

const fits = (where) => (s) => s.where === 'any' || s.where === where;
const segsFor = (s) => (s.sides
  ? [{ kind: 'work', secs: s.secs, label: s.name, sub: 'Left side', stretch: s }, { kind: 'work', secs: s.secs, label: s.name, sub: 'Right side', stretch: s }]
  : [{ kind: 'work', secs: s.secs, label: s.name, sub: 'Hold and breathe', stretch: s }]);

// Pick stretches for the muscles trained today, ~300 s total.
// where: 'mat' or 'stand'. posture: add the posture set first for sore shoulders.
export function stretchPlan(exercises, entries, { didBag = false, total = 300, where = 'mat', posture = false } = {}) {
  const score = {};
  for (const en of entries) {
    const ex = exercises[en.exId];
    if (!ex) continue;
    const n = Math.max(1, en.sets.filter((s) => s.done).length || en.sets.length);
    ex.primary.forEach((m) => (score[m] = (score[m] || 0) + n));
    ex.secondary.forEach((m) => (score[m] = (score[m] || 0) + n / 2));
  }
  const ranked = STRETCHES.filter(fits(where)).map((s) => ({ s, v: s.muscles.reduce((a, m) => a + (score[m] || 0), 0) + (didBag && s.muayThai ? 6 : 0) }))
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
  const pre = posture ? POSTURE.filter(fits(where)) : [];
  return [...pre, ...picked].flatMap(segsFor);
}

export const planSecs = (segs) => segs.reduce((a, s) => a + s.secs, 0);
