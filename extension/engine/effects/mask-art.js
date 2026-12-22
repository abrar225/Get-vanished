// The forged mask: this project's own design, a crested half mask of blue-black
// steel plates with copper inlay.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const { TAU, clamp, span, smooth, easeOut, hash, lerp } = MCM;

  // In face units: x in face widths, y in face heights, 0,0 = face centre.
  const mirror = (pts) => pts.map(([x, y]) => [-x, y]).reverse();
  const both = (pts) => [pts, mirror(pts)];
  const PLATES = [
    [[-0.1, -0.25], [-0.075, -0.55], [0, -0.77], [0.075, -0.55], [0.1, -0.25], [0, -0.19]], // centre crest
    ...both([[-0.11, -0.27], [-0.3, -0.57], [-0.5, -0.71], [-0.38, -0.45], [-0.32, -0.28]]), // inner feathers
    ...both([[-0.33, -0.29], [-0.56, -0.49], [-0.79, -0.53], [-0.62, -0.34], [-0.54, -0.22]]), // outer feathers
    ...both([[-0.62, -0.22], [-0.42, -0.3], [-0.02, -0.21], [-0.02, -0.07], [-0.14, 0.02], [-0.42, 0.03], [-0.57, -0.06]]), // visor
    ...both([[-0.57, -0.03], [-0.44, 0.05], [-0.34, 0.27], [-0.45, 0.32], [-0.56, 0.14]]), // cheek fins
    [[-0.07, -0.2], [0.07, -0.2], [0.085, 0.07], [0, 0.25], [-0.085, 0.07]], // beak
  ];
  const BEAK = PLATES.length - 1;
  const SLIT = [[-0.37, -0.16], [-0.25, -0.19], [-0.09, -0.12], [-0.19, -0.065], [-0.32, -0.085]];

  // Sprite covers x,y in [-0.75, 0.75].
  const SW = 600;
  const SH = 750;
  const EXT = 0.86;
  const px = ([x, y]) => [((x + EXT) / (2 * EXT)) * SW, ((y + EXT) / (2 * EXT)) * SH];

  const poly = (g, pts) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(...px(p)) : g.moveTo(...px(p))));
    g.closePath();
  };

  let sprites;
  function build() {
    return PLATES.map((pts, n) => {
      const c = MCM.fx.canvas(SW, SH);
      const g = c.getContext('2d');
      const xs = pts.map((p) => px(p)[0]);
      const ys = pts.map((p) => px(p)[1]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      const y0 = Math.min(...ys);
      const y1 = Math.max(...ys);

      const steel = g.createLinearGradient(x0, y0, x1, y1);
      const shade = n === BEAK ? ['#d9e6f7', '#7188ad', '#2b3a58', '#8ba1c4'] : ['#9fb4d4', '#3c4d6e', '#141c30', '#5a7098'];
      shade.forEach((col, i) => steel.addColorStop(i / 3, col));
      poly(g, pts);
      g.fillStyle = steel;
      g.fill();

      g.save();
      g.clip();
      // Hammer dents, each with a lit lip and a shadowed pit.
      for (let i = 0; i < 280; i++) {
        const x = lerp(x0, x1, hash(i, n + 20));
        const y = lerp(y0, y1, hash(i, n + 40));
        const r = 3 + 10 * hash(i, n + 60);
        const turn = hash(i, n) * TAU;
        g.fillStyle = 'rgba(8,10,14,0.16)';
        g.beginPath();
        g.ellipse(x, y, r, r * 0.7, turn, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.14)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(x, y, r, r * 0.7, turn, 0.2, 2.4);
        g.stroke();
      }
      // A diagonal sheen.
      const sheen = g.createLinearGradient(x0, y0, x1, y0 + (x1 - x0) * 0.6);
      sheen.addColorStop(0.3, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.28)');
      sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
      g.fillStyle = sheen;
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      // Heat-darkened edges.
      poly(g, pts);
      g.lineWidth = 22;
      g.strokeStyle = 'rgba(12,14,18,0.45)';
      g.stroke();
      g.restore();

      const bevel = g.createLinearGradient(0, y0, 0, y1);
      bevel.addColorStop(0, '#eef5ff');
      bevel.addColorStop(0.55, '#4a5f86');
      bevel.addColorStop(1, '#0a0f1c');
      poly(g, pts);
      g.lineWidth = 6;
      g.lineJoin = 'round';
      g.strokeStyle = bevel;
      g.stroke();

      // A line of copper set into each plate, following its own edge.
      const mid = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
      const inset = pts.map(([x, y]) => [lerp(x, mid[0], 0.2), lerp(y, mid[1], 0.2)]);
      poly(g, inset);
      g.lineWidth = 7;
      g.strokeStyle = '#3a1f0e';
      g.stroke();
      poly(g, inset);
      g.lineWidth = 4;
      g.strokeStyle = '#d9914f';
      g.stroke();
      return { img: c, cx: mid[0], cy: mid[1] };
    });
  }

  /**
   * @param assemble 0..1 plates flying into place
   * @param burst    0..1 plates flying apart again
   */
  function draw(ctx, env, face, assemble, burst, alpha = 1, lift = 0) {
    if (!face || alpha <= 0 || assemble <= 0) return;
    sprites ||= build();
    const { u, time } = env;
    const { glow, neon, star } = MCM.fx;
    ctx.save();
    ctx.translate(face.cx, face.cy - lift);
    ctx.rotate(face.roll);
    const fw = face.w * 1.06;
    const fh = face.h * 1.06;
    sprites.forEach((s, i) => {
      // The last plate lands, and its spark dies, before the assembly ends.
      const start = (i / (sprites.length - 1)) * 0.5;
      const p = easeOut(span(assemble, start, start + 0.4));
      if (p <= 0) return;
      const away = 1 - p;
      const len = Math.hypot(s.cx, s.cy) || 1;
      const fly = burst * burst;
      ctx.save();
      ctx.globalAlpha = alpha * clamp(p * 2) * clamp(1.4 - burst * 1.4);
      const reach = away * 1.9 + fly * (1.5 + hash(i, 8) * 1.6);
      ctx.translate((s.cx / len) * reach * fw, (s.cy / len) * reach * fh * 0.85 + fly * burst * fh * 0.9);
      ctx.translate(s.cx * fw, s.cy * fh);
      ctx.rotate((away + fly) * (hash(i, 5) - 0.5) * 3.4);
      ctx.scale(1 + away * 0.6, 1 + away * 0.6);
      ctx.translate(-s.cx * fw, -s.cy * fh);
      ctx.drawImage(s.img, -EXT * fw, -EXT * fh, 2 * EXT * fw, 2 * EXT * fh);
      ctx.restore();
      // Sparks where a plate clangs home.
      const hit = (assemble - (start + 0.4)) / 0.09;
      if (hit >= 0 && hit < 1 && burst === 0) {
        glow(ctx, s.cx * fw, s.cy * fh, fw * 0.34, '#ffe2b8', 1 - hit);
        for (let k = 0; k < 7; k++) {
          const a = hash(i * 7 + k, 2) * TAU;
          const r = fw * (0.08 + hit * 0.4 * hash(k, i));
          star(ctx, s.cx * fw + Math.cos(a) * r, s.cy * fh + Math.sin(a) * r, 8 * u * (1 - hit), '#fff0da', 1 - hit, a);
        }
      }
    });

    // Eye slits ignite once the face plates are home.
    const lit = smooth(span(assemble, 0.7, 1)) * alpha * clamp(1 - burst * 3);
    if (lit > 0) {
      for (const slit of [SLIT, mirror(SLIT)]) {
        ctx.globalAlpha = lit;
        ctx.fillStyle = '#140b02';
        ctx.beginPath();
        slit.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * fw, y * fh));
        ctx.closePath();
        ctx.fill();
        const cx = slit.reduce((s, p) => s + p[0] / slit.length, 0) * fw;
        const cy = slit.reduce((s, p) => s + p[1] / slit.length, 0) * fh;
        const pulse = 0.85 + 0.15 * Math.sin(time * 12);
        ctx.globalAlpha = 1;
        glow(ctx, cx, cy, fw * 0.2, '#ffa41f', lit * pulse, fh * 0.06, cx < 0 ? 0.22 : -0.22);
        glow(ctx, cx, cy, fw * 0.09, '#fff3d6', lit, fh * 0.02, cx < 0 ? 0.22 : -0.22);
      }
      const gem = new Path2D();
      gem.moveTo(0, -fh * 0.52);
      gem.lineTo(fw * 0.045, -fh * 0.42);
      gem.lineTo(0, -fh * 0.32);
      gem.lineTo(-fw * 0.045, -fh * 0.42);
      gem.closePath();
      neon(ctx, gem, 2.5 * u, '#c2620a', '#ffb347', '#fff6e0', lit);
    }
    ctx.restore();
  }

  MCM.maskArt = { draw };
})();
