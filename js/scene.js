// Browser-side test fixture: a drawn room and a drawn cartoon stand-in, with the
// hand and face "landmarks" that match the drawing. No real people involved.
(() => {
  const W = 1280;
  const H = 720;
  const TAU = Math.PI * 2;

  function room() {
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext('2d');
    const wall = g.createLinearGradient(0, 0, W, H);
    wall.addColorStop(0, '#c9bfae');
    wall.addColorStop(1, '#978c7c');
    g.fillStyle = wall;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#8fb8d8';
    g.fillRect(70, 60, 260, 300);
    g.strokeStyle = '#f2eee6';
    g.lineWidth = 14;
    g.strokeRect(70, 60, 260, 300);
    g.fillStyle = '#f2eee6';
    g.fillRect(194, 60, 12, 300);
    g.fillStyle = '#6d4f38';
    for (const y of [190, 330, 470]) g.fillRect(940, y, 290, 16);
    const books = ['#a8443a', '#2f5d62', '#d8a23a', '#4a4e7a', '#6f8f4e', '#c76b4a'];
    for (let s = 0; s < 3; s++) {
      for (let i = 0; i < 9; i++) {
        const h = 70 + ((i * 37 + s * 23) % 45);
        g.fillStyle = books[(i + s * 2) % books.length];
        g.fillRect(956 + i * 29, 190 + s * 140 - h, 23, h);
      }
    }
    g.fillStyle = '#7a5a40';
    g.fillRect(0, 650, W, 70);
    g.fillStyle = '#4f7d52';
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.ellipse(160 + Math.cos(i * 2.3) * 50, 545 + Math.sin(i * 1.7) * 55, 40, 17, i, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#b4633f';
    g.fillRect(115, 590, 95, 70);
    return c;
  }

  // 21 hand points in pixels for a pose, wrist at (x, y), fingers pointing up.
  function handPoints(x, y, pose, size = 1, turn = 0) {
    const S = 1050 * size;
    const up = { fist: [], open: [1, 2, 3, 4], v: [1, 2], two: [1, 2], point: [1], thumbsup: [], thumbsdown: [], pinch: [1], draw: [], snapped: [1],
      horns: [1, 4], ok: [2, 3, 4], three: [1, 2, 3] }[pose];
    const p = new Array(21);
    p[0] = [0, 0];
    const base = [[-0.028, -0.09], [0, -0.095], [0.02, -0.09], [0.038, -0.08]];
    base.forEach(([bx, by], f) => {
      const i = 5 + f * 4;
      const lean = pose === 'v' ? (f === 0 ? -0.24 : f === 1 ? 0.24 : 0) : (f - 1.5) * 0.09;
      p[i] = [bx, by];
      if (up.includes(f + 1)) {
        [0.04, 0.068, 0.092].forEach((d, k) => (p[i + 1 + k] = [bx + Math.sin(lean) * d, by - Math.cos(lean) * d]));
      } else {
        p[i + 1] = [bx, by - 0.026];
        p[i + 2] = [bx, by - 0.008];
        p[i + 3] = [bx, by + 0.014];
      }
    });
    const out = pose === 'open' || pose === 'snapped';
    p[1] = [-0.028, -0.022];
    p[2] = [-0.048, -0.046];
    p[3] = out ? [-0.068, -0.068] : [-0.034, -0.068];
    p[4] = out ? [-0.086, -0.088] : [-0.008, -0.072];
    if (pose === 'pinch') {
      // Ready to snap: middle finger bent forward to meet the thumb.
      p[10] = [0, -0.13];
      p[11] = [-0.012, -0.135];
      p[12] = [-0.022, -0.118];
      p[3] = [-0.046, -0.092];
      p[4] = [-0.026, -0.115];
    }
    if (pose === 'ok') {
      // Thumb and index meet in a circle.
      p[6] = [-0.055, -0.115];
      p[7] = [-0.066, -0.09];
      p[8] = [-0.056, -0.072];
      p[3] = [-0.062, -0.055];
      p[4] = [-0.056, -0.07];
    }
    if (pose === 'thumbsup') {
      p[2] = [-0.034, -0.085];
      p[3] = [-0.036, -0.12];
      p[4] = [-0.037, -0.15];
    }
    if (pose === 'thumbsdown') {
      p[2] = [-0.042, -0.02];
      p[3] = [-0.046, 0.018];
      p[4] = [-0.05, 0.056];
    }
    if (pose === 'draw') {
      // Thumb and index pinched, ready to pull a band.
      p[6] = [-0.034, -0.118];
      p[7] = [-0.05, -0.117];
      p[8] = [-0.058, -0.096];
      p[3] = [-0.058, -0.068];
      p[4] = [-0.06, -0.092];
    }
    const a = (turn * Math.PI) / 180;
    return p.map(([px, py]) => ({ x: x + (px * Math.cos(a) - py * Math.sin(a)) * S, y: y + (px * Math.sin(a) + py * Math.cos(a)) * S }));
  }

  const FACE = { x: 640, y: 262, w: 178, h: 232 };

  function face() {
    const { x, y, w, h } = FACE;
    const eyeY = y - 24;
    return {
      cx: x, cy: y, w, h, roll: 0, yaw: 0, eyeY,
      eyeA: { x: x - 38, y: eyeY }, eyeB: { x: x + 38, y: eyeY },
      forehead: { x, y: y - h / 2 }, chin: { x, y: y + h / 2 }, nose: { x, y: y + 18 }, mouth: { x, y: y + 56 },
    };
  }

  const PALM = 0.1 * 1050;
  const HANDS = {
    none: [],
    fists: [['fist', 392, 566], ['fist', 888, 566]],
    open: [['open', 368, 560], ['open', 912, 560]],
    v: [['v', 604, 340]],
    point: [['point', 900, 420]],
    bifrost: [['fist', 850, 240]],
    thumbsup: [['thumbsup', 900, 520]],
    mask: [['open', 640, 328]],
    telepath: [['point', 593, 428], ['point', 773, 428]],
    wave: [['open', 610, 590], ['open', 670, 590]],
    seal: [['two', 622, 520], ['two', 660, 520]],
    apart: [['draw', 400, 520], ['draw', 880, 520]],
    punch: [['fist', 780, 440]],
    tide: [['two', 820, 500]],
    storm: [['open', 200, 520], ['open', 1080, 520]],
    globe: [['ok', 900, 560]],
    timeout: [['open', 640, 640], ['open', 558, 432, 1, 90]],
    thumbsdown: [['thumbsdown', 900, 520]],
    horns: [['horns', 900, 500]],
    ok: [['ok', 900, 500]],
    bye: [['open', 900, 450]],
    beamup: [['point', 700, 300]],
    three: [['three', 900, 500]],
    pinch: [['pinch', 900, 520]],
    snapped: [['snapped', 900, 520]],
  };

  // `set` is a name from HANDS or a list of [pose, wristX, wristY, size?, degrees?].
  function hands(set) {
    return (Array.isArray(set) ? set : HANDS[set] || []).map(([pose, x, y, size, turn]) => {
      const pts = handPoints(x, y, pose, size, turn);
      const center = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + pts[i].x / 5, y: a.y + pts[i].y / 5 }), { x: 0, y: 0 });
      return { pts, pose, palm: PALM, center };
    });
  }

  // The stand-in on a transparent layer, so its alpha is an exact person mask.
  function person(handSet = 'none', sway = 0) {
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext('2d');
    g.translate(sway, 0);
    const { x, y, w, h } = FACE;
    const blob = (color, fn) => {
      g.fillStyle = color;
      g.beginPath();
      fn();
      g.fill();
    };
    // Torso and neck.
    blob('#2f6f8f', () => {
      g.moveTo(x - 270, H);
      g.bezierCurveTo(x - 255, 470, x - 170, 415, x - 55, 395);
      g.lineTo(x + 55, 395);
      g.bezierCurveTo(x + 170, 415, x + 255, 470, x + 270, H);
    });
    blob('#c98f6c', () => g.rect(x - 40, y + 80, 80, 75));
    blob('#f0ede6', () => {
      g.moveTo(x - 55, 394);
      g.lineTo(x, 455);
      g.lineTo(x + 55, 394);
    });
    // Head.
    blob('#3a2a22', () => g.ellipse(x, y - 22, w * 0.62, h * 0.56, 0, 0, TAU));
    blob('#dca27c', () => g.ellipse(x, y + 8, w / 2, h / 2 - 8, 0, 0, TAU));
    blob('#3a2a22', () => {
      g.ellipse(x, y - h * 0.4, w * 0.52, h * 0.19, 0, Math.PI, TAU);
      g.quadraticCurveTo(x + 20, y - h * 0.3, x - w * 0.52, y - h * 0.4);
    });
    for (const s of [-1, 1]) {
      blob('#fff', () => g.ellipse(x + s * 38, y - 24, 17, 10, 0, 0, TAU));
      blob('#2a1d17', () => g.arc(x + s * 38, y - 23, 7, 0, TAU));
      g.strokeStyle = '#3a2a22';
      g.lineWidth = 7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + s * 58, y - 46);
      g.lineTo(x + s * 20, y - 49);
      g.stroke();
    }
    g.strokeStyle = '#a5694c';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x + 2, y - 8);
    g.lineTo(x - 10, y + 24);
    g.lineTo(x + 6, y + 28);
    g.stroke();
    g.strokeStyle = '#8c3f3a';
    g.beginPath();
    g.arc(x, y + 36, 34, 0.25 * Math.PI, 0.75 * Math.PI);
    g.stroke();
    // Arms and hands, drawn along the landmarks.
    for (const [i, hand] of hands(handSet).entries()) {
      const p = hand.pts;
      const side = p[0].x < x ? -1 : 1;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = '#2f6f8f';
      g.lineWidth = 74;
      g.beginPath();
      g.moveTo(x + side * 180, 500 + i);
      g.quadraticCurveTo(x + side * 300, H + 40, p[0].x, p[0].y + 14);
      g.stroke();
      blob('#dca27c', () => [0, 1, 5, 9, 13, 17].forEach((j, n) => g[n ? 'lineTo' : 'moveTo'](p[j].x, p[j].y)));
      g.strokeStyle = '#dca27c';
      g.lineWidth = 27;
      for (const chain of [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]]) {
        g.beginPath();
        chain.forEach((j, n) => g[n ? 'lineTo' : 'moveTo'](p[j].x, p[j].y));
        g.stroke();
      }
    }
    return c;
  }

  function maskOf(layer, mw = 640, mh = 360) {
    const c = new OffscreenCanvas(mw, mh);
    const g = c.getContext('2d');
    g.drawImage(layer, 0, 0, mw, mh);
    const rgba = g.getImageData(0, 0, mw, mh).data;
    const data = new Uint8Array(mw * mh);
    for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4 + 3];
    return { data, w: mw, h: mh };
  }

  function composite(background, layer) {
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext('2d');
    g.drawImage(background, 0, 0);
    g.drawImage(layer, 0, 0);
    return c;
  }

  // The pose each power is shown with in the renders.
  const HANDSET = {
    optic: 'v', portal: 'point', claws: 'fists', bifrost: 'bifrost', snap: 'point', rings: 'open',
    phoenix: 'fists', lotus: 'wave', storm: 'storm', lantern: 'open', kaleido: 'seal', slingshot: 'apart', breaker: 'punch',
    comet: 'tide', globe: 'globe', freeze: 'timeout',
    tv: 'thumbsdown', code: 'horns', blackhole: 'ok', plane: 'bye', beamup: 'beamup', confetti: 'three',
  };

  globalThis.scene = { W, H, room, person, face, hands, maskOf, composite, HANDSET };
})();
