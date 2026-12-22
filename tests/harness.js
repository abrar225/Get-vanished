// Shared by the browser tests: serve the project from a fake origin, no server needed.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
// Load the engine in the same order Chrome does (the manifest is the source of truth).
const manifest = require('../extension/manifest.json');
const ENGINE = ['engine/vision.js', ...manifest.content_scripts.find((c) => c.world === 'MAIN').js.filter((f) => f.startsWith('engine/'))];
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png' };

async function serve(page, extraDirs = {}) {
  await page.route('http://mcm.test/**', (route) => {
    const url = new URL(route.request().url());
    let file;
    const [, top, ...rest] = url.pathname.split('/');
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' });
    if (extraDirs[top]) file = path.join(extraDirs[top], ...rest);
    else file = path.join(ROOT, url.pathname);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'missing' });
    return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
}

async function loadEngine(page, { mediapipe = false } = {}) {
  await page.goto('http://mcm.test/');
  if (mediapipe) {
    await page.addScriptTag({ url: 'http://mcm.test/extension/vendor/mediapipe_vision.js' });
    await page.addScriptTag({ url: 'http://mcm.test/extension/vendor/vision_wasm_loader.js' });
  }
  for (const file of ENGINE) {
    if (fs.existsSync(path.join(ROOT, 'extension', file))) await page.addScriptTag({ url: `http://mcm.test/extension/${file}` });
  }
}

module.exports = { chromium, serve, loadEngine, ROOT };
