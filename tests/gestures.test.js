// node --test tests/
const test = require('node:test');
const assert = require('node:assert');
require('../extension/engine/core.js');
require('../extension/engine/gestures.js');
const MCM = globalThis.__MCM;

const ASPECT = 16 / 9;
const S = 1.6; // metres -> frame heights

// A metric right hand pointing up, wrist at the origin.
function skeleton({ up = [], thumb = false, spread = 0, pinchMiddle = false } = {}) {
  const p = new Array(21);
  p[0] = [0, 0, 0];
  const bases = { index: [5, -0.028, -0.09], middle: [9, 0, -0.095], ring: [13, 0.02, -0.09], pinky: [17, 0.038, -0.08] };
  for (const [name, [i, x, y]] of Object.entries(bases)) {
    const lean = name === 'index' ? -spread : name === 'middle' ? spread : 0;
    p[i] = [x, y, 0];
    if (up.includes(name)) {
      [0.04, 0.066, 0.088].forEach((d, k) => (p[i + 1 + k] = [x + Math.sin(lean) * d, y - Math.cos(lean) * d, 0]));
    } else {
      p[i + 1] = [x, y - 0.032, -0.012];
      p[i + 2] = [x, y - 0.016, -0.03];
      p[i + 3] = [x, y + 0.008, -0.028];
    }
  }
  p[1] = [-0.025, -0.022, 0];
  p[2] = [-0.045, -0.045, -0.004];
  p[3] = thumb ? [-0.063, -0.07, -0.004] : [-0.032, -0.072, -0.022];
  p[4] = thumb ? [-0.08, -0.093, -0.004] : [-0.008, -0.078, -0.03];
  if (pinchMiddle) {
    p[10] = [0, -0.13, -0.02];
    p[11] = [-0.008, -0.135, -0.045];
    p[12] = [-0.018, -0.118, -0.05];
    p[3] = [-0.045, -0.09, -0.035];
    p[4] = [-0.022, -0.115, -0.05];
  }
  return p;
}

const THUMBS_UP = (() => {
  const p = skeleton({});
  // Fist turned sideways with the thumb pointing to the ceiling.
  p[1] = [-0.02, -0.03, 0];
  p[2] = [-0.03, -0.085, 0];
  p[3] = [-0.032, -0.12, 0];
  p[4] = [-0.033, -0.15, 0];
  return p;
})();

// Place a skeleton so that the hand centre lands at (x, y) in frame-height units.
function hand(x, y, pose) {
  const pts = Array.isArray(pose) ? pose : skeleton(pose);
  const c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + pts[i][0] / 5, a[1] + pts[i][1] / 5], [0, 0]);
  return {
    landmarks: pts.map((q) => ({ x: (x + (q[0] - c[0]) * S) / ASPECT, y: y + (q[1] - c[1]) * S, z: (q[2] * S) / ASPECT })),
    world: pts.map((q) => ({ x: q[0], y: q[1], z: q[2] })),
  };
}

// Thumb and index tips touching, with the other fingers either out (OK) or curled (pinch).
function pinched(up) {
  const p = skeleton({ up });
  p[6] = [-0.034, -0.118, -0.006];
  p[7] = [-0.05, -0.117, -0.014];
  p[8] = [-0.058, -0.096, -0.02];
  p[3] = [-0.058, -0.068, -0.016];
  p[4] = [-0.06, -0.092, -0.022];
  return p;
}

const THUMBS_DOWN = (() => {
  const p = skeleton({});
  p[1] = [-0.025, -0.02, 0];
  p[2] = [-0.042, -0.02, 0];
  p[3] = [-0.046, 0.018, 0];
  p[4] = [-0.05, 0.056, 0];
  return p;
})();

// Turn a skeleton clockwise about the wrist (degrees), or scale it (nearer the lens).
const turned = (pose, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return (Array.isArray(pose) ? pose : skeleton(pose)).map(([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]);
};
const scaled = (pose, k) => (Array.isArray(pose) ? pose : skeleton(pose)).map((q) => q.map((v) => v * k));

const POSES = {
  fist: {},
  open: { up: ['index', 'middle', 'ring', 'pinky'], thumb: true },
  v: { up: ['index', 'middle'], spread: 0.22 },
  two: { up: ['index', 'middle'] },
  point: { up: ['index'] },
  three: { up: ['index', 'middle', 'ring'] },
  horns: { up: ['index', 'pinky'] },
  ok: pinched(['middle', 'ring', 'pinky']),
  thumbsdown: THUMBS_DOWN,
};

const CX = ASPECT / 2;
const CY = 0.4;
const FW = 0.26;
const FH = 0.34;
const EYE = CY - 0.04;
function faceLandmarks() {
  const lm = Array.from({ length: 478 }, () => ({ x: CX / ASPECT, y: CY, z: 0 }));
  const set = (i, x, y) => (lm[i] = { x: x / ASPECT, y, z: 0 });
  set(33, CX - 0.08, EYE);
  set(133, CX - 0.03, EYE);
  set(362, CX + 0.03, EYE);
  set(263, CX + 0.08, EYE);
  set(234, CX - FW / 2, CY);
  set(454, CX + FW / 2, CY);
  set(10, CX, CY - FH / 2);
  set(152, CX, CY + FH / 2);
  set(1, CX, CY + 0.02);
  set(13, CX, CY + 0.07);
  set(14, CX, CY + 0.08);
  return lm;
}
const FACE = faceLandmarks();

const gesture = (hands, segment) => {
  const infos = hands.map((h) => MCM.handInfo(h, ASPECT));
  return MCM.staticGesture(infos, MCM.faceInfo(FACE, ASPECT), segment)?.id ?? null;
};
const make = (segment) => {
  const rec = new MCM.Recognizer();
  rec.setSegment(segment);
  return rec;
};
const CHIN = CY + FH / 2;
const FOREHEAD = CY - FH / 2;

// Feed the recogniser at 30 fps.
function run(rec, from, ms, hands, mode = 'idle') {
  const events = [];
  let last;
  for (let t = from; t <= from + ms; t += 33) {
    last = rec.update(t, { hands: typeof hands === 'function' ? hands(t - from) : hands, face: FACE }, ASPECT, mode);
    if (last.trigger) events.push(last.trigger);
  }
  return { events, last };
}

test('hand poses are classified', () => {
  for (const [name, pose] of Object.entries(POSES)) {
    assert.strictEqual(MCM.handInfo(hand(0.5, 0.5, pose), ASPECT).pose, name, name);
  }
  assert.strictEqual(MCM.handInfo(hand(0.5, 0.5, THUMBS_UP), ASPECT).pose, 'thumbsup');
});

// One realistic way of making every gesture: a fixed pose, or hands that move over time.
const both = (dx, y, pose) => [hand(CX - dx, y, pose), hand(CX + dx, y, pose)];
const GESTURES = {
  heroes: {
    optic: [hand(CX - 0.05, EYE + 0.06, POSES.v)],
    mask: [hand(CX, CY, POSES.open)],
    telepath: [hand(CX - FW / 2 - 0.02, EYE + 0.19, POSES.point), hand(CX + FW / 2 + 0.08, EYE + 0.19, POSES.point)],
    claws: both(0.3, 0.75, POSES.fist),
    bifrost: [hand(CX + 0.32, EYE - 0.08, POSES.fist)],
    rings: both(0.4, 0.62, POSES.open),
    portal: (t) => [hand(CX + 0.35 + 0.14 * Math.cos(t / 180), 0.63 + 0.14 * Math.sin(t / 180), POSES.point)],
    snap: (t) => [hand(CX + 0.3, 0.65, t < 300 ? { up: ['index'], pinchMiddle: true } : { up: ['index'], thumb: true })],
  },
  anime: {
    phoenix: both(0.3, 0.76, POSES.fist),
    lotus: both(0.07, CHIN + 0.12, POSES.open),
    storm: both(0.62, 0.55, POSES.open),
    lantern: (t) => [hand(CX + 0.35, 0.65, t < 700 ? POSES.fist : POSES.open)],
    kaleido: both(0.06, 0.7, POSES.two),
    slingshot: (t) => both(0.1 + Math.min(0.3, t / 2500), 0.7, pinched([])),
    breaker: (t) => [hand(CX + 0.25, 0.62, scaled(POSES.fist, 0.9 + Math.max(0, Math.min(1, (t - 400) / 250)) * 0.9))],
    comet: (t) => [hand(CX + 0.45 - Math.max(0, Math.min(1, (t - 400) / 260)) * 0.6, 0.66, POSES.two)],
    globe: [hand(CX + 0.3, 0.74, POSES.ok)],
    freeze: [hand(CX, 0.6, turned(POSES.open, 90)), hand(CX + 0.01, 0.6 + 0.165, POSES.open)],
  },
  exits: {
    tv: [hand(CX + 0.35, 0.65, POSES.thumbsdown)],
    code: [hand(CX + 0.35, 0.65, POSES.horns)],
    blackhole: [hand(CX + 0.35, 0.65, POSES.ok)],
    plane: (t) => [hand(CX + 0.38 + Math.sin(t / 130) * 0.13, 0.55, POSES.open)],
    beamup: [hand(CX + 0.3, FOREHEAD + 0.06, POSES.point)],
    confetti: [hand(CX + 0.35, 0.65, POSES.three)],
  },
};

test('every power in every segment has a gesture here', () => {
  for (const s of MCM.SEGMENTS) assert.deepStrictEqual(Object.keys(GESTURES[s.id]).sort(), MCM.powersIn(s.id).map((p) => p.id).sort(), s.id);
});

for (const [segment, list] of Object.entries(GESTURES)) {
  for (const [power, hands] of Object.entries(list)) {
    test(`${segment}: the ${power} gesture fires ${power} and nothing else`, () => {
      assert.deepStrictEqual(run(make(segment), 1000, 1900, hands).events, [power]);
    });
  }
}

test('everyday meeting poses do nothing in any segment', () => {
  const everyday = {
    'chin on fist': [hand(CX + 0.02, CHIN + 0.1, POSES.fist)],
    'one raised palm': [hand(CX + 0.45, CY, POSES.open)],
    'peace sign away from the face': [hand(CX + 0.45, 0.4, POSES.v)],
    'pointing at the screen': [hand(CX + 0.4, 0.8, POSES.point)],
    'thumbs up while visible': [hand(CX + 0.4, 0.8, THUMBS_UP)],
    'hands resting apart on the desk': both(0.35, 0.92, turned(POSES.open, 90)),
    'no hands': [],
  };
  for (const s of MCM.SEGMENTS) {
    for (const [name, hands] of Object.entries(everyday)) {
      assert.deepStrictEqual(run(make(s.id), 1000, 2500, hands).events, [], `${s.id}: ${name}`);
    }
  }
});

test('fingertips that touch on screen count, even when the depth estimate keeps them apart', () => {
  const { landmarks } = hand(CX + 0.35, 0.65, POSES.ok);
  const world = landmarks.map((p) => ({ x: p.x * ASPECT, y: p.y, z: 0 }));
  world[4] = { ...world[4], z: 0.05 }; // thumb tip read as well in front of the index tip
  assert.strictEqual(MCM.handInfo({ landmarks, world }, ASPECT).pose, 'ok');
});

test('three counted with the thumb is still three', () => {
  const pose = { up: ['index', 'middle'], thumb: true, spread: 0.22 };
  assert.strictEqual(MCM.handInfo(hand(0.5, 0.5, pose), ASPECT).pose, 'three');
});

test('two fingers count whether spread or together', () => {
  for (const pose of [POSES.v, POSES.two]) assert.strictEqual(gesture([hand(CX - 0.05, EYE + 0.06, pose)], 'heroes'), 'optic');
});

test('a second hand resting in view does not switch the one-handed moves off', () => {
  const rest = hand(CX - 0.55, 0.9, turned(POSES.open, 70));
  for (const power of ['lantern', 'breaker', 'comet']) {
    const moving = GESTURES.anime[power];
    assert.deepStrictEqual(run(make('anime'), 1000, 1900, (t) => [rest, ...moving(t)]).events, [power], power);
  }
});

test('a slash still counts when the hand blurs or vanishes on the way', () => {
  const at = (x, pose) => [hand(x, 0.66, pose)];
  const blurred = (t) => (t < 500 ? at(CX + 0.45, POSES.two) : t < 640 ? at(CX + 0.2, POSES.fist) : at(CX - 0.25, POSES.open));
  assert.deepStrictEqual(run(make('anime'), 1000, 1200, blurred).events, ['comet']);
  const gone = (t) => (t < 500 ? at(CX + 0.5, POSES.two) : t < 700 ? [] : at(CX - 0.45, POSES.two));
  assert.deepStrictEqual(run(make('anime'), 1000, 1200, gone).events, ['comet']);
});

test('waving from the wrist counts, although the middle of the hand hardly moves', () => {
  const wave = (t) => [hand(CX + 0.38, 0.55, turned(POSES.open, Math.sin(t / 130) * 22))];
  assert.deepStrictEqual(run(make('exits'), 1000, 1900, wave).events, ['plane']);
});

test('the slingshot also works with the other fingers left out, like an OK sign', () => {
  const pull = (t) => both(0.1 + Math.min(0.3, t / 2500), 0.7, POSES.ok);
  assert.deepStrictEqual(run(make('anime'), 1000, 1900, pull).events, ['slingshot']);
});

test('palms that keep drifting are talking, not a held pose', () => {
  const drift = (t) => {
    const dx = 0.4 + Math.min(t, 3000) / 9000;
    return both(dx, 0.62, POSES.open);
  };
  assert.deepStrictEqual(run(make('heroes'), 1000, 2500, drift).events, []);
});

test('lotus: hands fanned like a flower, but not fanned towards each other or held wide', () => {
  const fan = (dx, lean) => [hand(CX - dx, CHIN + 0.14, turned(POSES.open, -lean)), hand(CX + dx, CHIN + 0.14, turned(POSES.open, lean))];
  assert.strictEqual(gesture(fan(0.07, 35), 'anime'), 'lotus');
  assert.strictEqual(gesture(fan(0.07, -45), 'anime'), null);
  assert.strictEqual(gesture(fan(0.3, 35), 'anime'), null);
});

test('a pose that only flickers past does not add up to a hold', () => {
  const glimpses = (t) => [hand(CX + 0.35, 0.65, Math.round(t / 33.3) % 5 === 0 ? POSES.horns : POSES.open)];
  assert.deepStrictEqual(run(make('exits'), 1000, 2500, glimpses).events, []);
  const patchy = (t) => [hand(CX + 0.35, 0.65, Math.round(t / 33.3) % 4 === 0 ? POSES.open : POSES.horns)];
  assert.deepStrictEqual(run(make('exits'), 1000, 1500, patchy).events, ['code'], 'an unsteady but real hold still works');
});

test('switching segments changes what a pose does', () => {
  const fists = both(0.3, 0.76, POSES.fist);
  assert.strictEqual(gesture(fists, 'heroes'), 'claws');
  assert.strictEqual(gesture(fists, 'anime'), 'phoenix');
  assert.strictEqual(gesture(fists, 'exits'), null);
  const rec = make('heroes');
  run(rec, 1000, 300, fists);
  rec.setSegment('exits');
  assert.deepStrictEqual(run(rec, 1333, 1500, fists).events, [], 'a half-held pose does not carry over');
});

test('waving with both hands does not summon the rings or the storm', () => {
  const wave = (t) => {
    const dx = Math.sin(t / 110) * 0.14;
    return [hand(CX - 0.6 + dx, 0.6, POSES.open), hand(CX + 0.6 + dx, 0.6, POSES.open)];
  };
  assert.deepStrictEqual(run(make('heroes'), 1000, 2500, wave).events, []);
  assert.deepStrictEqual(run(make('anime'), 1000, 2500, wave).events, []);
});

test('a pose fires once after the hold, and again only after letting go', () => {
  const rec = new MCM.Recognizer();
  const fists = [hand(CX - 0.3, 0.75, POSES.fist), hand(CX + 0.3, 0.75, POSES.fist)];
  assert.deepStrictEqual(run(rec, 1000, 400, fists).events, [], 'too short');
  assert.deepStrictEqual(run(rec, 1433, 3000, fists).events, ['claws'], 'fires exactly once');
  run(rec, 4500, 1500, []);
  assert.deepStrictEqual(run(rec, 6100, 1200, fists).events, ['claws']);
});

test('waving or holding a finger does not open a portal', () => {
  const at = (x, y) => [hand(x, y + 0.18, POSES.point)];
  const sideways = (t) => at(CX + 0.35 + 0.16 * Math.sin(t / 160), 0.45);
  assert.deepStrictEqual(run(new MCM.Recognizer(), 1000, 2500, sideways).events, []);
  const still = () => at(CX + 0.35, 0.45);
  assert.deepStrictEqual(run(new MCM.Recognizer(), 1000, 2500, still).events, []);
});

test('a snap needs the pinch and then the release into the palm', () => {
  const where = [CX + 0.3, 0.65];
  const ready = [hand(...where, { up: ['index'], pinchMiddle: true })];
  const snapped = [hand(...where, { up: ['index'], thumb: true })]; // middle in the palm, thumb clear
  const opened = [hand(...where, POSES.open)];

  let rec = new MCM.Recognizer();
  run(rec, 1000, 300, ready);
  assert.deepStrictEqual(run(rec, 1333, 100, snapped).events, ['snap']);

  rec = new MCM.Recognizer();
  run(rec, 1000, 300, ready);
  assert.deepStrictEqual(run(rec, 1333, 200, opened).events, [], 'just opening the hand');

  rec = new MCM.Recognizer();
  run(rec, 1000, 300, ready);
  assert.deepStrictEqual(run(rec, 1333, 200, [hand(...where, POSES.fist)]).events, [], 'closing into a fist');

  rec = new MCM.Recognizer();
  assert.deepStrictEqual(run(rec, 1000, 1000, [hand(...where, POSES.fist)]).events, [], 'a fist on its own');
});

test('once gone, only a thumbs-up brings you back', () => {
  const rec = new MCM.Recognizer();
  const fists = [hand(CX - 0.3, 0.75, POSES.fist), hand(CX + 0.3, 0.75, POSES.fist)];
  assert.deepStrictEqual(run(rec, 1000, 1500, fists, 'gone').events, []);
  assert.deepStrictEqual(run(rec, 3000, 1200, [hand(CX + 0.3, 0.6, THUMBS_UP)], 'gone').events, ['return']);
});

test('a thumbs-up raised during the vanish still brings you back', () => {
  const rec = new MCM.Recognizer();
  const fists = [hand(CX - 0.3, 0.75, POSES.fist), hand(CX + 0.3, 0.75, POSES.fist)];
  assert.deepStrictEqual(run(rec, 1000, 1000, fists).events, ['claws']);
  run(rec, 2033, 3000, [hand(CX + 0.3, 0.6, THUMBS_UP)], 'busy');
  assert.deepStrictEqual(run(rec, 5100, 1500, [hand(CX + 0.3, 0.6, THUMBS_UP)], 'gone').events, ['return']);
});

test('a pose still held when you reappear does not fire again', () => {
  const rec = new MCM.Recognizer();
  const fists = [hand(CX - 0.3, 0.75, POSES.fist), hand(CX + 0.3, 0.75, POSES.fist)];
  assert.deepStrictEqual(run(rec, 1000, 1000, fists).events, ['claws']);
  run(rec, 2033, 4000, fists, 'busy');
  assert.deepStrictEqual(run(rec, 6100, 3000, fists).events, []);
});

test('the face is remembered while a hand covers it', () => {
  const rec = new MCM.Recognizer();
  run(rec, 1000, 300, []);
  let fired = [];
  for (let t = 1333; t < 2500; t += 33) {
    const r = rec.update(t, { hands: [hand(CX, CY, POSES.open)], face: null }, ASPECT);
    if (r.trigger) fired.push(r.trigger);
  }
  assert.deepStrictEqual(fired, ['mask']);
});
