// Draws the three 1280x800 Chrome Web Store screenshots into store/, using the drawn
// stand-in from the tests (no real person).   NODE_PATH=$(npm root -g) node tools/make_store_images.cjs
const fs = require('fs');
const path = require('path');
const { chromium, serve, loadEngine, ROOT } = require('../tests/harness');
const out = path.join(ROOT, 'store');

(async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  await serve(page);
  await loadEngine(page);
  await page.addScriptTag({ url: 'http://mcm.test/tests/scene.js' });
  const save = (name, url) => fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));

  const images = await page.evaluate(async () => {
    const MCM = globalThis.__MCM;
    const { W, H } = scene;
    const room = scene.room();
    const frame = async (id, t) => {
      const handSet = scene.HANDSET[id] || 'none';
      const layer = scene.person(handSet);
      const studio = new MCM.Studio({});
      studio.plate = room;
      studio.latest = { hands: [], face: null, mask: scene.maskOf(layer) };
      studio.box = studio.measure(W, H);
      const live = scene.composite(room, layer);
      const envAt = (now) => studio.environment(live, W, H, now, scene.face(), scene.hands(handSet));
      let env = envAt(50000);
      const data = MCM.effects[id].start(env, id === 'portal' ? { circle: { x: 940, y: 300, r: 90 } } : { dir: 1 });
      env.r.end();
      env = envAt(50000 + t * MCM.power(id).duration);
      MCM.effects[id].render(env, data, t);
      return createImageBitmap(env.r.end());
    };
    const canvas = () => {
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 800;
      return [c, c.getContext('2d')];
    };
    const cover = (g, image, x, y, w, h) => {
      const k = Math.max(w / image.width, h / image.height);
      g.drawImage(image, (image.width - w / k) / 2, (image.height - h / k) / 2, w / k, h / k, x, y, w, h);
    };
    const label = (g, text, x, y, size) => {
      g.font = `600 ${size}px system-ui, sans-serif`;
      const w = g.measureText(text).width + size * 1.4;
      g.fillStyle = 'rgba(14,15,20,.78)';
      g.beginPath();
      g.roundRect(x - w / 2, y - size, w, size * 2, size);
      g.fill();
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, x, y + 1);
    };
    const [hero, hg] = canvas();
    cover(hg, await frame('portal', 0.45), 0, 0, 1280, 800);
    label(hg, 'Make a gesture. Vanish from the call.', 640, 740, 30);

    const [grid, gg] = canvas();
    const picks = [['optic', 0.35, 'Prism Gaze'], ['mask', 0.45, 'Forged Mask'], ['phoenix', 0.45, 'Phoenix Rise'],
      ['lotus', 0.45, 'Lotus Bloom'], ['bifrost', 0.4, 'Rainbow Bridge'], ['confetti', 0.45, 'Confetti Pop']];
    for (const [i, [id, t, name]] of picks.entries()) {
      const x = (i % 3) * (1280 / 3);
      const y = Math.floor(i / 3) * 400;
      cover(gg, await frame(id, t), x, y, 1280 / 3 - 2, 398);
      label(gg, name, x + 1280 / 6, y + 366, 18);
    }
    return { hero: hero.toDataURL('image/png'), grid: grid.toDataURL('image/png'), live: null,
      behind: (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(scene.composite(room, scene.person('none')), 0, 0); return c.toDataURL('image/png'); })() };
  });
  save('screenshot-1-vanish.png', images.hero);
  save('screenshot-2-powers.png', images.grid);

  await page.evaluate((behind) => {
    const MCM = globalThis.__MCM;
    localStorage.clear();
    document.body.style.cssText = `margin:0;height:100vh;background:url(${behind}) center/cover`;
    const studio = new MCM.Studio({ ready: () => Promise.resolve(), detect: async () => ({}) });
    MCM.ui.mount(studio, { openPractice: () => {}, leaveCall: () => true }).toggle(true);
    studio.emit('status', { camera: true, tracker: 'ready', plate: true, state: 'idle', power: null, ...studio.settings });
  }, images.behind);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, 'screenshot-3-panel.png') });
  await browser.close();
  console.log('wrote', fs.readdirSync(out).join(' '), '(convert to 24-bit PNG before upload)');
})().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
