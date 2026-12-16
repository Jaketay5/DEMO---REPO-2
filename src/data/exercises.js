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
  incline_smith: 'Incline multi-press',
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

// Cues, links and rep ranges come from Jake's own workout log notes.
// baseline = last numbers from that log, used as the starting target before any history exists here.
const LEG_RAISE = {
  note: '12-20 clean reps; last 3-5 should burn but stay controlled. Past 20 easily? Add a 2-5 kg dumbbell between the feet, ankle weights, or a 3-second lower.',
  cues: [
    'Lie flat, hands gripping the bench behind your head for stability.',
    'Legs straight or slightly bent.',
    'Lift the hips slightly off the bench at the top (tiny curl).',
    'Slow lower, no swinging.',
  ],
  avoid: ['Arching the lower back.', 'Letting momentum take over.', 'Just lifting the legs without a pelvic tuck.'],
};

export const DEFAULT_EXERCISES = [
  ex('incline_db_press', 'Incline Bench Press', 'machine', ['chest_upper'], ['front_delts', 'triceps'], 'incline_smith', 6, 10, 120, {
    note: '30 degrees, 6-8 reps.',
    link: 'https://vt.tiktok.com/ZSmJMdFe2/',
    cues: [
      'Keep shoulder blades slightly tucked to protect the shoulders and keep tension on the upper chest.',
      'Lower slowly and feel the stretch across the upper pecs.',
      'Drive up smoothly without locking the elbows aggressively.',
    ],
    avoid: ['Letting elbows flare too wide.', 'Turning it into a shoulder press by over-angling the bench.'],
  }),
  ex('bench_press', 'Bench Press', 'machine', ['chest'], ['front_delts', 'triceps'], 'bench_press', 8, 12, 120, {
    cues: ['Feet planted, slight arch, shoulder blades pinned.', 'Touch low on the chest, press up and slightly back.'],
    avoid: ['Bouncing off the chest.', 'Letting the shoulders roll forward at lockout.'],
  }),
  ex('incline_db_fly', 'Incline Dumbbell Fly', 'dumbbell', ['chest_upper', 'chest'], ['front_delts'], 'incline_fly', 10, 15, 75, {
    note: 'Light, wide, deep stretch, squeeze at the top.',
    baseline: { w: 12, r: 12 },
    cues: [
      'Keep a soft, fixed elbow bend the whole time.',
      'Control the stretch at the bottom.',
      'Squeeze the chest together at the top.',
    ],
    avoid: ['Letting it drift into a pressing motion.', 'Chasing weight: a heavy fly turns into a sloppy press and you lose the point.'],
  }),
  ex('db_lateral_raise', 'Dumbbell Lateral Raises', 'dumbbell', ['side_delts'], ['traps'], 'lateral_raise', 12, 15, 70, {
    note: 'Last set: optional drop set.',
    cues: [
      'Lead with your elbows, not your hands; tip the dumbbell like pouring water, only slightly.',
      'Keep a soft bend in the arms and raise until just below shoulder height.',
      'Keep your torso still and core lightly braced to prevent swinging.',
    ],
    avoid: ['Using momentum or leaning back to cheat the weight up.', 'Shrugging the traps to finish the rep. Shoulders should widen, not climb.'],
  }),
  ex('incline_db_curl', 'Incline Dumbbell Curl or Spider Curl', 'dumbbell', ['biceps'], ['forearms'], 'incline_curl', 10, 12, 75, {
    link: 'https://vt.tiktok.com/ZSmJko66v/',
    baseline: { w: 10, r: 12 },
    cues: [
      'Let the arms fully extend at the bottom for the stretch.',
      'Slow, controlled reps: chase tension, not load.',
      'Curl the pinky slightly inward for peak activation.',
    ],
    avoid: ['Rushing reps or bouncing off the bottom stretch.'],
  }),
  ex('hammer_curl', 'Hammer Curl', 'dumbbell', ['biceps', 'forearms'], [], 'hammer_curl', 8, 12, 75, {
    link: 'https://vt.tiktok.com/ZSuk7f9Sd/',
    cues: ['Thumbs up the whole time.', 'Elbows stay by your sides.'],
    avoid: ['Swinging the weight up.'],
  }),
  ex('leg_raises', 'Leg Raises', 'bodyweight', ['abs'], ['obliques'], 'leg_raise', 12, 20, 30, LEG_RAISE),
  ex('decline_situp', 'Weighted Decline Sit-Up / Crunch', 'dumbbell', ['abs'], ['obliques'], 'decline_situp', 10, 15, 45, {
    maxW: 9,
    note: 'Up to 9 kg (your plate) for 10-15 reps, then finish with a bodyweight burnout set to near-failure. Want heavier? Hold a dumbbell instead.',
    cues: ['Hold the plate or a dumbbell on your chest.', 'Curl the spine deliberately.', 'Exhale hard at the top.'],
    avoid: ['Hinging at the hips instead of curling the spine.'],
  }),
  ex('cs_db_row', 'Chest-Supported Dumbbell Row', 'dumbbell', ['lats'], ['upper_back', 'rear_delts', 'biceps'], 'cs_row', 8, 12, 90, {
    note: 'Lat bias for the V-taper. Low incline, 30 degrees. Pause 1 sec at the stretch and the contraction. Goal: feel the outer lats working, not just the middle back.',
    link: 'https://vt.tiktok.com/ZSaoLFD1w/',
    cues: [
      'Chest glued to the bench; let the arms hang fully for a deep stretch.',
      'Pull the elbow down toward your hip, not straight up. Think "sweep down and back."',
      'Keep shoulders down away from the ears; drive with the lats, not the biceps.',
      'Control the lowering for 2-3 seconds.',
    ],
    avoid: ['Rowing to the chest (turns it into an upper-back/trap movement).', 'Twisting the torso or jerking the weight.', 'Cutting the stretch short at the bottom.'],
  }),
  ex('single_arm_row', 'Single-Arm Dumbbell Row', 'dumbbell', ['lats'], ['upper_back', 'biceps'], 'single_row', 10, 12, 120, {
    note: 'Controlled. 10-12 reps each side, 105-135 s rest.',
    link: 'https://vt.tiktok.com/ZSaoNF2Uw/',
    cues: [
      'Keep hips and shoulders square; pull with your back, not a torso twist.',
      'Drive the elbow toward your back pocket.',
      'Pause briefly at the top to lock in the contraction.',
    ],
    avoid: ['Jerking the weight up with momentum.', 'Letting grip fatigue rush your tempo.'],
  }),
  ex('reverse_pec_fly', 'Reverse Pec Fly', 'dumbbell', ['rear_delts'], ['upper_back'], 'reverse_fly', 12, 18, 70, {
    note: 'Palms facing each other (neutral grip). Lead with the elbows: out and slightly back.',
    link: 'https://www.instagram.com/reel/DNWGagUgaMi/',
    cues: [
      'Let the shoulders relax forward slightly; pull the elbows outward and slightly back instead of squeezing the shoulder blades hard.',
      'Keep the neck relaxed, chest supported or hinged forward to isolate the rear delts.',
      'Move slowly and control the stretch.',
    ],
    avoid: ['Turning it into a row by bending the elbows too much.', 'Letting the traps dominate the movement.'],
  }),
  ex('bench_leg_raise', 'Bench Leg Raise', 'bodyweight', ['abs'], ['obliques'], 'leg_raise', 12, 20, 30, LEG_RAISE),
  ex('machine_shoulder_press', 'Machine Shoulder Press', 'machine', ['front_delts', 'side_delts'], ['triceps'], 'shoulder_press', 8, 12, 120, {
    cues: ['Back flat against the pad.', 'Lower to chin height, press without slamming the lockout.'],
    avoid: ['Arching off the pad to push more weight.'],
  }),
  ex('lean_away_lateral', 'Lean-Away Lateral Raise', 'dumbbell', ['side_delts'], [], 'lean_lateral', 10, 15, 60, {
    note: 'NOT OPTIONAL.',
    baseline: { w: 15, r: 8 },
    cues: ['Hold a post and lean away about 15 degrees.', 'Raise out to the side, slow on the way down.'],
    avoid: ['Shrugging or swinging the torso.'],
  }),
  ex('chest_incline_machine', 'Chest Incline Machine', 'machine', ['chest_upper'], ['front_delts', 'triceps'], 'incline_machine', 8, 12, 90, {
    cues: ['Handles at upper-chest height.', 'Squeeze the chest together at the top.'],
    avoid: ['Letting the shoulders roll forward.'],
  }),
  ex('oh_triceps_ext', 'Overhead Dumbbell Triceps Extension', 'dumbbell', ['triceps'], [], 'oh_ext', 10, 15, 70, {
    note: 'Single hand, seated or standing. Targets the long head of the triceps, the biggest visual contributor to arm size.',
    link: 'https://vt.tiktok.com/ZSm2UaNPM/',
    baseline: { w: 10, r: 16 },
    cues: ['Elbows narrow and stable.', 'Full stretch at the bottom.', 'Strong lockout squeeze.'],
    avoid: ['Letting the elbows drift wide.', 'Using momentum.'],
  }),
  ex('db_skull_crusher', 'Dumbbell Skull Crushers', 'dumbbell', ['triceps'], [], 'skull', 10, 15, 75, {
    note: 'On the bench. Start 8-12 kg each hand; the last 3 reps should burn. Same triceps head as pushdowns but with more stretch, so better growth.',
    link: 'https://vt.tiktok.com/ZSHQN7J7g/',
    baseline: { w: 10, r: 12 },
    cues: ['Elbows stay fixed.', 'Lower behind the head for the stretch.', 'Extend fully and squeeze.'],
    avoid: ['Letting the elbows flare.', 'Turning it into a press.'],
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
