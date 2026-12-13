// Default exercise library. Users can edit names, rep ranges, rest and notes in the Plan tab.
// equipment: 'machine' exercises use the multi-press machine and respect the machine max weight.

export const MUSCLES = {
  chest_upper: 'Upper chest',
  chest: 'Chest',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  traps: 'Traps',
  lats: 'Lats',
  upper_back: 'Upper back',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

export const MOVEMENTS = {
  incline_press: 'Incline press',
  bench_press: 'Flat press',
  incline_fly: 'Incline fly',
  lateral_raise: 'Lateral raise',
  lean_lateral: 'Lean-away lateral raise',
  incline_curl: 'Incline curl',
  hammer_curl: 'Hammer curl',
  leg_raise: 'Leg raise',
  decline_situp: 'Decline sit-up',
  cs_row: 'Chest-supported row',
  single_row: 'Single-arm row',
  reverse_fly: 'Reverse fly',
  shoulder_press: 'Shoulder press',
  incline_machine: 'Incline machine press',
  oh_ext: 'Overhead triceps extension',
  skull: 'Skull crusher',
};

const ex = (id, name, equipment, primary, secondary, anim, repMin, repMax, rest, extra = {}) => ({
  id, name, equipment, primary, secondary, anim, repMin, repMax, rest,
  cues: [], avoid: [], link: '', note: '', ...extra,
});

export const DEFAULT_EXERCISES = [
  ex('incline_db_press', 'Incline Dumbbell Press', 'dumbbell', ['chest_upper'], ['front_delts', 'triceps'], 'incline_press', 6, 10, 120, {
    note: '30 degrees, 6-8 reps',
    link: 'https://vt.tiktok.com/ZSmJMdFe2/',
    cues: [
      'Keep shoulder blades slightly tucked to protect shoulders and keep tension on upper chest.',
      'Lower slowly and feel the stretch across the upper pecs.',
      'Drive up smoothly without locking elbows aggressively.',
    ],
    avoid: ['Letting elbows flare too wide.', 'Turning it into a shoulder press by over-angling the bench.'],
  }),
  ex('bench_press', 'Bench Press', 'machine', ['chest'], ['front_delts', 'triceps'], 'bench_press', 8, 12, 120, {
    cues: ['Feet planted, slight arch, shoulder blades pinned.', 'Touch low on the chest, press up and slightly back.'],
  }),
  ex('incline_db_fly', 'Incline Dumbbell Fly', 'dumbbell', ['chest_upper', 'chest'], ['front_delts'], 'incline_fly', 10, 15, 75, {
    cues: ['Soft bend in the elbows, fixed the whole rep.', 'Open wide until you feel a deep stretch, then hug a barrel.'],
  }),
  ex('db_lateral_raise', 'Dumbbell Lateral Raises', 'dumbbell', ['side_delts'], ['traps'], 'lateral_raise', 12, 20, 60, {
    cues: ['Lead with the elbows, pinkies slightly up.', 'Stop around shoulder height, lower for 2 seconds.'],
    avoid: ['Shrugging the weight up with your traps.'],
  }),
  ex('incline_db_curl', 'Incline Dumbbell Curl or Spider Curl', 'dumbbell', ['biceps'], ['forearms'], 'incline_curl', 8, 12, 75, {
    cues: ['Let the arms hang straight down behind you for the stretch.', 'Keep elbows pinned, squeeze hard at the top.'],
  }),
  ex('hammer_curl', 'Hammer Curl', 'dumbbell', ['biceps', 'forearms'], [], 'hammer_curl', 8, 12, 75, {
    cues: ['Thumbs up the whole time.', 'No swinging: elbows stay by your sides.'],
  }),
  ex('leg_raises', 'Leg Raises', 'bodyweight', ['abs'], ['obliques'], 'leg_raise', 10, 20, 60, {
    cues: ['Press your lower back into the bench.', 'Lower slowly, do not let the legs drop.'],
  }),
  ex('decline_situp', 'Weighted Decline Sit-Up / Crunch', 'dumbbell', ['abs'], ['obliques'], 'decline_situp', 10, 15, 60, {
    cues: ['Curl your spine up one vertebra at a time.', 'Exhale hard at the top.'],
  }),
  ex('cs_db_row', 'Chest-Supported Dumbbell Row', 'dumbbell', ['lats'], ['upper_back', 'rear_delts', 'biceps'], 'cs_row', 8, 12, 90, {
    note: 'Lat-bias for V-taper',
    cues: ['Drive elbows back toward your hips, not up.', 'Full stretch at the bottom every rep.'],
  }),
  ex('single_arm_row', 'Single-Arm Dumbbell Row', 'dumbbell', ['lats'], ['upper_back', 'biceps'], 'single_row', 8, 12, 75, {
    note: 'Controlled',
    cues: ['Flat back, pull the dumbbell to your hip pocket.', 'Pause 1 second at the top.'],
  }),
  ex('reverse_pec_fly', 'Reverse Pec Fly', 'dumbbell', ['rear_delts'], ['upper_back'], 'reverse_fly', 12, 20, 60, {
    cues: ['Think "push the weights apart", not "squeeze the back".', 'Light weight, strict form.'],
  }),
  ex('bench_leg_raise', 'Bench Leg Raise', 'bodyweight', ['abs'], ['obliques'], 'leg_raise', 10, 20, 60, {
    cues: ['Grip the bench behind your head.', 'Curl the hips up at the top.'],
  }),
  ex('machine_shoulder_press', 'Machine Shoulder Press', 'machine', ['front_delts', 'side_delts'], ['triceps'], 'shoulder_press', 8, 12, 120, {
    cues: ['Back flat against the pad.', 'Lower to chin height, press without locking out hard.'],
  }),
  ex('lean_away_lateral', 'Lean-Away Lateral Raise', 'dumbbell', ['side_delts'], [], 'lean_lateral', 10, 15, 60, {
    note: 'NOT OPTIONAL',
    cues: ['Hold a post and lean away about 15 degrees.', 'Raise out to the side, slow on the way down.'],
  }),
  ex('chest_incline_machine', 'Chest Incline Machine', 'machine', ['chest_upper'], ['front_delts', 'triceps'], 'incline_machine', 8, 12, 90, {
    cues: ['Handles at upper-chest height.', 'Squeeze the chest together at the top.'],
  }),
  ex('oh_triceps_ext', 'Overhead Dumbbell Triceps Extension', 'dumbbell', ['triceps'], [], 'oh_ext', 10, 15, 75, {
    note: 'Seated or standing',
    cues: ['Elbows point forward, not out.', 'Deep stretch behind the head.'],
  }),
  ex('db_skull_crusher', 'Dumbbell Skull Crushers', 'dumbbell', ['triceps'], [], 'skull', 10, 15, 75, {
    note: 'On the bench',
    cues: ['Upper arms stay still, angled slightly back.', 'Lower to the sides of your head.'],
  }),
];

export const DEFAULT_PLAN = [
  {
    id: 'd1', code: 'D1', title: 'Back Width + Rear Delts', tag: 'V-taper driver', color: '#3ee0c5',
    items: [
      { exId: 'cs_db_row', sets: 4 },
      { exId: 'single_arm_row', sets: 3 },
      { exId: 'db_lateral_raise', sets: 3 },
      { exId: 'reverse_pec_fly', sets: 3 },
      { exId: 'decline_situp', sets: 3 },
      { exId: 'bench_leg_raise', sets: 3 },
    ],
  },
  {
    id: 'd2', code: 'D2', title: 'Chest Shape + Arms + Abs', tag: 'Upper chest focus', color: '#ff7a45',
    items: [
      { exId: 'incline_db_press', sets: 3 },
      { exId: 'bench_press', sets: 3 },
      { exId: 'incline_db_fly', sets: 3 },
      { exId: 'db_lateral_raise', sets: 3 },
      { exId: 'incline_db_curl', sets: 3 },
      { exId: 'hammer_curl', sets: 3 },
      { exId: 'leg_raises', sets: 3 },
      { exId: 'decline_situp', sets: 3 },
    ],
  },
  {
    id: 'd3', code: 'D3', title: 'Shoulders + Triceps', tag: 'Main driver', color: '#b18cff',
    items: [
      { exId: 'machine_shoulder_press', sets: 3 },
      { exId: 'db_lateral_raise', sets: 3 },
      { exId: 'lean_away_lateral', sets: 3 },
      { exId: 'chest_incline_machine', sets: 3 },
      { exId: 'oh_triceps_ext', sets: 3 },
      { exId: 'db_skull_crusher', sets: 3 },
      { exId: 'reverse_pec_fly', sets: 3 },
    ],
  },
];
