// Moving gestures, acted out by cut-out photos of real hands (with motion blur), seen by the
// bundled tracker at a fast and a slow frame rate, then judged by the recognizer.
//
//   NODE_PATH=$(npm root -g) node tests/motion.cjs <folder> [cache.json]
//
// <folder> holds gestures.png from github.com/hukenovs/hagrid (CC BY-SA 4.0), used for testing
// only. With a cache file the tracker runs once and later runs take a second. The finger snap is
// not here: there is no photo of its starting pose.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
require('../extension/engine/core.js');
require('../extension/engine/gestures.js');
const MCM = globalThis.__MCM;

const FPS = { fast: 66, slow: 130 }; // ms between tracker results (the result is that old when used)

// An "actor" is one hand over time: (ms) => { hand, x, y, size, turn } in a 640x360 frame,
// x/y at the wrist. Each trial: { gesture, segment, ms, actors, want }.
function trials() {
  const list = [];
  const add = (gesture, segment, want, ms, ...actors) => list.push({ gesture, segment, want, ms, actors });
  const lin = (t, from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
  const smooth = (k) => k * k * (3 - 2 * k);
  const resting = () => ({ hand: 'fist', x: 130, y: 352, size: 120, turn: 70 });
  let n = 0;
  const extra = () => (n++ % 2 ? [resting] : []); // every other trial has the second hand in view

  for (const hz of [1.2, 1.8, 2.6]) for (const amp of [16, 28]) for (const size of [140, 190]) {
    add('wave', 'exits', 'plane', 2800, (t) => ({ hand: 'palm', x: 450, y: 300, size, turn: Math.sin((t / 1000) * hz * 2 * Math.PI) * amp }));
  }
  for (const dur of [220, 320, 450]) for (const dist of [240, 330]) for (const dir of [1, -1]) {
    add('slash', 'anime', 'comet', 1800, (t) => ({ hand: 'peace', x: 320 - (dir * dist) / 2 + dir * dist * smooth(lin(t, 700, 700 + dur)), y: 300, size: 160, turn: 0 }), ...extra());
  }
  for (const dur of [200, 300, 450]) for (const grow of [1.6, 2.1]) for (const size of [110, 140]) {
    add('punch', 'anime', 'breaker', 1800, (t) => { const s = size * (1 + (grow - 1) * lin(t, 700, 700 + dur)); return { hand: 'fist', x: 420, y: 230 + s * 0.45, size: s, turn: 0 }; }, ...extra());
  }
  for (const hold of [550, 900]) for (const size of [140, 190]) for (const x of [220, 450]) {
    add('fist-open', 'anime', 'lantern', 2200, (t) => ({ hand: t < 300 + hold ? 'fist' : 'palm', x, y: 310, size, turn: 0 }), ...extra());
  }
  for (const dur of [500, 1000]) for (const pull of [110, 160]) for (const size of [130, 170]) {
    const side = (s) => (t) => ({ hand: 'ok', x: 320 + s * (60 + pull * smooth(lin(t, 700, 700 + dur))), y: 300, size, turn: 0, mirror: s > 0 });
    add('pull-apart', 'anime', 'slingshot', 2200, side(-1), side(1));
  }
  for (const period of [900, 1500, 2300]) for (const r of [40, 70]) for (const dir of [1, -1]) {
    add('circle', 'heroes', 'portal', 300 + period * 1.6, (t) => {
      const a = dir * (Math.max(0, t - 300) / period) * 2 * Math.PI;
      return { hand: 'one', x: 430 + Math.cos(a) * r, y: 290 + Math.sin(a) * r, size: 150, turn: 0 };
    }, ...extra());
  }
  // Ordinary talking with your hands: nothing should happen in any segment.
  for (const segment of ['heroes', 'anime', 'exits']) {
    for (const hand of ['palm', 'fist', 'one']) {
      add('talking', segment, null, 4000, (t) => ({ hand, x: 430 + Math.sin(t / 620) * 45 + Math.sin(t / 290) * 12, y: 320 + Math.cos(t / 470) * 18, size: 150, turn: Math.sin(t / 530) * 9 }));
    }
    add('talking', segment, null, 4000,
      (t) => ({ hand: 'palm', x: 220 + Math.sin(t / 540) * 35, y: 330 + Math.cos(t / 400) * 15, size: 140, turn: -10 }),
      (t) => ({ hand: 'palm', x: 430 - Math.sin(t / 610) * 35, y: 330 - Math.cos(t / 450) * 15, size: 140, turn: 10, mirror: true }));
  }
  return list;
}

async function openTracker(browser, folder, loadEngine, serve) {
  const page = await browser.newPage();
  await serve(page, { photos: folder });
  await loadEngine(page, { mediapipe: true });
  await page.evaluate(async () => {
    const get = async (p) => new Uint8Array(await (await fetch(`/extension/${p}`)).arrayBuffer());
    const [wasm, model] = await Promise.all([get('vendor/vision_wasm_internal.wasm'), get('models/hand_landmarker.task')]);
    globalThis.ModuleFactory = globalThis.__MCM_ModuleFactory;
    globalThis.Module = { wasmBinary: wasm.buffer };
    globalThis.tracker = await __MCM_VISION.HandLandmarker.createFromOptions(
      { wasmLoaderPath: '', wasmBinaryPath: 'vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2 },
    );
    const sheet = await createImageBitmap(await (await fetch('/photos/gestures.png')).blob());
    // Hands cut off their grey background: [x, y on the sheet, wrist position inside the tile].
    const TILES = { palm: [825, 494, 0.47, 0.82], fist: [825, 102, 0.5, 0.78], peace: [1146, 494, 0.5, 0.82], one: [505, 494, 0.45, 0.82], ok: [185, 494, 0.36, 0.8] };
    globalThis.hands = {};
    for (const [name, [x, y, wx, wy]] of Object.entries(TILES)) {
      const c = new OffscreenCanvas(298, 298);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(sheet, x, y, 298, 298, 0, 0, 298, 298);
      const data = g.getImageData(0, 0, 298, 298);
      for (let i = 0; i < data.data.length; i += 4) {
        const [r, gg, b] = data.data.subarray(i, i + 3);
        if (Math.max(r, gg, b) - Math.min(r, gg, b) < 30) data.data[i + 3] = 0;
      }
      g.putImageData(data, 0, 0);
      globalThis.hands[name] = { c, wx, wy };
    }
    globalThis.clock = 0;
  });
  return page;
}

// Several trackers side by side, one per core; each trial is saved as soon as it is done.
async function track(folder, save) {
  const { chromium, serve, loadEngine } = require('./harness');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const list = trials();
  const out = new Array(list.length);
  let taken = 0;
  let done = 0;
  const work = async () => {
    const page = await openTracker(browser, folder, loadEngine, serve);
    while (taken < list.length) {
      const index = taken++;
      const trial = list[index];
    const runs = {};
    for (const [rate, step] of Object.entries(FPS)) {
      // The actors are functions, so rebuild the list inside the page.
      runs[rate] = await page.evaluate(async ({ source, index, step }) => {
        const trial = new Function(`${source}; return trials()[${index}];`)();
        const frame = new OffscreenCanvas(640, 360);
        const g = frame.getContext('2d');
        const sub = new OffscreenCanvas(640, 360);
        const s = sub.getContext('2d');
        g.fillStyle = '#8d8a85';
        g.fillRect(0, 0, 640, 360);
        tracker.detectForVideo(frame, (clock += 1000)); // forget the last trial
        const start = (clock += 1000);
        const results = [];
        for (let t = 0; t <= trial.ms; t += step) {
          // Exposure blur: the average of four moments across 24 ms.
          for (let k = 0; k < 4; k++) {
            s.setTransform(1, 0, 0, 1, 0, 0);
            s.fillStyle = '#b9b6b0';
            s.fillRect(0, 0, 640, 360);
            for (const actor of trial.actors) {
              const a = actor(Math.max(0, t - 24 + k * 8));
              const { c, wx, wy } = hands[a.hand];
              s.setTransform(1, 0, 0, 1, a.x, a.y);
              s.rotate((a.turn * Math.PI) / 180);
              if (a.mirror) s.scale(-1, 1);
              s.drawImage(c, -wx * a.size, -wy * a.size, a.size, a.size);
            }
            g.globalAlpha = 1 / (k + 1);
            g.drawImage(sub, 0, 0);
          }
          g.globalAlpha = 1;
          const r = tracker.detectForVideo(frame, start + t);
          const round = (list) => list.map((p) => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4), z: +p.z.toFixed(4) }));
          results.push({ t, hands: r.landmarks.map((l, i) => ({ landmarks: round(l), world: round(r.worldLandmarks[i]) })) });
        }
        clock = start + trial.ms;
        return results;
      }, { source: trials.toString(), index, step });
    }
      out[index] = { gesture: trial.gesture, segment: trial.segment, want: trial.want, ms: trial.ms, runs };
      if (save) fs.writeFileSync(`${save}.${index}`, JSON.stringify(out[index]));
      console.error(`tracked ${++done}/${list.length}`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, require('os').cpus().length)) }, work));
  await browser.close();
  return out;
}

// Play a tracked trial into the recognizer the way the studio does: 30 frames a second,
// each using the newest tracker result, which arrives one tracker interval late.
function play(trial, rate) {
  const step = FPS[rate];
  const rec = new MCM.Recognizer();
  rec.setSegment(trial.segment);
  let latest = { hands: [], face: null };
  let next = 0;
  for (let t = 0; t <= trial.ms + 600; t += 33) {
    while (next < trial.runs[rate].length && trial.runs[rate][next].t + step <= t) latest = { hands: trial.runs[rate][next++].hands, face: null };
    const out = rec.update(1000 + t, latest, 640 / 360, 'idle');
    if (out.trigger) return out.trigger;
  }
  return null;
}

(async () => {
  const [folder, cache] = process.argv.slice(2);
  assert(folder, 'give the folder that holds gestures.png');
  let data;
  if (cache && fs.existsSync(cache)) data = JSON.parse(fs.readFileSync(cache));
  else {
    data = await track(path.resolve(folder), cache);
    if (cache) {
      fs.writeFileSync(cache, JSON.stringify(data));
      data.forEach((_, i) => fs.rmSync(`${cache}.${i}`, { force: true }));
    }
  }
  const table = new Map();
  for (const trial of data) {
    const row = table.get(trial.gesture) || { want: trial.want, n: 0, fast: 0, slow: 0, wrong: {} };
    table.set(trial.gesture, row);
    row.n++;
    for (const rate of Object.keys(FPS)) {
      const got = play(trial, rate);
      if (got === trial.want) row[rate]++;
      else if (got) row.wrong[`${trial.segment}:${got}`] = (row.wrong[`${trial.segment}:${got}`] || 0) + 1;
    }
  }
  for (const [name, r] of table) {
    console.log(`${name.padEnd(11)} ${String(r.want || '(nothing)').padEnd(10)} fast tracker ${r.fast}/${r.n}   slow tracker ${r.slow}/${r.n}   wrong: ${JSON.stringify(r.wrong)}`);
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
