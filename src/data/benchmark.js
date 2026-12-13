// Benchmark: the last three sessions from Jake's previous workout log (Dec 2026).
// Only sets that were actually completed in that log are included.
const S = (w, r, n = 1) => Array.from({ length: n }, () => ({ w, r, done: true }));
const at = (d, h, m) => new Date(2026, 11, d, h, m).getTime();

const raw = [
  {
    id: 'bench_2026_12_09', dayId: 'd1', title: 'D1 · Back Width + Rear Delts', start: at(9, 20, 23),
    entries: [
      { exId: 'cs_db_row', sets: [...S(15, 12), ...S(15, 13, 3)] },
      { exId: 'single_arm_row', sets: S(20, 12) },
      { exId: 'db_lateral_raise', sets: S(12.5, 12, 3) },
      { exId: 'reverse_pec_fly', sets: S(7.5, 12, 3) },
      { exId: 'decline_situp', sets: S(10, 19, 3) },
      { exId: 'bench_leg_raise', sets: S(0, 12, 3) },
    ],
  },
  {
    id: 'bench_2026_12_11', dayId: 'd2', title: 'D2 · Chest Shape + Arms + Abs', start: at(11, 20, 2),
    entries: [
      { exId: 'incline_db_press', sets: S(77, 16, 3) },
      { exId: 'bench_press', sets: S(77, 12) },
      { exId: 'db_lateral_raise', sets: S(12.5, 12, 3) },
      { exId: 'hammer_curl', sets: S(12.5, 12) },
    ],
  },
  {
    id: 'bench_2026_12_13', dayId: 'd3', title: 'D3 · Shoulders + Triceps', start: at(13, 14, 37),
    entries: [
      { exId: 'machine_shoulder_press', sets: S(63, 12, 3) },
      { exId: 'db_lateral_raise', sets: S(12.5, 12, 3) },
      { exId: 'chest_incline_machine', sets: S(77, 12) },
    ],
  },
];

export const BENCHMARK_SESSIONS = raw.map((s) => {
  const sets = s.entries.reduce((a, e) => a + e.sets.length, 0);
  return { ...s, end: s.start + 60 * 60000, warmup: null, cooldown: null, benchmark: true, xp: sets * 10 + 100 };
});
