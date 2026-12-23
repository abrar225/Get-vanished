// Draws the power thumbnails (docs/img/fx) and the social card (docs/img/og.jpg)
// with the site's own stage.   NODE_PATH=$(npm root -g) node tools/make_site_art.cjs
const fs = require('fs');
const path = require('path');
const { chromium, serve, loadEngine, ROOT } = require('../tests/harness');
const site = path.join(ROOT, 'docs');
// Where each effect looks its best, as a fraction of its running time.
const BEST = { optic: 0.34, mask: 0.45, portal: 0.45, telepath: 0.3, claws: 0.4, bifrost: 0.4, snap: 0.45, rings: 0.4,
  phoenix: 0.45, lotus: 0.45, storm: 0.45, lantern: 0.45, kaleido: 0.4, slingshot: 0.35, breaker: 0.35, comet: 0.4, globe: 0.45, freeze: 0.3,
  tv: 0.3, code: 0.4, blackhole: 0.45, plane: 0.4, beamup: 0.4, confetti: 0.45 };

(async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  await serve(page);
  await loadEngine(page);
  await page.addScriptTag({ url: 'http://mcm.test/tests/scene.js' });
  await page.addScriptTag({ url: 'http://mcm.test/docs/js/stage.js' });
  const images = await page.evaluate(async (best) => {
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const theatre = new Theatre(canvas);
    theatre.pause(true);
    const small = document.createElement('canvas');
    Object.assign(small, { width: 480, height: 270 });
    const out = {};
    for (const [id, t] of Object.entries(best)) {
      theatre.play(id);
      theatre.clock = 900 + t * globalThis.__MCM.power(id).duration;
      theatre.draw();
      small.getContext('2d').drawImage(canvas, 150, 74, 980, 551, 0, 0, 480, 270);
      out[`fx/${id}.webp`] = small.toDataURL('image/webp', 0.82);
    }
    theatre.play('phoenix');
    theatre.clock = 900 + 0.45 * globalThis.__MCM.power('phoenix').duration;
    theatre.draw();
    const card = document.createElement('canvas');
    Object.assign(card, { width: 1200, height: 630 });
    const g = card.getContext('2d');
    g.drawImage(canvas, 0, 0, 1280, 672, 0, 0, 1200, 630);
    g.fillStyle = '#4a1fb8';
    g.fillRect(0, 500, 1200, 130);
    g.fillStyle = '#f7f1e5';
    g.font = '700 46px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('Get Vanished · Leave the call like a legend', 600, 580);
    out['og.jpg'] = card.toDataURL('image/jpeg', 0.86);
    return out;
  }, BEST);
  for (const [name, url] of Object.entries(images)) fs.writeFileSync(path.join(site, 'img', name), Buffer.from(url.split(',')[1], 'base64'));
  console.log(`wrote ${Object.keys(images).length} images`);
  await browser.close();
})().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
