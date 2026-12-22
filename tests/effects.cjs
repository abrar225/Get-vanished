// Renders every power on the cartoon stand-in, checks the basics and writes
// contact sheets.   node tests/effects.cjs [outDir] [power ...]
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, serve, loadEngine } = require('./harness');

const outDir = process.argv[2] || path.join(__dirname, 'out');
const only = process.argv.slice(3);
const TIMES = [0.001, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95, 1];

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/willReadFrequently|GPU stall|ReadPixels/i.test(m.text()) && errors.push(m.text()));
  await serve(page);
  await loadEngine(page);
  await page.addScriptTag({ url: 'http://mcm.test/tests/scene.js' });

  const ids = await page.evaluate(() => globalThis.__MCM.POWERS.filter((p) => globalThis.__MCM.effects[p.id]).map((p) => p.id));
  const failures = [];
  for (const id of ids.filter((i) => !only.length || only.includes(i))) {
    const res = await page.evaluate(async ({ id, times }) => {
      const MCM = globalThis.__MCM;
      const { W, H } = scene;
      const room = scene.room();
      const handSet = scene.HANDSET[id] || 'none';
      const layer = scene.person(handSet);
      const live = scene.composite(room, layer);
      const studio = new MCM.Studio({});
      studio.plate = room;
      studio.latest = { hands: [], face: null, mask: scene.maskOf(layer) };
      studio.box = studio.measure(W, H);
      const power = MCM.power(id);
      const fx = MCM.effects[id];
      const envAt = (now) => studio.environment(live, W, H, now, scene.face(), scene.hands(handSet));
      const scratch = new OffscreenCanvas(W, H);
      const sg = scratch.getContext('2d', { willReadFrequently: true });
      const read = (c) => {
        sg.drawImage(c, 0, 0);
        return sg.getImageData(0, 0, W, H).data;
      };
      const diff = (a, b) => {
        let n = 0;
        for (let i = 0; i < a.length; i += 16) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        return n / (a.length / 16) / 3;
      };
      const liveData = read(live).slice();
      const roomData = read(room).slice();
      const extra = id === 'portal' ? { circle: { x: 940, y: 300, r: 90 } } : { dir: 1 };
      let env = envAt(50000);
      const data = fx.start(env, extra);
      env.r.end();
      const shots = [];
      const stats = {};
      let cost = 0;
      for (const t of times) {
        const t0 = performance.now();
        env = envAt(50000 + t * power.duration);
        fx.render(env, data, t);
        const out = env.r.end();
        const pixels = read(out); // forces the draw to finish
        cost = Math.max(cost, performance.now() - t0);
        if (t === times[0]) stats.startVsLive = diff(pixels, liveData);
        if (t === 1) stats.endVsRoom = diff(pixels, roomData);
        shots.push(await createImageBitmap(scratch));
      }
      // Well after the vanish, the picture must be exactly the empty room.
      env = envAt(90000);
      env.plate();
      fx.gone?.(env, data, 10);
      stats.goneVsRoom = diff(read(env.r.end()), roomData);
      // A moment after vanishing there may be an aftermath.
      env = envAt(50000 + power.duration + 500);
      env.plate();
      fx.gone?.(env, data, 0.5);
      read(env.r.end());
      shots.push(await createImageBitmap(scratch));
      // And playing backwards must work.
      for (const t of [0.9, 0.6, 0.3, 0.0]) {
        env = envAt(95000 + (1 - t) * 1000);
        fx.render(env, data, t);
        env.r.end();
      }
      stats.backVsLive = diff(read(studio.renderer.canvas), liveData);
      const glError = studio.renderer.gl.getError();

      const tw = 426;
      const th = 240;
      const columns = 3;
      const sheet = new OffscreenCanvas(tw * columns, th * Math.ceil(shots.length / columns));
      const g = sheet.getContext('2d');
      shots.forEach((bmp, i) => {
        const x = (i % columns) * tw;
        const y = Math.floor(i / columns) * th;
        g.drawImage(bmp, x, y, tw - 3, th - 3);
        const label = i < times.length ? `${id} t=${times[i]}` : `${id} gone 0.5s`;
        g.fillStyle = '#000';
        g.fillRect(x, y, 110, 22);
        g.fillStyle = '#fff';
        g.font = '14px sans-serif';
        g.fillText(label, x + 6, y + 16);
      });
      const blob = await sheet.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
      const url = await new Promise((r) => {
        const f = new FileReader();
        f.onload = () => r(f.result);
        f.readAsDataURL(blob);
      });
      return { url, stats, cost, glError };
    }, { id, times: TIMES });

    fs.writeFileSync(path.join(outDir, `${id}.jpg`), Buffer.from(res.url.split(',')[1], 'base64'));
    const s = Object.fromEntries(Object.entries(res.stats).map(([k, v]) => [k, +v.toFixed(2)]));
    console.log(id.padEnd(9), JSON.stringify(s), `slowest frame ${res.cost.toFixed(0)}ms`, res.glError ? `GL error ${res.glError}` : '');
    const check = (ok, message) => ok || failures.push(`${id}: ${message}`);
    check(s.startVsLive < 6, 'first frame should look like the camera');
    check(s.endVsRoom < 6, 'last frame should be (almost) the empty room');
    check(s.goneVsRoom < 0.8, 'once gone, only the empty room remains');
    check(s.backVsLive < 6, 'coming back should return to the camera');
    check(!res.glError, 'WebGL reported an error');
  }
  if (errors.length) console.log([...new Set(errors)].slice(0, 8).join('\n'));
  assert.deepStrictEqual(failures, []);
  assert.strictEqual(errors.length, 0);
  console.log('effects ok');
  await browser.close();
})().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
