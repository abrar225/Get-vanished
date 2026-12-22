// The real Studio pipeline on a canvas "camera", with a scripted tracker, so that
// every hand gesture can be driven through to its power.   node tests/pipeline.cjs
const assert = require('assert');
const { chromium, serve, loadEngine } = require('./harness');

(async () => {
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.text().includes('Main Character Mode') && errors.push(m.text()));
  await serve(page);
  await loadEngine(page);
  await page.addScriptTag({ url: 'http://mcm.test/tests/scene.js' });

  await page.evaluate(() => {
    const MCM = globalThis.__MCM;
    const { W, H } = scene;
    const room = scene.room();
    const world = (globalThis.world = { present: false, hands: 'none', toasts: [] });
    const layerFor = () => scene.person(typeof world.hands === 'function' ? world.hands() : world.hands);
    const camera = document.createElement('canvas');
    camera.width = W;
    camera.height = H;
    const g = camera.getContext('2d');
    setInterval(() => {
      g.drawImage(room, 0, 0);
      if (world.present) g.drawImage(layerFor(), 0, 0);
    }, 50);

    const face = () => {
      const f = scene.face();
      const lm = Array.from({ length: 478 }, () => ({ x: f.cx / W, y: f.cy / H, z: 0 }));
      const set = (i, p) => (lm[i] = { x: p.x / W, y: p.y / H, z: 0 });
      set(33, { x: f.eyeA.x - 17, y: f.eyeY });
      set(133, { x: f.eyeA.x + 17, y: f.eyeY });
      set(362, { x: f.eyeB.x - 17, y: f.eyeY });
      set(263, { x: f.eyeB.x + 17, y: f.eyeY });
      set(234, { x: f.cx - f.w / 2, y: f.cy });
      set(454, { x: f.cx + f.w / 2, y: f.cy });
      set(10, f.forehead);
      set(152, f.chin);
      set(1, f.nose);
      set(13, f.mouth);
      set(14, f.mouth);
      return lm;
    };
    const tracker = {
      ready: async () => 'fake',
      detect: async (bitmap) => {
        bitmap.close();
        const set = typeof world.hands === 'function' ? world.hands() : world.hands;
        const hands = !world.present ? [] : scene.hands(set).map((h) => ({
          landmarks: h.pts.map((p) => ({ x: p.x / W, y: p.y / H, z: 0 })),
          world: h.pts.map((p) => ({ x: (p.x - h.pts[0].x) / 1050, y: (p.y - h.pts[0].y) / 1050, z: 0 })),
        }));
        const mask = world.present ? scene.maskOf(layerFor(), 320, 180) : { data: new Uint8Array(320 * 180), w: 320, h: 180 };
        return { hands, face: world.present ? face() : null, mask };
      },
    };
    const studio = (globalThis.studio = new MCM.Studio(tracker));
    studio.on('toast', (t) => world.toasts.push(t));
    const video = document.createElement('video');
    video.muted = true;
    video.autoplay = true;
    video.srcObject = studio.process(camera.captureStream(20));
    document.body.append(video);
  });

  const wait = (fn, arg = null) => page.waitForFunction(fn, arg, { timeout: 20000, polling: 50 }).catch(async (e) => {
    console.log(await page.evaluate(() => JSON.stringify({ hands: typeof world.hands === 'function' ? 'fn' : world.hands,
      state: studio.director.state, id: studio.director.id, cand: studio.recognizer.cand, latched: studio.recognizer.latched,
      seen: studio.latest.hands.length, face: !!studio.latest.face, frames: studio.frames, latency: studio.latency,
      toasts: world.toasts.slice(-3), stack: undefined })));
    console.log(e.stack.split('\n').slice(-3).join('\n'));
    throw e;
  });
  const state = () => page.evaluate(() => `${studio.director.state}:${studio.director.id}`);
  const set = (hands) => page.evaluate((h) => (world.hands = h), hands);
  const ok = (text) => console.log(`✓ ${text}`);
  await wait(() => studio.trackerState === 'ready' && studio.frames > 0);

  await page.evaluate(() => (world.present = true));
  await page.evaluate(() => studio.captureBackground(1));
  assert.strictEqual(await page.evaluate(() => !!studio.plate), false);
  assert((await page.evaluate(() => world.toasts.join())).includes('I can still see your face'));
  ok('refuses to capture a background with someone in it');

  await page.evaluate(() => (world.present = false));
  await page.evaluate(() => studio.captureBackground(1));
  await wait(() => !!studio.plate);
  await page.evaluate(() => (world.present = true));
  ok('captures the empty room');

  await set('thumbsup');
  await page.waitForTimeout(1500);
  assert.strictEqual(await state(), 'idle:null');
  ok('a thumbs-up while visible does nothing');

  const comeBack = async () => {
    await set('none');
    await wait(() => studio.director.state === 'gone');
    await set('thumbsup');
    await wait(() => studio.director.state === 'idle');
    await set('none');
    await page.waitForTimeout(1700); // cooldown
  };

  // Movements are written as "what the hands look like `ms` after the gesture starts".
  const move = (body) => page.evaluate((source) => {
    const t0 = performance.now();
    const at = new Function('ms', source);
    world.hands = () => at(performance.now() - t0);
  }, body);
  const held = (name) => () => set(name);
  const GESTURES = {
    heroes: {
      optic: held('v'), mask: held('mask'), telepath: held('telepath'), claws: held('fists'), bifrost: held('bifrost'), rings: held('open'),
      portal: () => move("return [['point', 930 + Math.cos(ms / 220) * 95, 520 + Math.sin(ms / 220) * 95]];"),
      snap: async () => {
        await set('pinch');
        await page.waitForTimeout(500);
        await set('snapped');
      },
    },
    anime: {
      phoenix: held('fists'), lotus: held('wave'), storm: held('storm'), kaleido: held('seal'), globe: held('globe'), freeze: held('timeout'),
      lantern: () => move("return [[ms < 800 ? 'fist' : 'open', 900, 520]];"),
      slingshot: () => move("const d = 120 + Math.min(360, ms / 3); return [['draw', 640 - d, 520], ['draw', 640 + d, 520]];"),
      breaker: () => move("return [['fist', 900, 460, 0.95 + Math.max(0, Math.min(1, (ms - 500) / 250)) * 0.9]];"),
      comet: () => move("return [['two', 1000 - Math.max(0, Math.min(1, (ms - 500) / 260)) * 460, 520]];"),
    },
    exits: {
      tv: held('thumbsdown'), code: held('horns'), blackhole: held('ok'), beamup: held('beamup'), confetti: held('three'),
      plane: () => move("return [['open', 900 + Math.sin(ms / 140) * 100, 470]];"),
    },
  };

  let count = 0;
  for (const [segment, list] of Object.entries(GESTURES)) {
    await page.evaluate((s) => studio.set('segment', s), segment);
    assert.deepStrictEqual(Object.keys(list).sort(), (await page.evaluate((s) => __MCM.powersIn(s).map((p) => p.id), segment)).sort(), segment);
    for (const [power, perform] of Object.entries(list)) {
      await perform();
      await wait(() => studio.director.state !== 'idle');
      assert.strictEqual(await page.evaluate(() => studio.director.id), power, `${segment}: ${power} gesture`);
      await comeBack();
      count++;
      ok(`${segment.padEnd(6)} ${power.padEnd(9)} gesture -> vanish, thumbs-up -> back`);
    }
  }
  assert.strictEqual(count, 24);
  await page.evaluate(() => studio.set('segment', 'heroes'));

  await page.evaluate(() => studio.set('gestures', false));
  await set('fists');
  await page.waitForTimeout(1500);
  assert.strictEqual(await state(), 'idle:null');
  await page.evaluate(() => studio.cast('claws'));
  await wait(() => studio.director.state === 'casting');
  await page.evaluate(() => studio.set('enabled', false));
  assert.strictEqual(await state(), 'idle:null');
  ok('gestures-off ignores hands; effects-off drops straight back to the camera');

  assert.deepStrictEqual(errors, []);
  console.log('pipeline ok');
  await browser.close();
})().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
