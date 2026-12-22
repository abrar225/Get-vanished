// End to end: the unpacked extension in Chromium, a fake webcam, and a stand-in
// Meet page with a deliberately strict security policy. Real models, no network.
//   node tests/make_fixtures.cjs tests/out && node tests/e2e.cjs tests/out
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium, ROOT } = require('./harness');

const outDir = path.resolve(process.argv[2] || path.join(__dirname, 'out'));
const extension = path.resolve(process.env.EXTENSION || path.join(ROOT, 'extension'));

const CSP = "default-src 'none'; script-src 'nonce-t' 'strict-dynamic'; require-trusted-types-for 'script'; " +
  "connect-src 'self'; style-src 'self'; media-src 'self' blob:; img-src 'self'";
const MEET = `<!doctype html><meta charset="utf-8"><title>Stand-in Meet</title>
<video id="self" autoplay muted playsinline width="960"></video>
<script nonce="t">
  navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: true }).then((s) => {
    window.stream = s;
    document.getElementById('self').srcObject = s;
  }, (e) => (window.failed = e.message));
</script>`;

(async () => {
  const requests = [];
  const problems = [];
  const profiles = [];
  const born = Date.now();
  const step = (text) => console.log(`✓ [${((Date.now() - born) / 1000).toFixed(0).padStart(3)}s] ${text}`);
  const launch = async () => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mcm-'));
    profiles.push(profile);
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      viewport: { width: 1100, height: 780 },
      args: [
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        `--use-file-for-fake-video-capture=${path.join(outDir, 'camera.y4m')}`,
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--proxy-server=127.0.0.1:9', // anything that tries the network fails
      ],
    });
    context.on('request', (r) => requests.push(r.url()));
    return context;
  };
  const watch = (page) => {
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => {
      const text = m.text();
      if (text.includes('Main Character Mode') || /Content Security Policy|TrustedHTML|TrustedScript/.test(text)) problems.push(text);
    });
  };

  // SEGMENTS=heroes,anime,exits picks which to run; SEGMENTS=none checks only the practice room.
  const wanted = (process.env.SEGMENTS?.split(',') || ['heroes', 'anime', 'exits']).filter((s) => s !== 'none');
  const chosen = process.env.POWERS?.split(',');
  let extensionId;
  // One fresh browser per segment: Chromium's file-backed fake webcam delivers nothing if reopened.
  for (const [index, segment] of wanted.entries()) {
    const context = await launch();
    const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
    extensionId = new URL(worker.url()).host;
    const page = await context.newPage();
    watch(page);
    await page.route('https://meet.google.com/**', (route) =>
      route.request().url().endsWith('favicon.ico') ? route.fulfill({ status: 404, body: '' })
        : route.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': CSP }, body: MEET }));
    const until = (fn, arg = null, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });

    await page.goto('https://meet.google.com/abc-defg-hij');
    await until(() => window.stream || window.failed);
    assert.strictEqual(await page.evaluate('window.failed'), undefined);
    const track = await page.evaluate(() => {
      const t = window.stream.getVideoTracks()[0];
      return { generated: t instanceof MediaStreamTrackGenerator, label: t.label, settings: t.getSettings(),
        audio: window.stream.getAudioTracks().length };
    });
    assert(track.generated, 'camera track was not replaced');
    assert(track.label && track.settings.deviceId && track.settings.width === 640, JSON.stringify(track));
    assert.strictEqual(track.audio, 1, 'audio must be left alone');
    await until(() => ['ready', 'error'].includes(window.__MCM.studio.trackerState), null, 60000);
    assert.strictEqual(await page.evaluate(() => window.__MCM.studio.trackerState), 'ready', problems.join('\n'));
    step(`${segment}: camera replaced (${track.settings.width}x${track.settings.height}), audio untouched, trackers ready under the page policy`);

    if (index === 0) {
      await page.keyboard.press('Alt+Shift+Digit1');
      await page.locator('#mcm-root .mcm-toast', { hasText: 'Capture your background first' }).waitFor();
      step('powers refuse to run before a background is captured');
    }
    await page.keyboard.press('Alt+Shift+KeyC');
    await page.locator('#mcm-root .mcm-hud').waitFor({ state: 'visible' });
    await until(() => window.__MCM.studio.plate && !window.__MCM.studio.capturing, null, 60000);
    step(`${segment}: clean background captured through the countdown`);

    // A tiny copy of what Meet is being sent.
    const look = () => page.evaluate(async () => {
      const v = document.getElementById('self');
      await new Promise((r) => v.requestVideoFrameCallback(r));
      const c = new OffscreenCanvas(96, 54);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(v, 0, 0, 96, 54);
      return [...g.getImageData(0, 0, 96, 54).data];
    });
    const diff = (a, b) => a.reduce((n, v, i) => (i % 4 === 3 ? n : n + Math.abs(v - b[i])), 0) / (96 * 54 * 3);
    const empty = await look();
    let person;
    for (let i = 0; i < 300; i++) {
      person = await look();
      if (diff(person, empty) > 8) break;
      await page.waitForTimeout(200);
    }
    assert(diff(person, empty) > 8, 'the stand-in never appeared');
    await page.waitForTimeout(2500); // let the trackers settle on them
    step(`${segment}: someone sits down (differs from empty room by ${diff(await look(), empty).toFixed(1)})`);

    await page.keyboard.press('Alt+Shift+KeyM');
    await page.locator('#mcm-root .mcm-window').waitFor({ state: 'visible' });
    await page.locator(`#mcm-root .mcm-seg button[data-segment=${segment}]`).click();
    const powers = await page.evaluate((s) => window.__MCM.powersIn(s).map((p) => ({ ...p, code: window.__MCM.keyCode(p) })), segment);
    assert.strictEqual(await page.locator('#mcm-root .mcm-tile').count(), powers.length);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(outDir, `meet-${segment}.png`) });
    await page.keyboard.press('Alt+Shift+KeyM');
    step(`${segment}: floating button and panel work under Trusted Types (${powers.length} powers)`);

    for (const [n, p] of powers.entries()) {
      if (chosen && !chosen.includes(p.id)) continue;
      if (n === 1) { // cast this one from the panel
        await page.keyboard.press('Alt+Shift+KeyM');
        await page.locator(`#mcm-root .mcm-tile[data-power=${p.id}]`).click();
        await page.keyboard.press('Alt+Shift+KeyM');
      } else await page.keyboard.press(`Alt+Shift+${p.code}`);
      await until((id) => window.__MCM.studio.director.id === id, p.id, 8000);
      await page.waitForTimeout(p.duration * 0.45);
      await page.locator('#self').screenshot({ path: path.join(outDir, `live-${p.id}.png`) });
      await until(() => window.__MCM.studio.director.state === 'gone', null, 20000);
      await page.waitForTimeout(2800);
      const gone = diff(await look(), empty);
      assert(gone < 3, `${p.id}: still visible after vanishing (${gone.toFixed(2)})`);
      await page.keyboard.press('Alt+Shift+Digit0');
      await until(() => window.__MCM.studio.director.state === 'idle', null, 20000);
      await page.waitForTimeout(700);
      const back = diff(await look(), empty);
      assert(back > 8, `${p.id}: did not come back (${back.toFixed(2)})`);
      step(`${p.name}: vanished (diff to empty room ${gone.toFixed(2)}), came back (${back.toFixed(1)})`);
    }
    const speed = await page.evaluate(() => Math.round(window.__MCM.studio.latency));
    step(`${segment}: tracker round trip ${speed} ms (software GPU here)`);

    if (index === 0) {
      // Meet often asks twice, clones, then stops tracks one by one.
      const cameras = await page.evaluate(async () => {
        const s = window.__MCM.studio;
        const second = await navigator.mediaDevices.getUserMedia({ video: true });
        const copy = window.stream.getVideoTracks()[0].clone();
        const shared = s.cameras.size;
        const source = [...s.cameras.values()][0].raw;
        second.getTracks().forEach((t) => t.stop());
        window.stream.getTracks().forEach((t) => t.stop());
        const afterTwo = source.readyState;
        copy.stop();
        return { shared, afterTwo, final: source.readyState, left: s.cameras.size };
      });
      assert.deepStrictEqual(cameras, { shared: 1, afterTwo: 'live', final: 'ended', left: 0 });
      step('one camera shared between requests, released (light off) when the last track stops');
    }
    await context.close();
  }

  const context = await launch();
  extensionId ||= new URL((context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'))).url()).host;
  const practice = await context.newPage();
  watch(practice);
  practice.on('console', (m) => m.type() === 'error' && /Content Security|Refused/.test(m.text()) && problems.push(m.text()));
  await practice.setViewportSize({ width: 1320, height: 900 });
  await practice.goto(`chrome-extension://${extensionId}/practice/practice.html`);
  await practice.waitForFunction(() => window.__MCM.studio.trackerState === 'ready', null, { timeout: 60000, polling: 200 });
  await practice.waitForFunction(() => document.getElementById('video').videoWidth > 0, null, { polling: 200 });
  await practice.waitForTimeout(1500);
  await practice.screenshot({ path: path.join(outDir, 'practice.png'), timeout: 150000 });
  assert.strictEqual(await practice.locator('.mcm-tile').count(), 8);
  step('practice room loads with its own trackers');

  const outside = requests.filter((u) => !/^(chrome-extension:|blob:|data:|https:\/\/meet\.google\.com\/)/.test(u));
  assert.deepStrictEqual(outside, [], 'unexpected network requests');
  step(`no requests beyond the extension and the page (${requests.length} checked)`);
  assert.deepStrictEqual(problems, []);
  console.log('e2e ok');
  await context.close();
  profiles.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true }));
})().catch((e) => {
  console.error(e.stack || e.message || e);
  process.exit(1);
});
