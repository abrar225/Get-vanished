// Records the README's moving pictures with the extension's own effects and the drawn stand-in.
// Needs img2webp and cwebp (libwebp).   NODE_PATH=$(npm root -g) node tools/make_readme_art.cjs [hero|tiles]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium, serve, loadEngine, ROOT } = require('../tests/harness');

const out = path.join(ROOT, '.github', 'readme');
const only = process.argv[2];

async function stage(browser) {
  const page = await browser.newPage();
  page.on('pageerror', (error) => { throw error; });
  await serve(page);
  await loadEngine(page);
  await page.addScriptTag({ url: 'http://mcm.test/tests/scene.js' });
  await page.addScriptTag({ url: 'http://mcm.test/docs/js/stage.js' });
  return page;
}

// Frames are [data url, milliseconds on screen].
function film(frames, file, quality) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcm-readme-'));
  const args = ['-loop', '0', '-min_size'];
  frames.forEach(([url, ms], i) => {
    const png = path.join(dir, `${String(i).padStart(4, '0')}.png`);
    fs.writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
    args.push('-lossy', '-q', String(quality), '-m', '5', '-d', String(ms), png);
  });
  execFileSync('img2webp', [...args, '-o', path.join(out, file)], { stdio: 'ignore' });
  fs.rmSync(dir, { recursive: true });
  return fs.statSync(path.join(out, file)).size;
}

// One small loop per power: hold the gesture, vanish, leave an empty room, come back.
async function tiles(browser, ids) {
  const page = await stage(browser);
  let bytes = 0;
  for (const id of ids) {
    const frames = await page.evaluate((power) => {
      const canvas = document.createElement('canvas');
      const theatre = new Theatre(canvas);
      theatre.pause(true);
      const tile = document.createElement('canvas');
      Object.assign(tile, { width: 304, height: 171 });
      const g = tile.getContext('2d');
      g.imageSmoothingQuality = 'high';
      const { duration, back } = globalThis.__MCM.power(power);
      const list = [];
      const shot = (clock, ms) => {
        theatre.clock = clock;
        theatre.draw();
        g.drawImage(canvas, 150, 74, 980, 551, 0, 0, 304, 171);
        list.push([tile.toDataURL('image/png'), ms]);
      };
      theatre.play(power);
      const gone = 900 + duration;
      for (let clock = 250; clock < gone; clock += 135) shot(clock, 90);
      shot(gone + 700, 900);
      for (let clock = gone + 1200 + 150; clock < gone + 1200 + back; clock += 210) shot(clock, 80);
      shot(gone + 1200 + back + 100, 500);
      // Open on the effect itself, so the page looks good before anything has moved.
      const peak = Math.round((900 + duration * 0.42 - 250) / 135);
      return [...list.slice(peak), ...list.slice(0, peak)];
    }, id);
    bytes += film(frames, `${id}.webp`, 52);
  }
  await page.close();
  return bytes;
}

// The banner: a call where everybody is you, and everybody leaves.
async function hero(browser) {
  const page = await stage(browser);
  const frames = await page.evaluate(async () => {
    const face = (name, file, weight, style = 'normal') => new FontFace(name, `url(http://mcm.test/docs/fonts/${file})`, { weight, style }).load().then((font) => document.fonts.add(font));
    await Promise.all([face('Display', 'display.woff2', '200 800'), face('Editorial', 'serif-italic.woff2', '400', 'italic'), face('Inter', 'inter.woff2', '100 900')]);
    const [W, H] = [1200, 560];
    const board = document.createElement('canvas');
    Object.assign(board, { width: W, height: H });
    const g = board.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const MCM = globalThis.__MCM;
    const seats = [['phoenix', 'You'], ['portal', 'Also you'], ['beamup', 'Still you'], ['lotus', 'You again']].map(([id, name], i) => {
      const canvas = document.createElement('canvas');
      const theatre = new Theatre(canvas);
      theatre.pause(true);
      theatre.play(id);
      return { id, name, canvas, theatre, power: MCM.power(id), wait: i * 950 };
    });
    const box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const say = (text, x, y, font, fill, align = 'left') => { g.font = font; g.fillStyle = fill; g.textAlign = align; g.fillText(text, x, y); };
    const empty = Math.max(...seats.map(({ power, wait }) => wait + 900 + power.duration));
    const home = empty + 1500;
    const end = home + 1900;
    const list = [];

    function draw(now) {
      g.clearRect(0, 0, W, H);
      g.save();
      g.beginPath(); g.roundRect(0, 0, W, H, 34); g.clip();
      const sky = g.createLinearGradient(0, 0, W * 0.25, H);
      sky.addColorStop(0, '#b9c6ff'); sky.addColorStop(0.55, '#e2ccf8'); sky.addColorStop(1, '#ffd9c0');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);

      // The name goes too, once the room is empty.
      const fade = Math.min(1, Math.max(0, (now - empty + 250) / 700)) * (1 - Math.min(1, Math.max(0, (now - home) / 900)));
      g.letterSpacing = '-4px';
      say('Get', 60, 196, '800 118px Display', '#1a1230');
      g.font = '800 118px Display';
      let x = 60;
      [...'Vanished'].forEach((letter, i) => {
        const gone = MCM.smooth(MCM.clamp(fade * 1.9 - i * 0.11));
        g.save();
        g.globalAlpha = 1 - gone;
        g.translate(x, 306 - gone * 34);
        g.rotate(gone * (i % 2 ? 0.16 : -0.16));
        say(letter, 0, 0, '800 118px Display', '#4a1fb8');
        g.restore();
        g.font = '800 118px Display';
        x += g.measureText(letter).width;
      });
      g.letterSpacing = '0px';
      say('Leave the call like a legend.', 62, 374, 'italic 400 44px Editorial', '#1a1230');
      box(62, 414, 376, 54, 27, '#1a1230');
      say('24 hand gestures for Google Meet', 250, 448, '600 20px Inter', '#f7f1e5', 'center');

      // The call.
      const [cx, cy, cw, ch] = [612, 44, 544, 472];
      g.save(); g.shadowColor = '#1a123055'; g.shadowBlur = 44; g.shadowOffsetY = 20; box(cx, cy, cw, ch, 26, '#1a1230'); g.restore();
      const left = seats.filter(({ power, wait }) => now < wait + 900 + power.duration || now > home + 300).length;
      say(left ? `${left} in the call` : 'Nobody in the call', cx + 24, cy + 38, '600 21px Inter', '#f7f1e5');
      ['#ff5a36', '#c9f24a', '#e2b8ff'].forEach((color, i) => { g.fillStyle = color; g.beginPath(); g.arc(cx + cw - 78 + i * 24, cy + 31, 7, 0, 7); g.fill(); });
      seats.forEach(({ name, canvas, theatre, power, wait }, i) => {
        const [tx, ty, tw, th] = [cx + 18 + (i % 2) * 258, cy + 60 + Math.floor(i / 2) * 200, 250, 192];
        const clock = now < home ? Math.max(0, now - wait) : 900 + power.duration + 1200 + (now - home);
        theatre.clock = now < home ? Math.min(clock, 900 + power.duration + 1100) : Math.min(clock, 900 + power.duration + 1200 + power.back + 300);
        theatre.draw();
        g.save();
        g.beginPath(); g.roundRect(tx, ty, tw, th, 16); g.clip();
        g.drawImage(canvas, 180, 14, 919, 706, tx, ty, tw, th);
        g.restore();
        const here = now < wait + 900 + power.duration || now > home + 300;
        const label = here ? name : `${name}, gone`;
        g.font = '600 16px Inter';
        box(tx + 9, ty + th - 35, g.measureText(label).width + 22, 26, 13, '#1a1230d9');
        say(label, tx + 20, ty + th - 17, '600 16px Inter', '#f7f1e5');
      });
      g.restore();
    }

    for (let now = 0; now < end; now += 115) { draw(now); list.push([board.toDataURL('image/png'), 85]); }
    list[list.length - 1][1] = 700;
    draw(3300);
    list.push([board.toDataURL('image/png'), 0]);
    return list;
  });
  const [still] = frames.pop();
  const png = path.join(os.tmpdir(), 'mcm-hero-still.png');
  fs.writeFileSync(png, Buffer.from(still.split(',')[1], 'base64'));
  execFileSync('cwebp', ['-quiet', '-q', '84', png, '-o', path.join(out, 'hero-still.webp')]);
  fs.rmSync(png);
  await page.close();
  return film(frames, 'hero.webp', 74);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chromium', args: ['--ignore-gpu-blocklist', ...(process.env.CHANNEL ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'])] });
  const ids = fs.readdirSync(path.join(ROOT, 'docs', 'img', 'fx')).map((file) => path.parse(file).name);
  if (only !== 'tiles') console.log('hero', Math.round(await hero(browser) / 1024), 'KB');
  if (only !== 'hero') {
    const lanes = [0, 1, 2, 3].map((lane) => ids.filter((_, i) => i % 4 === lane));
    const sizes = await Promise.all(lanes.map((lane) => tiles(browser, lane)));
    console.log(ids.length, 'tiles', Math.round(sizes.reduce((a, b) => a + b) / 1024), 'KB');
  }
  await browser.close();
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
