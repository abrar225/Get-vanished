// Draws the test scene to PNGs, reports what the real models see in it, and (with
// ffmpeg) builds the fake-webcam clip: empty room first, then the stand-in.
//   node tests/make_fixtures.cjs <outDir>
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium, serve, loadEngine } = require('./harness');

const outDir = process.argv[2] || path.join(__dirname, 'out');

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage();
  await serve(page);
  await loadEngine(page, { mediapipe: true });
  await page.addScriptTag({ url: 'http://mcm.test/tests/scene.js' });
  const res = await page.evaluate(async () => {
    const room = scene.room();
    const full = scene.composite(room, scene.person('none'));
    const png = async (c) => {
      const blob = await c.convertToBlob({ type: 'image/png' });
      return new Promise((r) => {
        const f = new FileReader();
        f.onload = () => r(f.result.split(',')[1]);
        f.readAsDataURL(blob);
      });
    };
    const tracker = new globalThis.__MCM.LocalTracker((p) => `http://mcm.test/extension/${p}`);
    await tracker.ready();
    const seen = {};
    let ts = 10;
    for (const [name, canvas] of [['room', room], ['person', full]]) {
      let r;
      for (let i = 0; i < 4; i++) {
        const bmp = await createImageBitmap(canvas, { resizeWidth: 640, resizeHeight: 360 });
        r = await tracker.detect(bmp, (ts += 500), { hands: true, face: true, mask: true });
      }
      seen[name] = {
        face: !!r.face,
        hands: r.hands.length,
        foreground: +(r.mask.data.reduce((n, v) => n + (v > 160), 0) / r.mask.data.length).toFixed(3),
      };
    }
    return { seen, room: await png(room), person: await png(full) };
  });
  await browser.close();
  for (const name of ['room', 'person']) fs.writeFileSync(path.join(outDir, `${name}.png`), Buffer.from(res[name], 'base64'));
  console.log('models see:', JSON.stringify(res.seen));

  const size = 'scale=640:360,format=yuv420p';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
    '-loop', '1', '-framerate', '5', '-t', '34', '-i', path.join(outDir, 'room.png'),
    '-loop', '1', '-framerate', '5', '-t', '240', '-i', path.join(outDir, 'person.png'),
    '-filter_complex', `[0:v]${size}[a];[1:v]${size}[b];[a][b]concat=n=2:v=1[v]`, '-map', '[v]', path.join(outDir, 'camera.y4m')]);
  console.log('camera.y4m', (fs.statSync(path.join(outDir, 'camera.y4m')).size / 1e6).toFixed(0), 'MB');
})();
