import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { COLOR, hex } from '../design/tokens.js';
import { comboKeys } from './strikes.js';

const SKIN = 0xc9c9c3; // light figure so it reads on the dark background

const D = THREE.MathUtils.degToRad;

// ---------- Animation library ----------
// Angles in degrees. Shoulder: [flex(-fwd), abd(+out), twist]. Elbow: flex (- bends forearm forward).
// Hip: [flex(-fwd), abd]. Knee: + bends shin back. Spine: + bends forward.
// root: base orientation; rotX -90 = lying on back, +45 = chest-down on an incline.
// Right side mirrors the left unless rS/rE/rH/rK are given.

const seatedLegs = (rootX, knee = 90) => ({ lH: [-(90 + rootX), 6], lK: knee });

const BENCH_FLAT = [{ box: [0.32, 0.07, 1.25], pos: [0, 0.42, -0.2] }, { box: [0.06, 0.4, 0.06], pos: [0, 0.2, -0.65] }, { box: [0.06, 0.4, 0.06], pos: [0, 0.2, 0.3] }];
const seatAt = (z = 0.12, y = 0.42) => [{ box: [0.32, 0.07, 0.42], pos: [0, y, z] }, { box: [0.06, y, 0.06], pos: [0, y / 2, z] }];
const backPad = (len = 0.78, y = 0.32) => ({ attach: true, box: [0.32, len, 0.06], pos: [0, y, -0.15] });
const chestPad = { attach: true, box: [0.3, 0.6, 0.06], pos: [0, 0.22, 0.16] };

export const ANIMS = {
  incline_press: {
    root: { pos: [0, 0.6, 0], rot: [-60, 0] }, props: [...seatAt(), backPad()], gear: 'db', grip: 'pro', cam: [2.3, 1.5, 1.6],
    a: { lS: [-8, 72, 0], lE: -95, ...seatedLegs(-60) },
    b: { lS: [-88, 10, 0], lE: -6, ...seatedLegs(-60) },
  },
  incline_smith: {
    root: { pos: [0, 0.6, 0], rot: [-60, 0] }, props: [...seatAt(), backPad(), { rack: true }], gear: 'bar', cam: [2.3, 1.5, 1.6],
    a: { lS: [-8, 74, 0], lE: -96, ...seatedLegs(-60) },
    b: { lS: [-88, 12, 0], lE: -6, ...seatedLegs(-60) },
  },
  bench_press: {
    root: { pos: [0, 0.56, 0], rot: [-90, 0] }, props: [...BENCH_FLAT, { rack: true }], gear: 'bar', cam: [2.4, 1.4, 1.2],
    a: { lS: [-6, 74, 0], lE: -96, lH: [0, 8], lK: 90 },
    b: { lS: [-90, 12, 0], lE: -6, lH: [0, 8], lK: 90 },
  },
  incline_fly: {
    root: { pos: [0, 0.6, 0], rot: [-60, 0] }, props: [...seatAt(), backPad()], gear: 'db', grip: 'neu', cam: [0.6, 1.9, 2.6],
    a: { lS: [-12, 82, 0], lE: -22, ...seatedLegs(-60) },
    b: { lS: [-88, 6, 0], lE: -22, ...seatedLegs(-60) },
  },
  lateral_raise: {
    root: { pos: [0, 0.95, 0], rot: [0, 0] }, gear: 'db', grip: 'pro', cam: [0.4, 1.3, 2.8], dur: 2.6,
    a: { lS: [-8, 8, 0], lE: -12, lK: 4, lH: [0, 4] },
    b: { lS: [-10, 86, 0], lE: -14, lK: 4, lH: [0, 4] },
  },
  lean_lateral: {
    root: { pos: [0.1, 0.95, 0], rot: [0, -14] }, props: [{ box: [0.07, 2, 0.07], pos: [-0.62, 1, 0] }], gear: 'dbL', grip: 'pro', cam: [0.2, 1.3, 2.9], dur: 2.6,
    a: { lS: [-6, -4, 0], lE: -10, rS: [-6, -60, 0], rE: -5, lH: [0, 4], rH: [0, -14], lK: 2, rK: 2 },
    b: { lS: [-8, 88, 0], lE: -12, rS: [-6, -60, 0], rE: -5, lH: [0, 4], rH: [0, -14], lK: 2, rK: 2 },
  },
  incline_curl: {
    root: { pos: [0, 0.6, 0], rot: [-45, 0] }, props: [...seatAt(), backPad()], gear: 'db', grip: 'sup', cam: [2.6, 1.3, 1.1],
    a: { lS: [42, 6, 0], lE: -6, ...seatedLegs(-45) },
    b: { lS: [38, 6, 0], lE: -135, ...seatedLegs(-45) },
  },
  hammer_curl: {
    root: { pos: [0, 0.95, 0], rot: [0, 0] }, gear: 'db', grip: 'neu', cam: [2.2, 1.3, 1.9], alt: true,
    a: { lS: [4, 6, 0], lE: -4, lK: 4, lH: [0, 4] },
    b: { lS: [-6, 6, 0], lE: -135, lK: 4, lH: [0, 4] },
  },
  leg_raise: {
    root: { pos: [0, 0.56, 0.18], rot: [-90, 0] }, props: BENCH_FLAT.map((p) => ({ ...p, pos: [p.pos[0], p.pos[1], p.pos[2] - 0.2] })), gear: 'none', cam: [2.6, 1.3, 0.6],
    a: { lS: [-160, 22, 0], lE: -50, lH: [0, 3], lK: 8 },
    b: { lS: [-160, 22, 0], lE: -50, lH: [-92, 3], lK: 4, spine: 0 },
  },
  decline_situp: {
    root: { pos: [0, 0.62, 0], rot: [-112, 0] }, props: [{ attach: true, box: [0.32, 0.9, 0.06], pos: [0, 0.2, -0.15] }, { box: [0.06, 0.55, 0.06], pos: [0, 0.27, -0.2] }],
    gear: 'chestDb', grip: 'neu', cam: [2.6, 1.4, 0.6],
    a: { spine: 0, lS: [-40, -18, 0], lE: -140, lH: [-48, 6], lK: 92 },
    b: { spine: 72, lS: [-40, -18, 0], lE: -140, lH: [-48, 6], lK: 92 },
  },
  cs_row: {
    root: { pos: [0, 0.98, 0], rot: [45, 0] }, props: [chestPad, { box: [0.06, 0.65, 0.06], pos: [0, 0.32, 0.38] }], gear: 'db', grip: 'neu', cam: [2.6, 1.3, 1.2],
    a: { lS: [-45, 6, 0], lE: -4, lH: [-45, 6], lK: 8 },
    b: { lS: [18, 16, 0], lE: -100, lH: [-45, 6], lK: 8 },
  },
  single_row: {
    root: { pos: [0, 0.95, 0], rot: [72, 0] }, props: [{ box: [0.34, 0.07, 1.0], pos: [-0.18, 0.42, 0.45] }, { box: [0.06, 0.42, 0.06], pos: [-0.18, 0.21, 0.45] }],
    gear: 'dbL', grip: 'neu', cam: [2.6, 1.4, 1.4],
    a: { lS: [-72, 4, 0], lE: -4, rS: [-66, -4, 0], rE: -2, lH: [-66, 8], rH: [-66, -8], lK: 10, rK: 10 },
    b: { lS: [16, 10, 0], lE: -96, rS: [-66, -4, 0], rE: -2, lH: [-66, 8], rH: [-66, -8], lK: 10, rK: 10 },
  },
  reverse_fly: {
    root: { pos: [0, 0.98, 0], rot: [45, 0] }, props: [chestPad, { box: [0.06, 0.65, 0.06], pos: [0, 0.32, 0.38] }], gear: 'db', grip: 'pro', cam: [0.4, 2.2, 2.6],
    a: { lS: [-45, 8, 0], lE: -14, lH: [-45, 6], lK: 8 },
    b: { lS: [-45, 84, 0], lE: -14, lH: [-45, 6], lK: 8 },
  },
  shoulder_press: {
    root: { pos: [0, 0.55, 0], rot: [-8, 0] }, props: [...seatAt(0.1), backPad(0.9, 0.38), { rack: true }], gear: 'bar', cam: [1.4, 1.5, 2.6],
    a: { lS: [-12, 84, 90], lE: -88, ...seatedLegs(-8) },
    b: { lS: [-14, 165, 90], lE: -8, ...seatedLegs(-8) },
  },
  incline_machine: {
    root: { pos: [0, 0.55, 0], rot: [-14, 0] }, props: [...seatAt(0.1), backPad(0.9, 0.38), { rack: true }], gear: 'bar', cam: [2.6, 1.5, 1.4],
    a: { lS: [-28, 70, 0], lE: -100, ...seatedLegs(-14) },
    b: { lS: [-118, 10, 0], lE: -6, ...seatedLegs(-14) },
  },
  oh_ext: {
    root: { pos: [0, 0.55, 0], rot: [0, 0] }, props: seatAt(0.05), gear: 'centerDb', cam: [2.4, 1.4, 1.6],
    a: { lS: [-168, -14, 0], lE: -140, ...seatedLegs(0) },
    b: { lS: [-168, -14, 0], lE: -6, ...seatedLegs(0) },
  },
  skull: {
    root: { pos: [0, 0.56, 0], rot: [-90, 0] }, props: BENCH_FLAT, gear: 'db', grip: 'neu', cam: [2.5, 1.4, 1.0],
    a: { lS: [-108, 6, 0], lE: -112, lH: [0, 8], lK: 90 },
    b: { lS: [-108, 6, 0], lE: -6, lH: [0, 8], lK: 90 },
  },
  // Muay Thai bag work (warm-up). Fighter faces +Z, bag hangs in front.
  bag_punch: {
    root: { pos: [0, 0.93, 0], rot: [0, 0] }, props: [{ bag: true }], gear: 'gloves', cam: [2.6, 1.7, 1.9], look: [0, 1.0, 0.3], alt: true, dur: 1.1,
    a: { lS: [-40, -22, 0], lE: -128, lH: [0, 8], lK: 12, neck: 8 },
    b: { lS: [-86, -6, 0], lE: -6, lH: [0, 8], lK: 12, neck: 8 },
  },
  bag_kick: {
    root: { pos: [0, 0.93, 0], rot: [0, -8] }, props: [{ bag: true }], gear: 'gloves', cam: [2.4, 1.6, 2.4], look: [0, 0.95, 0.3], dur: 1.6,
    a: { lS: [-45, -22, 0], lE: -128, rS: [-45, 22, 0], rE: -128, lH: [0, 8], lK: 10, rH: [0, -8], rK: 10 },
    b: { lS: [-50, -18, 0], lE: -130, rS: [18, -12, 0], rE: -12, lH: [0, 10], lK: 6, rH: [-58, -62], rK: 14 },
  },
  bag_knee: {
    root: { pos: [0, 0.93, 0], rot: [0, 0] }, props: [{ bag: true }], gear: 'gloves', cam: [2.8, 1.6, 1.4], look: [0, 0.95, 0.3], dur: 1.2,
    a: { lS: [-82, -14, 0], lE: -70, lH: [0, 6], lK: 8, rH: [0, -6], rK: 8 },
    b: { lS: [-56, -14, 0], lE: -96, lH: [0, 6], lK: 4, rH: [-105, -4], rK: 125 },
  },
};

// Muscle patches -> which body part glows
const PATCH_FOR = {
  chest: ['chestL', 'chestR'], chest_upper: ['chestL', 'chestR'], abs: ['abs'], obliques: ['abs'],
  lats: ['latL', 'latR'], upper_back: ['upperBack'], traps: ['upperBack'], lower_back: ['lowerBack'],
  front_delts: ['deltL', 'deltR'], side_delts: ['deltL', 'deltR'], rear_delts: ['deltL', 'deltR'],
  biceps: ['bicL', 'bicR'], triceps: ['triL', 'triR'], forearms: ['foreL', 'foreR'],
  quads: ['thighL', 'thighR'], hamstrings: ['thighL', 'thighR'], glutes: ['pelvis'], calves: ['shinL', 'shinR'],
};

// ---------- Mannequin ----------
const skin = () => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.7, metalness: 0.05 });

function capsule(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  return m;
}

function limb(r, len, mat) {
  // hangs from origin downward
  const g = new THREE.Group();
  const m = capsule(r, len - r * 2 > 0 ? len - r * 2 : 0.01, mat);
  m.position.y = -len / 2;
  g.add(m);
  return { g, m };
}

function dumbbell(len = 0.26) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.35, metalness: 0.6 });
  const plate = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.5, metalness: 0.3 });
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 10), metal);
  h.rotation.z = Math.PI / 2;
  g.add(h);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 18), plate);
    p.rotation.z = Math.PI / 2;
    p.position.x = s * (len / 2 - 0.03);
    g.add(p);
  }
  return g;
}

export function buildMannequin(accent = hex(COLOR.volt)) {
  const mats = {};
  const mk = (name) => (mats[name] = skin());
  const root = new THREE.Group();

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), mk('pelvis'));
  pelvis.scale.set(1.15, 0.7, 0.8);
  root.add(pelvis);

  const spine = new THREE.Group();
  spine.position.y = 0.04;
  root.add(spine);
  const torso = capsule(0.13, 0.26, mk('torso'));
  torso.scale.set(1.35, 1, 0.75);
  torso.position.y = 0.25;
  spine.add(torso);

  const patch = (name, pos, scale, parent = spine) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), mk(name));
    p.position.set(...pos);
    p.scale.set(...scale);
    parent.add(p);
    return p;
  };
  patch('chestL', [0.08, 0.36, 0.07], [0.85, 0.6, 0.35]);
  patch('chestR', [-0.08, 0.36, 0.07], [0.85, 0.6, 0.35]);
  patch('abs', [0, 0.15, 0.065], [0.8, 1.1, 0.35]);
  patch('latL', [0.13, 0.27, -0.04], [0.55, 1.2, 0.5]);
  patch('latR', [-0.13, 0.27, -0.04], [0.55, 1.2, 0.5]);
  patch('upperBack', [0, 0.38, -0.07], [1.2, 0.7, 0.35]);
  patch('lowerBack', [0, 0.1, -0.07], [0.8, 0.8, 0.3]);

  const neck = new THREE.Group();
  neck.position.y = 0.5;
  spine.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), mk('head'));
  head.scale.set(0.9, 1.1, 1);
  head.position.y = 0.12;
  neck.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), mats.head);
  nose.position.set(0, 0.12, 0.1);
  neck.add(nose);

  const side = (s, L) => {
    const shoulder = new THREE.Group();
    shoulder.rotation.order = 'XZY';
    shoulder.position.set(0.21 * s, 0.42, 0);
    spine.add(shoulder);
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), mk('delt' + L));
    shoulder.add(delt);
    const ua = limb(0.05, 0.3, mk('arm' + L));
    shoulder.add(ua.g);
    patch('bic' + L, [0, -0.15, 0.03], [0.5, 1.1, 0.4], shoulder);
    patch('tri' + L, [0, -0.15, -0.03], [0.5, 1.1, 0.4], shoulder);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    const fa = limb(0.042, 0.27, mk('fore' + L));
    elbow.add(fa.g);
    const hand = new THREE.Group();
    hand.position.y = -0.29;
    elbow.add(hand);
    hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), mats['fore' + L]));

    const hip = new THREE.Group();
    hip.position.set(0.1 * s, -0.05, 0);
    root.add(hip);
    const th = limb(0.075, 0.45, mk('thigh' + L));
    hip.add(th.g);
    const knee = new THREE.Group();
    knee.position.y = -0.45;
    hip.add(knee);
    const sh = limb(0.058, 0.43, mk('shin' + L));
    knee.add(sh.g);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.2), mats['shin' + L]);
    foot.position.set(0, -0.45, 0.05);
    knee.add(foot);
    return { shoulder, elbow, hand, hip, knee };
  };
  const L = side(1, 'L');
  const R = side(-1, 'R');

  return { root, spine, neck, L, R, mats, accent };
}

export function highlight(man, muscles, primary) {
  const glow = new THREE.Color(man.accent);
  for (const m of Object.values(man.mats)) {
    m.color.set(SKIN);
    m.emissive.set(0x000000);
  }
  const apply = (list, strength) => list.forEach((mu) => (PATCH_FOR[mu] || []).forEach((p) => {
    const m = man.mats[p];
    if (!m) return;
    m.color.copy(glow).lerp(new THREE.Color(SKIN), 1 - strength);
    m.emissive.copy(glow).multiplyScalar(0.18 * strength);
  }));
  apply(muscles || [], 0.55);
  apply(primary || [], 1);
}

// ---------- Scene ----------
// Bag combo: real strike sequence, seen from the fighter's lead side so punches read clearly.
export function comboAnim(call) {
  return {
    root: { pos: [0, 0.93, 0], rot: [0, 0, 0] }, props: [{ bag: true }], gear: 'gloves',
    cam: [3.1, 1.5, -0.75], look: [0, 0.95, 0.33], keys: comboKeys(call),
  };
}

export function createViewer(canvas, { interactive = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 50);
  scene.add(new THREE.HemisphereLight(0xf4f4f0, 0x2a2a2a, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(2, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xf4f4f0, 0.8);
  rim.position.set(-3, 2, -2);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), new THREE.MeshStandardMaterial({ color: hex(COLOR.graphite), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.385, 1.4, 64), new THREE.MeshBasicMaterial({ color: hex(COLOR.volt), transparent: true, opacity: 0.55 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.002;
  scene.add(ring);

  const man = buildMannequin();
  scene.add(man.root);
  const propGroup = new THREE.Group();
  scene.add(propGroup);
  const attachGroup = new THREE.Group();
  man.root.add(attachGroup);

  const propMat = new THREE.MeshStandardMaterial({ color: 0x6b6b6b, roughness: 0.6, metalness: 0.2 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.8 });
  const dbs = { L: dumbbell(), R: dumbbell(), C: dumbbell(0.3) };
  const gloves = [man.L.hand, man.R.hand].map((h) => {
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5 }));
    g.scale.set(1, 1.15, 1.1);
    h.add(g);
    return g;
  });
  man.L.hand.add(dbs.L);
  man.R.hand.add(dbs.R);
  scene.add(dbs.C);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 10), new THREE.MeshStandardMaterial({ color: 0xbdbdb8, metalness: 0.8, roughness: 0.3 }));
  scene.add(bar);
  const rails = new THREE.Group();
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.05), propMat);
    r.position.set(s * 0.62, 0.95, 0);
    rails.add(r);
  }
  scene.add(rails);

  let anim = null;
  let controls = null;
  if (interactive) {
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 1.5;
    controls.maxDistance = 5;
    controls.target.set(0, 0.75, 0);
  }

  function clearProps() {
    for (const g of [propGroup, attachGroup]) while (g.children.length) {
      const c = g.children.pop();
      c.geometry?.dispose();
    }
  }

  function setAnim(name, muscles = {}) {
    anim = String(name).startsWith('combo:') ? comboAnim(name.slice(6)) : ANIMS[name] || ANIMS.lateral_raise;
    clearProps();
    for (const p of anim.props || []) {
      if (p.rack) continue;
      if (p.bag) {
        const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.0, 24), new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.75 }));
        bag.position.set(0, 1.15, 0.66);
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 6), propMat);
        chain.position.set(0, 1.87, 0.66);
        propGroup.add(bag, chain);
        continue;
      }
      let m;
      if (p.box) m = new THREE.Mesh(new THREE.BoxGeometry(...p.box), p.attach ? padMat : propMat);
      else if (p.cyl) {
        m = new THREE.Mesh(new THREE.CylinderGeometry(p.cyl[0], p.cyl[0], p.cyl[1], 14), padMat);
        m.rotation.z = Math.PI / 2;
      }
      m.position.set(...p.pos);
      (p.attach ? attachGroup : propGroup).add(m);
    }
    rails.visible = !!(anim.props || []).some((p) => p.rack);
    const r = anim.root;
    man.root.position.set(...r.pos);
    man.root.rotation.set(D(r.rot[0]), D(r.rot[2] || 0), D(r.rot[1] || 0));
    const gear = anim.gear;
    gloves.forEach((g) => (g.visible = gear === 'gloves'));
    dbs.L.visible = gear === 'db' || gear === 'dbL';
    dbs.R.visible = gear === 'db';
    dbs.C.visible = gear === 'centerDb' || gear === 'chestDb';
    bar.visible = gear === 'bar';
    for (const d of [dbs.L, dbs.R]) d.rotation.set(0, anim.grip === 'neu' ? Math.PI / 2 : 0, 0);
    highlight(man, muscles.secondary, muscles.primary);
    if (!interactive || !controls.__set) {
      camera.position.set(...(anim.cam || [2.4, 1.4, 1.8]));
      const look = anim.look || [0, 0.7, 0];
      camera.lookAt(...look);
      if (controls) { controls.target.set(...look); controls.update(); controls.__set = true; }
    }
  }

  const get = (pose, k, side) => {
    const key = side + k;
    if (pose[key] !== undefined) return pose[key];
    if (side === 'r') {
      const v = pose['l' + k];
      if (v === undefined) return undefined;
      if (Array.isArray(v)) return v.map((x, i) => (i === 0 ? x : -x));
      return v;
    }
    return undefined;
  };
  const lerp = (a, b, t) => (a === undefined ? 0 : a + ((b ?? a) - a) * t);
  const lerpArr = (a, b, t, n) => Array.from({ length: n }, (_, i) => lerp(a?.[i] ?? 0, b?.[i] ?? a?.[i] ?? 0, t));

  function poseKeys(t) {
    const keys = anim.keys;
    const total = keys.reduce((x, k) => x + k.d, 0);
    let u = t % total, i = 0;
    while (u > keys[i].d) { u -= keys[i].d; i++; }
    const A = keys[i].p, B = keys[(i + 1) % keys.length].p;
    const e = u / keys[i].d;
    const p = e * e * (3 - 2 * e);
    for (const [side, s] of [['l', man.L], ['r', man.R]]) {
      const S = lerpArr(A[side + 'S'], B[side + 'S'], p, 3);
      s.shoulder.rotation.set(D(S[0]), D(S[2]), D(S[1]));
      s.elbow.rotation.x = D(lerp(A[side + 'E'], B[side + 'E'], p));
      const H = lerpArr(A[side + 'H'], B[side + 'H'], p, 2);
      s.hip.rotation.set(D(H[0]), 0, D(H[1]));
      s.knee.rotation.x = D(lerp(A[side + 'K'], B[side + 'K'], p));
    }
    man.spine.rotation.set(D(lerp(A.spine || 0, B.spine || 0, p)), D(lerp(A.twist || 0, B.twist || 0, p)), 0);
    man.neck.rotation.set(D(lerp(A.neck || 0, B.neck || 0, p)), D(-lerp(A.twist || 0, B.twist || 0, p) * 0.6), 0);
    man.root.position.y = anim.root.pos[1] + lerp(A.dy || 0, B.dy || 0, p);
  }

  function pose(t) {
    if (anim.keys) return poseKeys(t);
    man.spine.rotation.y = 0; man.neck.rotation.y = 0;
    const { a, b } = anim;
    const dur = anim.dur || 2.4;
    const phase = (t / dur) % 1;
    const ease = (p) => (1 - Math.cos(p * Math.PI * 2)) / 2;
    for (const [side, s] of [['l', man.L], ['r', man.R]]) {
      const p = ease(anim.alt && side === 'r' ? (phase + 0.5) % 1 : phase);
      const S = lerpArr(get(a, 'S', side), get(b, 'S', side), p, 3);
      s.shoulder.rotation.set(D(S[0]), D(S[2]), D(S[1]));
      s.elbow.rotation.x = D(lerp(get(a, 'E', side), get(b, 'E', side), p));
      const H = lerpArr(get(a, 'H', side), get(b, 'H', side), p, 2);
      s.hip.rotation.set(D(H[0]), 0, D(H[1]));
      s.knee.rotation.x = D(lerp(get(a, 'K', side), get(b, 'K', side), p));
    }
    const p = ease(phase);
    man.spine.rotation.x = D(lerp(a.spine || 0, b.spine ?? a.spine ?? 0, p));
    man.neck.rotation.x = D(lerp(a.neck || 0, b.neck ?? a.neck ?? 0, p));

    if (bar.visible || dbs.C.visible) {
      man.root.updateMatrixWorld(true);
      const pl = new THREE.Vector3(), pr = new THREE.Vector3();
      man.L.hand.getWorldPosition(pl);
      man.R.hand.getWorldPosition(pr);
      if (bar.visible) {
        const mid = pl.clone().add(pr).multiplyScalar(0.5);
        const dir = pr.clone().sub(pl);
        const len = dir.length();
        bar.position.copy(mid);
        bar.scale.set(1, len + 0.5, 1);
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        rails.children.forEach((r) => (r.position.z = mid.z));
      }
      if (dbs.C.visible) {
        dbs.C.position.copy(pl).add(pr).multiplyScalar(0.5);
        if (anim.gear === 'chestDb') {
          dbs.C.quaternion.copy(man.spine.getWorldQuaternion(new THREE.Quaternion()));
          dbs.C.rotateY(Math.PI / 2);
        } else {
          dbs.C.quaternion.copy(man.L.elbow.getWorldQuaternion(new THREE.Quaternion()));
          dbs.C.rotateZ(Math.PI / 2);
          dbs.C.translateX(0.06);
        }
      }
    }
  }

  let raf = 0, running = false, speed = 1, t0 = performance.now(), tAcc = 0, last = performance.now();
  function frame(now) {
    if (!running) return;
    tAcc += ((now - last) / 1000) * speed;
    last = now;
    if (anim) pose(tAcc);
    controls?.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  return {
    setAnim,
    setSpeed: (s) => (speed = s),
    resize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    renderAt(t) { if (anim) pose(t); renderer.render(scene, camera); },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      controls?.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); });
      renderer.dispose();
    },
  };
}
