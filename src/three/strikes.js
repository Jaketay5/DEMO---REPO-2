// Muay Thai strike poses and combo sequences for the bag warm-up.
// Values use the left-side convention for BOTH sides (abd + = out, twist + = turn toward the
// fighter's left); mir() converts right-side values to the rig's raw right-side signs.
// Fighter: orthodox stance, faces +Z, bag in front.

const mir = (v) => [v[0], -v[1], -(v[2] || 0)];

const GUARD = {
  lS: [-48, -16, 0], lE: -128, rS: mir([-42, -20, 0]), rE: -134,
  lH: [-16, 6], lK: 14, rH: mir([14, 6]), rK: 24,
  spine: 6, neck: 4, twist: -18,
};
const P = (o) => ({ ...GUARD, ...o });

export const STRIKES = {
  guard: GUARD,
  jab: P({ lS: [-90, -2, 0], lE: -4, twist: -30 }),
  cross: P({ rS: mir([-90, -4, 0]), rE: -4, twist: 22, rK: 34, lK: 18 }),
  hook: P({ lS: [-88, 46, 90], lE: -100, twist: 14, lK: 22 }),
  uppercut: P({ rS: mir([-72, -14, 0]), rE: -96, twist: 18, lK: 26, rK: 34, spine: -4, dy: -0.04 }),
  elbowL: P({ lS: [-92, 34, 90], lE: -150, twist: 10 }),
  elbowR: P({ rS: mir([-92, 34, 90]), rE: -150, twist: -36 }),
  kick: P({ rH: mir([-84, 22]), rK: 6, lK: 10, rS: mir([24, -8, 0]), rE: -16, twist: 42, spine: -14 }),
  lowkick: P({ rH: mir([-60, 20]), rK: 6, lK: 18, rS: mir([20, -8, 0]), rE: -20, twist: 34, spine: -8 }),
  switchkick: P({ lH: [-84, 22], lK: 6, rK: 10, lS: [24, -8, 0], lE: -16, twist: -44, spine: -14 }),
  teep: P({ lH: [-88, 2], lK: 6, spine: -14, twist: -12 }),
  kneeR: P({ lS: [-82, -26, 0], lE: -78, rS: mir([-82, -26, 0]), rE: -78, rH: mir([-108, -2]), rK: 128, lK: 6, spine: 12, twist: 0 }),
  kneeL: P({ lS: [-82, -26, 0], lE: -78, rS: mir([-82, -26, 0]), rE: -78, lH: [-108, -2], lK: 128, rK: 8, spine: 12, twist: 0 }),
  check: P({ lH: [-78, 22], lK: 110, rK: 14, twist: -10 }),
};

// Words in the on-screen call -> strikes, in order.
const RULES = [
  [/burnout/i, ['jab', 'cross', 'jab', 'cross', 'jab', 'cross']],
  [/clinch knees/i, ['kneeR', 'kneeL']],
  [/elbows?/i, ['elbowL', 'elbowR']],
  [/skip knee/i, ['kneeR']],
  [/left knee/i, ['kneeL']],
  [/switch kick/i, ['switchkick']],
  [/check/i, ['check']],
  [/low kick/i, ['lowkick']],
  [/teep/i, ['teep']],
  [/roundhouse|right kick|kick back/i, ['kick']],
  [/uppercut/i, ['uppercut']],
  [/hook/i, ['hook']],
  [/jab/i, ['jab']],
  [/cross/i, ['cross']],
];

export function comboStrikes(call = '') {
  const parts = String(call).split(/·|:/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const part of parts) {
    const rule = RULES.find(([re]) => re.test(part));
    if (rule) out.push(...rule[1]);
  }
  return out.length ? out : ['jab', 'cross'];
}

const isKick = (s) => /kick|teep|knee|check/.test(s);

// Keyframes: each key is a pose and how long it takes to move on to the next key.
// guard (hold) -> strike out -> hold -> back to guard, per strike, then loop.
export function comboKeys(call) {
  const keys = [{ p: STRIKES.guard, d: 0.45 }];
  comboStrikes(call).forEach((s, i) => {
    const k = isKick(s);
    if (i) keys.push({ p: STRIKES.guard, d: k ? 0.1 : 0.04 });
    keys.push({ p: STRIKES.guard, d: k ? 0.3 : 0.16 }, { p: STRIKES[s], d: k ? 0.12 : 0.06 }, { p: STRIKES[s], d: k ? 0.34 : 0.2 });
  });
  return keys;
}
