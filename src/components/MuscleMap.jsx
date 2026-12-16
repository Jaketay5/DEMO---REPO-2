import { COLOR } from '../design/tokens.js';

// Stylised front/back body map. `values` = { muscleId: number }. Highest value glows hottest.
const E = (m, cx, cy, rx, ry, rot = 0) => ({ m, el: 'e', cx, cy, rx, ry, rot });
const P = (m, d) => ({ m, el: 'p', d });
const R = (m, x, y, w, h) => ({ m, el: 'r', x, y, w, h });
const mirror = (fn) => [fn(1), fn(-1)];

const FRONT = [
  ...mirror((s) => E('side_delts', 60 + s * 30, 50, 6, 9, s * -20)),
  ...mirror((s) => E('front_delts', 60 + s * 24, 54, 7, 9)),
  ...mirror((s) => E('chest_upper', 60 + s * 10.5, 57, 10, 5)),
  ...mirror((s) => E('chest', 60 + s * 10.5, 67, 10.5, 6.5)),
  ...[0, 1, 2].flatMap((r) => mirror((s) => R('abs', s > 0 ? 61 : 52, 78 + r * 12, 7, 10))),
  ...mirror((s) => P('obliques', `M${60 + s * 11} 80 L${60 + s * 16} 82 L${60 + s * 15} 112 L${60 + s * 11} 114 Z`)),
  ...mirror((s) => E('biceps', 60 + s * 29, 75, 5.5, 12, s * -8)),
  ...mirror((s) => E('forearms', 60 + s * 33, 102, 4.5, 13, s * -10)),
  ...mirror((s) => E('quads', 60 + s * 10, 152, 8.5, 25)),
  ...mirror((s) => E('calves', 60 + s * 10, 202, 5.5, 15)),
  P('traps', 'M52 40 L60 44 L68 40 L74 46 L46 46 Z'),
];

const BACK = [
  P('traps', 'M60 38 L74 46 L66 62 L60 72 L54 62 L46 46 Z'),
  ...mirror((s) => E('rear_delts', 60 + s * 26, 52, 8, 8)),
  ...mirror((s) => E('upper_back', 60 + s * 10, 62, 6, 8)),
  ...mirror((s) => P('lats', `M${60 + s * 8} 70 L${60 + s * 19} 58 L${60 + s * 17} 84 L${60 + s * 7} 104 Z`)),
  R('lower_back', 55, 96, 10, 18),
  ...mirror((s) => E('triceps', 60 + s * 29, 74, 5.5, 12, s * -8)),
  ...mirror((s) => E('forearms', 60 + s * 33, 102, 4.5, 13, s * -10)),
  ...mirror((s) => E('glutes', 60 + s * 9, 126, 9, 9)),
  ...mirror((s) => E('hamstrings', 60 + s * 10, 158, 8, 22)),
  ...mirror((s) => E('calves', 60 + s * 10, 200, 6, 16)),
];

function Silhouette() {
  return (
    <g fill={COLOR.raised}>
      <circle cx="60" cy="20" r="12" />
      <rect x="55" y="30" width="10" height="10" rx="3" />
      <path d="M38 44 Q60 36 82 44 L80 118 Q60 128 40 118 Z" />
      <path d="M40 116 Q60 124 80 116 L82 136 L38 136 Z" />
      {mirror((s) => <path key={s} d={`M${60 + s * 22} 46 L${60 + s * 36} 92 L${60 + s * 38} 118 L${60 + s * 30} 118 L${60 + s * 24} 92 Z`} />)}
      {mirror((s) => <path key={'l' + s} d={`M${60 + s * 2} 132 L${60 + s * 20} 132 L${60 + s * 17} 222 L${60 + s * 5} 222 Z`} />)}
    </g>
  );
}

function Shapes({ list, color }) {
  return list.map((sh, i) => {
    const fill = color(sh.m);
    if (sh.el === 'e') return <ellipse key={i} cx={sh.cx} cy={sh.cy} rx={sh.rx} ry={sh.ry} transform={`rotate(${sh.rot} ${sh.cx} ${sh.cy})`} fill={fill} />;
    if (sh.el === 'r') return <rect key={i} x={sh.x} y={sh.y} width={sh.w} height={sh.h} rx="1" fill={fill} />;
    return <path key={i} d={sh.d} fill={fill} />;
  });
}

const lerp = (a, b, t) => Math.round(a + (b - a) * t);
function heat(t) {
  // monochrome steel -> volt
  if (t <= 0) return COLOR.steel;
  const stops = [[48, 48, 48], [110, 130, 40], [212, 255, 63]];
  const x = Math.min(t, 1) * (stops.length - 1);
  const i = Math.min(Math.floor(x), stops.length - 2);
  const f = x - i;
  return `rgb(${lerp(stops[i][0], stops[i + 1][0], f)},${lerp(stops[i][1], stops[i + 1][1], f)},${lerp(stops[i][2], stops[i + 1][2], f)})`;
}

export default function MuscleMap({ values = {}, max, size = 120, labels = false }) {
  const top = max || Math.max(1, ...Object.values(values));
  const color = (m) => heat((values[m] || 0) / top);
  return (
    <div className="musclemap" style={{ '--mm': size + 'px' }}>
      <svg viewBox="0 0 120 230" aria-label="Front">
        <Silhouette />
        <Shapes list={FRONT} color={color} />
      </svg>
      <svg viewBox="0 0 120 230" aria-label="Back">
        <Silhouette />
        <Shapes list={BACK} color={color} />
      </svg>
      {labels && <div className="mm-labels"><span className="label">Front</span><span className="label">Back</span></div>}
    </div>
  );
}
