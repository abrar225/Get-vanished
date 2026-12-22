// Vector-art helpers (2D canvas) shared by the powers. All original drawing.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const { TAU, clamp, hash } = MCM;
  const sprites = new Map();

  const canvas = (w, h) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

  // A soft round light, cached per colour.
  function sprite(color) {
    let s = sprites.get(color);
    if (!s) {
      s = canvas(128, 128);
      const g = s.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, color);
      grad.addColorStop(0.22, color);
      grad.addColorStop(1, `${color}00`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      sprites.set(color, s);
    }
    return s;
  }

  // Glow centred at x,y with radii rx,ry. Additive unless told otherwise.
  function glow(ctx, x, y, rx, color, alpha = 1, ry = rx, rot = 0, blend = 'lighter') {
    if (alpha <= 0.003 || rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = blend;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.drawImage(sprite(color), -rx, -ry, rx * 2, ry * 2);
    ctx.restore();
  }

  // Three strokes of the current path: soft halo, body, hot core.
  function neon(ctx, path, width, outer, inner, core = '#ffffff', alpha = 1) {
    if (alpha <= 0.003) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, c, a] of [[width * 4.2, outer, 0.16], [width * 2.3, outer, 0.42], [width * 1.15, inner, 0.95], [width * 0.34, core, 0.95]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.globalAlpha = a * Math.min(1, alpha);
      ctx.stroke(path);
    }
    ctx.restore();
  }

  // A four-pointed twinkle.
  function star(ctx, x, y, r, color, alpha = 1, rot = 0) {
    if (alpha <= 0.003 || r <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r * 0.09 : i % 4 ? r * 0.62 : r;
      ctx.lineTo(Math.cos((i / 8) * TAU) * rr, Math.sin((i / 8) * TAU) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    glow(ctx, x, y, r * 0.55, color, alpha * 0.8);
  }

  // Cloud puffs: value noise inside a soft disc, generated once per colour.
  function puffSprite(color, variant) {
    const key = `puff:${color}:${variant}`;
    let s = sprites.get(key);
    if (s) return s;
    const N = 160;
    s = canvas(N, N);
    const g = s.getContext('2d');
    const img = g.createImageData(N, N);
    const [r, gr, b] = MCM.rgb(color).map((v) => v * 255);
    const vn = (x, y) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const fx = x - xi;
      const fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const h = (i, j) => hash(i * 57 + j, variant + 3);
      return (h(xi, yi) * (1 - sx) + h(xi + 1, yi) * sx) * (1 - sy) + (h(xi, yi + 1) * (1 - sx) + h(xi + 1, yi + 1) * sx) * sy;
    };
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = (x - N / 2) / (N / 2);
        const dy = (y - N / 2) / (N / 2);
        const n = vn(x / 27, y / 27) * 0.6 + vn(x / 11, y / 11) * 0.3 + vn(x / 5, y / 5) * 0.1;
        const d = Math.hypot(dx, dy) + (n - 0.5) * 0.75;
        const a = clamp((0.92 - d) / 0.42);
        const shade = clamp(0.82 + n * 0.35 - dy * 0.14);
        const i = (y * N + x) * 4;
        img.data[i] = r * shade;
        img.data[i + 1] = gr * shade;
        img.data[i + 2] = b * shade;
        img.data[i + 3] = a * 255;
      }
    }
    g.putImageData(img, 0, 0);
    sprites.set(key, s);
    return s;
  }

  function puff(ctx, x, y, r, color, alpha = 1, rot = 0, variant = 0) {
    if (alpha <= 0.003 || r <= 1) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.drawImage(puffSprite(color, variant % 3), -r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // A burst of smoke: puffs that swell outward and thin away. p runs 0..1.
  function smoke(ctx, x, y, radius, p, color, salt = 0, alpha = 1) {
    if (p <= 0 || p >= 1) return;
    const grow = 1 - Math.pow(1 - p, 3);
    for (let i = 0; i < 22; i++) {
      const a = hash(i, salt) * TAU;
      const d = Math.sqrt(hash(i, salt + 1)) * radius * (0.25 + grow * 0.95);
      const r = radius * (0.28 + hash(i, salt + 2) * 0.3) * (0.5 + grow * 0.9);
      puff(ctx, x + Math.cos(a) * d * 0.9, y + Math.sin(a) * d * 1.15 - p * radius * 0.35, r, color,
        alpha * clamp(p * 9) * clamp((1 - p) * 1.7), hash(i, salt + 3) * TAU + p * (hash(i, 4) - 0.5) * 2, i);
    }
  }

  // Comic sound effect with a heavy outline.
  function shout(ctx, text, x, y, size, rot, fill, stroke, alpha = 1) {
    if (alpha <= 0.003 || size < 2) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.font = `900 italic ${size}px "Arial Black", Impact, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // Cracked glass spreading from a point. p is how far the cracks have run.
  function cracks(ctx, x, y, radius, p, alpha, salt = 3) {
    if (p <= 0 || alpha <= 0.003) return;
    const spokes = [];
    for (let i = 0; i < 15; i++) {
      let a = (i / 15) * TAU + (hash(i, salt) - 0.5) * 0.35;
      let r = 0;
      const pts = [[x, y]];
      const reach = radius * (0.55 + hash(i, salt + 1) * 0.55) * p;
      for (let k = 0; k < 7; k++) {
        r += reach / 7;
        a += (hash(i * 9 + k, salt + 2) - 0.5) * 0.34;
        pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
      }
      spokes.push(pts);
    }
    const path = new Path2D();
    for (const pts of spokes) pts.forEach((q, k) => path[k ? 'lineTo' : 'moveTo'](...q));
    for (const ring of [2, 4]) {
      for (let i = 0; i < 15; i++) {
        if (hash(i * ring, salt + 5) < 0.3) continue;
        path.moveTo(...spokes[i][ring]);
        path.lineTo(...spokes[(i + 1) % 15][ring + (hash(i, ring) > 0.5 ? 1 : 0)]);
      }
    }
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(10,14,22,0.75)';
    ctx.lineWidth = radius * 0.008;
    ctx.translate(1.5, 2);
    ctx.stroke(path);
    ctx.translate(-1.5, -2);
    ctx.strokeStyle = '#f4fbff';
    ctx.lineWidth = radius * 0.004;
    ctx.stroke(path);
    ctx.restore();
  }

  // A broken chunk of floor, lit from below.
  function rock(ctx, x, y, r, rot, salt, lit, alpha = 1) {
    if (alpha <= 0.003 || r <= 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.min(1, alpha);
    const pts = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const rr = r * (0.62 + hash(i, salt) * 0.55);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.78]);
    }
    const trace = () => {
      ctx.beginPath();
      pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...q));
      ctx.closePath();
    };
    trace();
    ctx.fillStyle = '#57504a';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#8a8078';
    ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 1.15);
    const glowUp = ctx.createLinearGradient(0, r, 0, -r * 0.2);
    glowUp.addColorStop(0, lit);
    glowUp.addColorStop(1, `${lit}00`);
    ctx.fillStyle = glowUp;
    ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
    ctx.restore();
    trace();
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.strokeStyle = '#2a2521';
    ctx.stroke();
    ctx.restore();
  }

  MCM.fx = { canvas, sprite, glow, neon, star, puff, smoke, shout, cracks, rock };
})();
