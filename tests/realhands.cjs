// Pose recognition on photos of real hands, through the bundled tracker.
//
//   NODE_PATH=$(npm root -g) node tests/realhands.cjs <folder> [cache.json]
//
// <folder> holds images/gestures.png and images/hagrid_samples.jpg from
// github.com/hukenovs/hagrid (CC BY-SA 4.0). They are used for testing only and are
// not part of the extension. With a cache file, the tracker runs once and later runs
// only re-score the recognizer, which takes a second.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
require('../extension/engine/core.js');
require('../extension/engine/gestures.js');
const MCM = globalThis.__MCM;

// [name, sheet, x, y, width, height, what it should be read as ('' = no sign at all)]
const T = (name, x, y, want) => [name, 'gestures.png', x, y, 298, 298, want];
const P = (name, x, y, w, h, want) => [name, 'hagrid_samples.jpg', x, y, w, h, want];
const TILES = [
  T('dislike', 505, 102, 'thumbsdown'), T('fist', 825, 102, 'fist'), T('like', 1466, 102, 'thumbsup'), T('four', 1146, 102, 'open'),
  T('ok', 185, 494, 'ok'), T('one', 505, 494, 'point'), T('palm', 825, 494, 'open'), T('peace', 1146, 494, 'v'),
  T('peace-inv', 1466, 494, 'v'), T('rock', 1785, 494, 'horns'), T('stop', 185, 886, 'open'), T('stop-inv', 505, 886, 'open'),
  T('three', 825, 886, 'three'), T('three-thumb', 1146, 886, 'three'), T('two-up', 1466, 886, 'two'), T('two-up-inv', 1785, 886, 'two'),
  T('call', 185, 102, ''), T('pinkie', 2426, 494, ''), T('middle', 2108, 886, ''),
  P('room-like', 1776, 1248, 373, 372, 'thumbsup'), P('room-dislike', 7, 1248, 443, 372, 'thumbsdown'),
  P('room-fist', 881, 858, 688, 385, 'fist'), P('room-four', 1852, 858, 288, 385, 'open'),
];
// Two-hand photos: [name, sheet, x, y, w, h, the anime gesture it should fire ('' = none)]
const PAIRS = [
  T('palms-together', 985, 1278, 'lotus'), P('room-palms-1', 1327, 418, 578, 435, 'lotus'), P('room-palms-2', 740, 1248, 244, 372, 'lotus'),
  T('timeout', 1305, 1278, 'freeze'), T('two-Ls', 664, 1278, ''), T('heart', 2266, 1278, ''), T('crossed', 1946, 1278, ''),
];

// Two hands in one frame, cut out of the sheet: [name, anime gesture, left tile, right tile, lean in degrees].
// The right hand is mirrored; each is pivoted at its wrist.
const PALM_TILE = [825, 494];
const SEAL_TILE = [505, 494];
const BUILT = [
  ['built-flower', 'lotus', PALM_TILE, 35], ['built-upright', 'lotus', PALM_TILE, 0], ['built-seal', 'kaleido', SEAL_TILE, 0],
];

async function track(folder) {
  const { chromium, serve, loadEngine } = require('./harness');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await serve(page, { photos: folder });
  await loadEngine(page, { mediapipe: true });
  const samples = await page.evaluate(async ({ TILES, PAIRS, BUILT }) => {
    const get = async (p) => new Uint8Array(await (await fetch(`/extension/${p}`)).arrayBuffer());
    const [wasm, model] = await Promise.all([get('vendor/vision_wasm_internal.wasm'), get('models/hand_landmarker.task')]);
    globalThis.ModuleFactory = globalThis.__MCM_ModuleFactory;
    globalThis.Module = { wasmBinary: wasm.buffer };
    const tracker = await __MCM_VISION.HandLandmarker.createFromOptions(
      { wasmLoaderPath: '', wasmBinaryPath: 'vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', numHands: 2 },
    );
    const sheets = {};
    const frame = new OffscreenCanvas(640, 360);
    const g = frame.getContext('2d');
    const out = [];
    const see = async (tile, v, pair) => {
      const [name, file, x, y, w, h, want] = tile;
      sheets[file] ||= await createImageBitmap(await (await fetch(`/photos/${file}`)).blob());
      const k = v.size / h;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.filter = 'none';
      g.fillStyle = '#b9b6b0';
      g.fillRect(0, 0, 640, 360);
      g.translate(320, v.cy);
      g.rotate((v.turn * Math.PI) / 180);
      g.scale(v.mirror ? -v.squeeze : v.squeeze, 1);
      g.filter = `brightness(${v.light}) blur(${v.blur}px)`;
      g.drawImage(sheets[file], x, y, w, h, -(w * k) / 2, -v.size / 2, w * k, v.size);
      const r = tracker.detect(frame);
      const round = (list) => list.map((p) => ({ x: +p.x.toFixed(5), y: +p.y.toFixed(5), z: +p.z.toFixed(5) }));
      out.push({ name, want, pair, hands: r.landmarks.map((l, i) => ({ landmarks: round(l), world: round(r.worldLandmarks[i]) })) });
    };
    const base = { turn: 0, mirror: false, light: 1, blur: 0, squeeze: 1, cy: 200 };
    for (const tile of TILES) {
      const sizes = tile[1] === 'gestures.png' ? [170, 260] : [300, 360];
      const turns = tile[1] === 'gestures.png' ? [-25, -12, 0, 12, 25] : [-12, -6, 0, 6, 12];
      for (const turn of turns) for (const size of sizes) for (const mirror of [false, true]) await see(tile, { ...base, turn, size, mirror, cy: size > 280 ? 180 : 200 });
      for (const extra of [{ light: 0.55 }, { light: 1.3 }, { blur: 1.5 }, { squeeze: 0.8 }]) {
        for (const turn of [0, turns[3]]) await see(tile, { ...base, ...extra, turn, size: sizes[1] });
      }
    }
    for (const tile of PAIRS) {
      for (const turn of [-6, 0, 6]) for (const size of [260, 330, 400]) for (const mirror of [false, true]) await see(tile, { ...base, turn, size, mirror, cy: 220 }, true);
    }
    // Cut a hand off its plain grey background.
    const sheet = sheets['gestures.png'];
    const cut = ([x, y]) => {
      const c = new OffscreenCanvas(298, 298);
      const cg = c.getContext('2d', { willReadFrequently: true });
      cg.drawImage(sheet, x, y, 298, 298, 0, 0, 298, 298);
      const data = cg.getImageData(0, 0, 298, 298);
      for (let i = 0; i < data.data.length; i += 4) {
        const [r, gg, b] = data.data.subarray(i, i + 3);
        if (Math.max(r, gg, b) - Math.min(r, gg, b) < 30) data.data[i + 3] = 0;
      }
      cg.putImageData(data, 0, 0);
      return c;
    };
    for (const [name, want, tile, lean] of BUILT) {
      const hand = cut(tile);
      for (const gap of [0.3, 0.45, 0.6, 0.75]) {
        for (const size of [150, 200, 240]) {
          for (const extra of [-6, 0, 6]) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.filter = 'none';
            g.fillStyle = '#b9b6b0';
            g.fillRect(0, 0, 640, 360);
            for (const side of [-1, 1]) {
              g.setTransform(1, 0, 0, 1, 320 + (side * gap * size) / 2, 285);
              g.rotate((side * (lean + extra) * Math.PI) / 180);
              g.scale(-side, 1);
              g.drawImage(hand, -0.47 * size, -0.82 * size, size, size);
            }
            const r = tracker.detect(frame);
            const round = (list) => list.map((p) => ({ x: +p.x.toFixed(5), y: +p.y.toFixed(5), z: +p.z.toFixed(5) }));
            out.push({ name, want, pair: true, gap, hands: r.landmarks.map((l, i) => ({ landmarks: round(l), world: round(r.worldLandmarks[i]) })) });
          }
        }
      }
    }
    return out;
  }, { TILES, PAIRS, BUILT });
  await browser.close();
  return samples;
}

const SIGNS = new Set(['fist', 'open', 'v', 'two', 'point', 'thumbsup', 'thumbsdown', 'ok', 'horns', 'three', 'pinch']);

function score(samples) {
  const single = new Map();
  const pairs = new Map();
  for (const s of samples) {
    const hands = s.hands.map((h) => MCM.handInfo(h, 640 / 360));
    const table = s.pair ? pairs : single;
    const row = table.get(s.name) || { want: s.want, n: 0, right: 0, seen: 0, got: {} };
    table.set(s.name, row);
    row.n++;
    let got;
    if (s.pair) {
      got = MCM.staticGesture(hands, null, 'anime')?.id || '';
      if (got === s.want) row.right++;
      if (hands.length === 2) row.seen++;
    } else {
      got = hands.length ? hands[0].pose : 'no-hand';
      if (hands.length) row.seen++;
      // The gestures treat "v" and "two" as the same sign.
      const same = (a) => (a === 'two' ? 'v' : a);
      if (s.want ? same(got) === same(s.want) : !SIGNS.has(got)) row.right++;
    }
    row.got[got || 'nothing'] = (row.got[got || 'nothing'] || 0) + 1;
  }
  return { single, pairs };
}

(async () => {
  const [folder, cache] = process.argv.slice(2);
  assert(folder, 'give the folder that holds the two sample sheets');
  let samples;
  if (cache && fs.existsSync(cache)) samples = JSON.parse(fs.readFileSync(cache));
  else {
    samples = await track(path.resolve(folder));
    if (cache) fs.writeFileSync(cache, JSON.stringify(samples));
  }
  const { single, pairs } = score(samples);
  const pct = (a, b) => `${String(Math.round((a / (b || 1)) * 100)).padStart(3)}%`;
  let right = 0;
  let found = 0;
  let total = 0;
  for (const [name, r] of single) {
    right += r.right;
    found += r.want ? r.seen : r.n;
    total += r.n;
    console.log(`${name.padEnd(15)} ${(r.want || '(no sign)').padEnd(10)} ${pct(r.right, r.n)}  ${JSON.stringify(r.got)}`);
  }
  console.log(`one hand: ${right}/${total} = ${((right / total) * 100).toFixed(1)}%  (tracker found a hand in ${((found / total) * 100).toFixed(1)}%)`);
  for (const [name, r] of pairs) console.log(`${name.padEnd(15)} ${(r.want || '(none)').padEnd(10)} ${pct(r.right, r.n)}  two hands found ${pct(r.seen, r.n)}  ${JSON.stringify(r.got)}`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
