// The Exits segment: six dramatic ways to leave the call. All original art.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const { TAU, clamp, lerp, span, smooth, easeOut, easeIn, easeInOut, backOut, spring, pulse, hash } = MCM;
  const fx = () => MCM.fx;

  const widthOf = (env) => env.box.x1 - env.box.x0;

  // ---- TV Switch-Off: your signal breaks up and the set clicks off. ----
  MCM.effects.tv = {
    start: () => ({}),
    render(env, data, t) {
      const { w, h, u, time } = env;
      const noise = smooth(span(t, 0.02, 0.2));
      const squash = easeIn(span(t, 0.26, 0.4));
      const shrink = easeIn(span(t, 0.4, 0.49));
      const on = easeOut(span(t, 0.6, 0.7));
      const open = easeOut(span(t, 0.66, 0.78));
      const settle = 1 - smooth(span(t, 0.8, 0.96));

      if (t < 0.55) {
        // The picture that collapses still has you in it, breaking up.
        env.plate();
        env.person({ warp: { mode: 6, a: [130 * u * noise * noise, 13 * u, 0, 0] }, split: 13 * u * noise });
        env.post.crt = [lerp(1, 0.004, squash), lerp(1, 0.004, shrink), squash * (1 - span(t, 0.48, 0.53))];
      } else {
        // Power back on: the same room, without you.
        env.plate();
        env.post.crt = [lerp(0.004, 1, open), lerp(0.004, 1, on), (1 - open) * span(t, 0.58, 0.61)];
        if (t < 0.6) env.post.brightness = 0;
      }
      env.paint((g) => {
        // A rolling tear and bands of static.
        const amount = noise * (1 - squash) + pulse(t, 0.68, 0.73, 0.86) * 0.6;
        if (amount > 0.01) {
          const roll = ((time * 0.6) % 1.3) * h - h * 0.15;
          g.fillStyle = '#ffffff';
          g.globalAlpha = 0.14 * amount;
          g.fillRect(0, roll, w, h * 0.09);
          for (let i = 0; i < 70; i++) {
            const k = i + Math.floor(time * 20) * 71;
            g.globalAlpha = amount * (0.12 + hash(k, 3) * 0.3);
            g.fillStyle = hash(k, 4) > 0.5 ? '#ffffff' : '#101010';
            g.fillRect(hash(k, 1) * w, hash(k, 2) * h, (20 + hash(k, 5) * 160) * u, (1 + hash(k, 6) * 3) * u);
          }
        }
        // The last dot of phosphor.
        const dot = pulse(t, 0.46, 0.5, 0.6);
        fx().glow(g, w / 2, h / 2, 46 * u * dot, '#cfe4ff', dot);
        fx().star(g, w / 2, h / 2, 60 * u * dot, '#ffffff', dot, 0);
      }, { glow: 0.3 });
      env.post.scan = Math.min(1, noise * (1 - smooth(span(t, 0.82, 0.96))));
      env.post.grain = 0.22 * noise * settle;
      env.post.saturation = 1 - 0.7 * noise * settle;
      env.post.aberration = 0.012 * noise * (1 - squash);
      env.post.flash = [0.85, 0.92, 1, 0.5 * pulse(t, 0.38, 0.41, 0.46)];
    },
  };

  // ---- Backspace: you become lines in an editor, get selected, and are deleted row by row. ----
  const rows = (env) => {
    const size = 18 * env.u;
    const last = Math.floor(env.h / size) + 1;
    const first = Math.max(0, Math.floor((env.box.y0 - 26 * env.u) / size));
    return { size, last, count: last - first };
  };

  function keycap(g, env, x, y, down, alpha) {
    const { u } = env;
    const w = 150 * u;
    const h = 92 * u;
    const press = 9 * u * down;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = '#171a2b';
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2 + 12 * u, w, h, 18 * u);
    g.fill();
    const face = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    face.addColorStop(0, '#fdfdff');
    face.addColorStop(1, '#c9cde0');
    g.fillStyle = face;
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2 + press, w, h, 18 * u);
    g.fill();
    g.fillStyle = '#20243a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${28 * u}px ui-sans-serif, system-ui, sans-serif`;
    g.fillText('delete', x, y + press + 14 * u);
    g.lineWidth = 3.4 * u;
    g.strokeStyle = '#20243a';
    g.lineJoin = 'round';
    const top = y + press - 20 * u;
    g.beginPath();
    g.moveTo(x - 30 * u, top);
    g.lineTo(x - 15 * u, top - 14 * u);
    g.lineTo(x + 28 * u, top - 14 * u);
    g.lineTo(x + 28 * u, top + 14 * u);
    g.lineTo(x - 15 * u, top + 14 * u);
    g.closePath();
    g.moveTo(x - 2 * u, top - 7 * u);
    g.lineTo(x + 14 * u, top + 7 * u);
    g.moveTo(x + 14 * u, top - 7 * u);
    g.lineTo(x - 2 * u, top + 7 * u);
    g.stroke();
    g.restore();
  }

  MCM.effects.code = {
    start(env) {
      const { w, u, box } = env;
      const pad = 24 * u;
      const x0 = Math.max(52 * u, box.x0 - pad);
      const x1 = Math.min(w - 12 * u, box.x1 + pad);
      return { x0, x1, y0: Math.max(14 * u, box.y0 - pad) };
    },
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x0, x1, y0 } = data;
      const { size, last, count } = rows(env);
      const select = easeInOut(span(t, 0.03, 0.18));
      const typed = easeInOut(span(t, 0.16, 0.46));
      const erase = span(t, 0.5, 0.86);
      const at = erase * count;
      const done = Math.floor(at);
      const cut = (last - done) * size;
      const curX = lerp(x1, x0, at - done);
      const erasing = t > 0.5 && t < 0.86;
      const open = span(t, 0.03, 0.07) * (1 - smooth(span(t, 0.86, 0.95)));

      env.stage(t, 0.46, 0.02);
      if (t < 0.5) {
        env.person({ tint: ['#4b7bff', 0.3 * select], rim: ['#64a8ff', select, 4 * u] });
      }
      if (t > 0.16 && t < 0.87) {
        env.effect('lines', { uPower: 1, uShow: t < 0.46 ? lerp(y0, h + 2, typed) : h + 2, uCut: erase > 0 ? cut : h + size,
          uCurX: erase > 0 ? curX : w, uRow: size }, { glow: 0.12 });
      }
      env.paint((g) => {
        if (open <= 0) return;
        const right = lerp(x0, x1, select);
        const bottom = lerp(y0, h + 4 * u, select);
        const floor = erase > 0 ? Math.max(y0, Math.min(bottom, cut)) : bottom;
        g.save();
        g.globalAlpha = open;
        // The selection, with its handles.
        g.fillStyle = 'rgba(52,120,246,0.16)';
        g.fillRect(x0, y0, right - x0, floor - y0);
        g.lineWidth = 2.5 * u;
        g.strokeStyle = '#4c9bff';
        g.strokeRect(x0, y0, right - x0, floor - y0);
        g.fillStyle = '#ffffff';
        for (const [hx, hy] of [[x0, y0], [right, y0], [x0, floor], [right, floor]]) {
          g.fillRect(hx - 6 * u, hy - 6 * u, 12 * u, 12 * u);
          g.strokeRect(hx - 6 * u, hy - 6 * u, 12 * u, 12 * u);
        }
        // Line numbers down the gutter.
        g.font = `600 ${12 * u}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        const first = last - count;
        for (let r = first; r * size < floor - size * 0.5; r++) {
          g.fillStyle = 'rgba(12,16,34,0.7)';
          g.fillRect(x0 - 40 * u, r * size + 1, 30 * u, size - 2);
          g.fillStyle = '#9fb4e8';
          g.fillText(String(r - first + 1), x0 - 14 * u, r * size + size / 2);
        }
        if (erasing) {
          g.fillStyle = Math.floor(time * 8) % 2 ? '#ffd27a' : '#ffb020';
          g.fillRect(curX - 3 * u, cut - size, 7 * u, size);
          fx().glow(g, curX, cut - size / 2, 34 * u, '#ffb020', 0.8 * open);
        }
        g.restore();
      }, { glow: 0.14 });
      if (erasing) {
        const tick = (at * 3) % 1;
        env.sparks({ mode: 0, origin: [curX, cut - size / 2, 0, 0], motion: [420, 700, 0, 0], age: 0.04 + tick * 0.3, life: 0.5, count: 26,
          size: 3, seed: Math.floor(at * 3), color: '#9fd0ff', alpha: 1 });
      }
      env.paint((g) => {
        const show = span(t, 0.4, 0.48) * (1 - smooth(span(t, 0.88, 0.96)));
        if (show > 0) {
          const side = (x0 + x1) / 2 > w / 2 ? -1 : 1;
          const kx = clamp(side > 0 ? x1 + 130 * u : x0 - 160 * u, 90 * u, w - 90 * u);
          const down = erasing ? Math.abs(Math.sin(at * Math.PI * 1.5)) : 0;
          keycap(g, env, kx, h * 0.62 + (1 - backOut(span(t, 0.4, 0.5), 1.8)) * 60 * u, down, show);
        }
        // A terminal prompt types your exit.
        const text = '> exit --meeting';
        const chars = Math.floor(span(t, 0.08, 0.4) * text.length);
        const alpha = span(t, 0.06, 0.1) * (1 - smooth(span(t, 0.9, 0.98)));
        if (alpha <= 0) return;
        const size2 = 30 * u;
        g.font = `700 ${size2}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        const x = 46 * u;
        const y = h - 58 * u;
        g.globalAlpha = alpha * 0.82;
        g.fillStyle = '#0c1022';
        g.beginPath();
        g.roundRect(x - 16 * u, y - size2, g.measureText(`${text}  `).width + 30 * u, size2 * 1.6, 12 * u);
        g.fill();
        g.globalAlpha = alpha;
        g.fillStyle = '#ffd27a';
        g.fillText(t > 0.87 ? '> 0 lines left' : text.slice(0, chars) + (Math.floor(time * 2.5) % 2 ? '_' : ' '), x, y - size2 * 0.2);
      }, { glow: 0.1 });
      const dim = smooth(span(t, 0.04, 0.2)) * (1 - smooth(span(t, 0.84, 0.97)));
      env.post.saturation = 1 - 0.35 * dim;
      env.post.brightness = 1 - 0.14 * dim;
      env.post.vignette = [0.03, 0.04, 0.14, 0.55 * dim];
      env.shake(2.5 * (erasing ? 1 : 0));
    },
    gone(env, data, s) {
      if (s > 1.6) return;
      const { u, time } = env;
      env.paint((g) => {
        g.globalAlpha = (1 - s / 1.6) * (Math.floor(time * 2.5) % 2 ? 1 : 0.2);
        g.fillStyle = '#ffb020';
        g.fillRect(data.x0, data.y0, 7 * u, 20 * u);
      });
    },
  };

  // ---- Black Hole: space bends, you stretch, and it swallows you. ----
  MCM.effects.blackhole = {
    start(env, extra) {
      const { w, h, head } = env;
      const hand = extra.anchor || env.hands[0]?.center;
      const side = hand ? Math.sign(hand.x - head.cx) || 1 : 1;
      return { x: clamp(head.cx + side * w * 0.25, w * 0.16, w * 0.84), y: clamp(head.cy + h * 0.02, h * 0.24, h * 0.58) };
    },
    render(env, data, t) {
      const { w, h, u, time, box } = env;
      const { x, y } = data;
      const born = backOut(span(t, 0.02, 0.24), 1.8);
      const feed = easeInOut(span(t, 0.3, 0.74));
      const collapse = easeIn(span(t, 0.8, 0.9));
      const size = h * 0.115 * born * (1 + 0.55 * feed) * (1 - collapse);
      const power = span(t, 0.02, 0.06) * (1 - span(t, 0.88, 0.9));
      const cx = box.cx;
      const cy = lerp(box.y0, h, 0.4);
      const pull = smooth(span(t, 0.2, 0.42));

      env.stage(t, 0.28, 0.02);
      env.effect('hole', { uCenter: [x, y], uRadius: Math.max(size, 1), uPower: power, uHalf: -1 }, { glow: 0.45 });
      if (t < 0.76) {
        const dir = Math.sign(x - cx) || 1;
        const s = lerp(1, 0.02, easeIn(span(t, 0.42, 0.74)));
        env.person({
          pivot: [cx, cy],
          dx: (x - cx) * easeInOut(span(t, 0.36, 0.74)),
          dy: (y - cy) * easeInOut(span(t, 0.36, 0.74)),
          sx: s * (1 + 0.35 * pulse(t, 0.3, 0.56, 0.74)),
          sy: s * (1 - 0.25 * pulse(t, 0.3, 0.56, 0.74)),
          rot: dir * 2.4 * easeIn(span(t, 0.44, 0.74)),
          warp: { mode: 2, a: [dir * (0.35 * pull + 2.6 * feed), h * 0.5, 0, 0], b: [cx, cy, 0, 0] },
          rim: ['#ffb04a', pull, 5 * u],
          tint: ['#ff9a3a', 0.45 * feed],
          split: 10 * u * feed,
        });
        env.dust({ progress: span(t, 0.36, 0.8) * 1.6, mode: 2, origin: [x, y, 0, 0], color: '#ffc27a', cell: 7, round: 0.8, glow: 0.2 });
      }
      // The front of the accretion disk passes over everything.
      env.effect('hole', { uCenter: [x, y], uRadius: Math.max(size, 1), uPower: power, uHalf: 1 }, { glow: 0.45 });
      env.sparks({ mode: 2, origin: [x, y, 0, 0], motion: [h * 0.62 / u, 3.4, 0, 0], age: time, life: 1, count: 170, size: 2.8, stretch: 2.2,
        color: '#ffd9a0', alpha: born * (1 - span(t, 0.78, 0.84)) });
      if (t > 0.87) {
        const p = span(t, 0.89, 1);
        env.shock(x, y, p * w, 32 * u * (1 - p));
        env.sparks({ mode: 0, origin: [x, y, 0, 0], motion: [1250, 0, 0, 0], age: (t - 0.88) * 6, life: 0.8, count: 180, size: 3.4,
          color: '#ffe2b8', alpha: 1 - span(t, 0.93, 1) });
      }
      env.paint((g) => {
        const nova = pulse(t, 0.86, 0.9, 0.99);
        fx().star(g, x, y, 260 * u * nova, '#ffffff', nova, 0.2);
        fx().glow(g, x, y, w * 0.3 * nova, '#ffd9a0', nova);
      }, { glow: 0.6 });
      env.post.lens = [x, y, h * 0.36, 0.2 * born * (1 + 0.6 * feed) * (1 - collapse)];
      env.post.vignette = [0.02, 0.01, 0.04, 0.6 * born * (1 - span(t, 0.88, 0.98))];
      env.post.flash = [1, 0.94, 0.85, 0.7 * pulse(t, 0.875, 0.9, 0.96)];
      env.post.aberration = 0.012 * feed * (1 - collapse);
      env.shake(7 * feed * (1 - collapse) + 22 * pulse(t, 0.88, 0.9, 0.98));
    },
  };

  // ---- Paper Plane: your video folds up and flies out of the window. ----
  // Card corners in card units (-0.5..0.5) for each stage of the fold.
  const FOLD = {
    //        nose         topLeft        midLeft        botLeft       topRight       botRight
    card: [[0.5, 0], [-0.5, -0.5], [-0.5, 0], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]],
    tuck: [[0.5, 0], [-0.5, -0.5], [-0.5, 0], [-0.5, 0.5], [0.22, -0.02], [0.22, 0.02]],
    plane: [[0.62, 0], [-0.52, -0.46], [-0.34, 0.03], [-0.46, 0.25], [-0.08, -0.06], [-0.08, 0.07]],
  };
  const FACES = [[1, 4, 0, 1.12], [1, 0, 2, 0.93], [2, 0, 3, 0.74], [3, 0, 5, 1.02]];

  MCM.effects.plane = {
    start: (env) => ({ frozen: false, side: env.box.cx < env.w / 2 ? 1 : -1 }),
    render(env, data, t) {
      const { w, h, u } = env;
      if (t >= 0.06 && !data.frozen) {
        env.freeze('plane');
        data.frozen = true;
      }
      const lift = easeInOut(span(t, 0.07, 0.25));
      const tuck = easeInOut(span(t, 0.28, 0.4));
      const fold = easeInOut(span(t, 0.4, 0.53));
      const flight = span(t, 0.56, 0.92);
      const dir = data.side;

      if (t < 0.06) {
        env.live();
        return;
      }
      env.plate();
      if (t >= 0.94) {
        this.after(env, data, span(t, 0.94, 1));
        return;
      }

      // Flight path: a lazy loop, then away into the distance.
      const path = (p) => {
        const e = easeInOut(p);
        const loop = Math.sin(clamp((p - 0.12) / 0.5) * TAU);
        const loopUp = 1 - Math.cos(clamp((p - 0.12) / 0.5) * TAU);
        return {
          x: w * 0.5 + dir * (e * w * 0.4 + loop * w * 0.09),
          y: h * 0.52 - e * h * 0.36 - loopUp * h * 0.12,
        };
      };
      const at = path(flight);
      const next = path(Math.min(1, flight + 0.01));
      const heading = flight > 0 ? Math.atan2(next.y - at.y, (next.x - at.x) * dir) : 0;
      const scale = lerp(1, 0.55, lift) * lerp(1, 0.72, fold) * lerp(1, 0.07, easeIn(flight));
      const tilt = lift * (1 - fold) * -0.06 * dir + heading * fold * dir + Math.sin(env.time * 9) * 0.05 * (flight > 0 ? 1 : 0);
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      // The plane is narrower than the card it was folded from.
      const cw = w * scale * lerp(1, 0.72, fold);
      const ch = h * scale * lerp(1, 0.8, fold);
      const points = FOLD.card.map((p, i) => {
        const a = FOLD.tuck[i];
        const b = FOLD.plane[i];
        // Flying left means the sheet turns over as it folds.
        const lx = lerp(lerp(p[0], a[0], tuck), b[0], fold) * cw * lerp(1, dir, fold);
        const ly = lerp(lerp(p[1], a[1], tuck), b[1], fold) * ch;
        return [at.x + lx * c - ly * s, at.y + lx * s + ly * c];
      });
      const source = FOLD.card.map(([px, py]) => [(px + 0.5) * w, (py + 0.5) * h]);
      const faces = tuck > 0 ? FACES : [[1, 4, 0, 1], [1, 0, 2, 1], [2, 0, 3, 1], [3, 0, 5, 1]];
      const vertices = [];
      for (const [a, b, d, shade] of faces) {
        for (const i of [a, b, d]) vertices.push(...points[i], ...source[i], lerp(1, shade, Math.max(tuck, fold)), 1);
      }
      // Shadow and photo border first, then the picture, then the creases.
      env.paint((g) => {
        const outline = () => {
          g.beginPath();
          for (const [a, b, d] of faces) {
            g.moveTo(...points[a]);
            g.lineTo(...points[b]);
            g.lineTo(...points[d]);
            g.closePath();
          }
        };
        g.save();
        g.translate(18 * u * lift, 30 * u * lift);
        outline();
        g.fillStyle = 'rgba(0,0,0,0.28)';
        g.filter = `blur(${12 * u}px)`;
        g.globalAlpha = lift * (1 - smooth(span(flight, 0.3, 0.8)));
        g.fill('nonzero');
        g.restore();
        outline();
        g.lineJoin = 'round';
        g.lineWidth = 26 * u * lift * (1 - fold);
        g.strokeStyle = '#fbf9f4';
        if (g.lineWidth > 1 && lift > 0.05) g.stroke();
        // Trail of where it has been.
        if (flight > 0.04) {
          g.setLineDash([13 * u, 14 * u]);
          g.lineCap = 'round';
          g.lineWidth = 4 * u;
          g.strokeStyle = '#ffffff';
          g.globalAlpha = 0.85;
          g.beginPath();
          for (let k = Math.max(0, flight - 0.45); k <= flight - 0.03; k += 0.012) {
            const q = path(k);
            g.lineTo(q.x, q.y);
          }
          g.stroke();
        }
      });
      env.mesh(vertices, { source: 'plane', tint: '#fffdf6', tintAmount: 0.84 * fold });
      env.paint((g) => {
        if (tuck <= 0) return;
        g.lineJoin = 'round';
        for (const [a, b, d] of faces) {
          g.beginPath();
          g.moveTo(...points[a]);
          g.lineTo(...points[b]);
          g.lineTo(...points[d]);
          g.closePath();
          g.globalAlpha = Math.max(tuck * 0.55, fold);
          g.lineWidth = 1.6 * u;
          g.strokeStyle = '#8d8878';
          g.stroke();
        }
      });
      env.post.flash = [1, 1, 1, 0.35 * pulse(t, 0.06, 0.08, 0.16)];
      env.shake(5 * pulse(t, 0.52, 0.56, 0.64));
    },
    after(env, data, p) {
      const { w, h, u } = env;
      const x = w * 0.5 + data.side * w * 0.4;
      const y = h * 0.16;
      const ping = pulse(p, 0, 0.3, 1);
      env.paint((g) => fx().star(g, x, y, 56 * u * ping, '#ffffff', ping, p * 3), { glow: 0.5 });
    },
  };

  // ---- Beam Up: a little saucer arrives and collects you. ----
  function saucer(g, env, x, y, size, alpha) {
    if (alpha <= 0.003 || size < 2) return;
    const { time } = env;
    const s = size / 100;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.rotate(Math.sin(time * 2.3) * 0.045);
    g.globalAlpha = alpha;
    // Dome.
    const dome = g.createRadialGradient(-14, -34, 4, 0, -20, 44);
    dome.addColorStop(0, '#eaffff');
    dome.addColorStop(0.45, '#63d8e6');
    dome.addColorStop(1, '#155a70');
    g.fillStyle = dome;
    g.beginPath();
    g.ellipse(0, -14, 38, 33, 0, Math.PI, TAU);
    g.fill();
    // A very small pilot.
    g.fillStyle = '#7fe07a';
    g.beginPath();
    g.ellipse(0, -24, 12, 13, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#0b1a10';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * 4.8, -26, 3.2, 5, side * 0.5, 0, TAU);
      g.fill();
    }
    // Hull.
    const hull = g.createLinearGradient(0, -22, 0, 22);
    hull.addColorStop(0, '#f2f5f8');
    hull.addColorStop(0.45, '#98a4b0');
    hull.addColorStop(1, '#343c47');
    g.fillStyle = hull;
    g.beginPath();
    g.ellipse(0, -2, 100, 24, 0, 0, TAU);
    g.fill();
    g.strokeStyle = '#20262e';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#566170';
    g.beginPath();
    g.ellipse(0, 12, 48, 12, 0, 0, TAU);
    g.fill();
    for (let i = 0; i < 9; i++) {
      const a = ((i / 9) * Math.PI) + 0.17;
      const lx = Math.cos(a) * 84;
      const ly = -2 + Math.sin(a) * 14;
      const lit = (Math.floor(time * 6) + i) % 3 === 0;
      fx().glow(g, lx, ly, lit ? 15 : 9, lit ? '#fff07a' : '#40c8ff', alpha);
      g.globalAlpha = alpha;
    }
    g.restore();
  }

  MCM.effects.beamup = {
    start: (env) => ({ x: env.box.cx }),
    render(env, data, t) {
      const { w, h, u, time, box } = env;
      const x = data.x;
      const hover = h * 0.11;
      const arrive = backOut(span(t, 0.02, 0.22), 1.2);
      const leave = easeIn(span(t, 0.8, 0.93));
      const sx = x + Math.sin(time * 1.3) * 8 * u + leave * w * 0.75;
      const sy = lerp(-h * 0.16, hover, arrive) - leave * h * 0.3;
      const beam = smooth(span(t, 0.24, 0.32)) * (1 - smooth(span(t, 0.73, 0.78)));
      const lift = easeInOut(span(t, 0.4, 0.73));
      const half = Math.max(widthOf(env) * 0.55, w * 0.13);
      const size = Math.min(w * 0.14, h * 0.24);

      env.stage(t, 0.38, 0.02);
      env.effect('pool', { uCenter: [x, h * 0.95], uRadius: [half * 1.3 * beam + 1, h * 0.05 * beam + 1], uPower: 0.55 * beam, uColor: '#24e0d0' }, { glow: 0.5 });
      env.effect('column', { uX: x, uWidth: half, uTop: sy + 20 * u, uBottom: h * 0.98, uRainbow: 0, uColor: '#2fe6d6', uPower: 0.62 * beam }, { glow: 0.12 });
      if (lift < 0.999) {
        env.person({
          pivot: [x, sy + 12 * u],
          dx: Math.sin(time * 3) * 7 * u * lift * (1 - lift),
          scale: lerp(1, 0.04, easeIn(lift)),
          dy: -lift * h * 0.16,
          warp: { mode: 7, a: [34 * u * pulse(t, 0.3, 0.55, 0.74), 7 * u, 0, 0] },
          rim: ['#7ffff0', beam, 6 * u],
          tint: ['#6ff5e8', 0.25 * beam + 0.45 * lift],
          rot: Math.sin(time * 2) * 0.12 * lift,
          alpha: 1 - span(t, 0.69, 0.73),
          glow: 0.35,
        });
        env.dust({ progress: span(t, 0.4, 0.8) * 1.3, mode: 3, order: 1, color: '#62f7e6', param: [0, 420, 0, 0], cell: 10, glow: 0.2 });
      }
      env.effect('column', { uX: x, uWidth: half * 0.85, uTop: sy + 20 * u, uBottom: h * 0.98, uRainbow: 0, uColor: '#7ffff0', uPower: 0.14 * beam }, { blend: 'screen' });
      env.sparks({ mode: 1, origin: [x - half, h * 0.75, x + half, h * 0.98], motion: [12, 330, 0, 0], age: time, life: 1.5, count: 90, size: 3,
        stretch: 2, color: '#a8fff4', alpha: beam });
      env.paint((g) => {
        for (let i = 0; i < 4; i++) {
          const p = (time * 0.8 + i / 4) % 1;
          g.globalAlpha = beam * 0.7 * Math.sin(p * Math.PI);
          g.strokeStyle = '#c5fff8';
          g.lineWidth = 3 * u;
          g.beginPath();
          g.ellipse(x, lerp(h * 0.96, sy + 30 * u, p), half * lerp(1, 0.45, p), half * 0.14 * lerp(1, 0.45, p), 0, 0, TAU);
          g.stroke();
        }
        g.globalAlpha = 1;
        saucer(g, env, sx, sy, size, span(t, 0.02, 0.05) * (1 - span(t, 0.91, 0.94)));
        const ping = pulse(t, 0.9, 0.93, 0.99);
        fx().star(g, Math.min(w * 0.94, x + w * 0.75), hover - h * 0.05, 90 * u * ping, '#d8fffa', ping, time * 6);
      }, { glow: 0.25 });
      env.post.vignette = [0, 0.05, 0.08, 0.6 * pulse(t, 0.04, 0.4, 0.95)];
      env.post.brightness = 1 - 0.14 * beam;
      env.post.flash = [0.85, 1, 0.97, 0.45 * pulse(t, 0.71, 0.74, 0.82)];
      env.shake(2.5 * beam + 9 * pulse(t, 0.8, 0.83, 0.9));
    },
    gone(env, data, s) {
      if (s > 1.8) return;
      env.sparks({ mode: 1, origin: [data.x - env.w * 0.13, env.h * 0.7, data.x + env.w * 0.13, env.h * 0.98], motion: [10, 130, 0, 0], age: s,
        life: 1.8, count: 40, size: 2.8, color: '#a8fff4', alpha: 1 - s / 1.8 });
    },
  };

  // ---- Confetti Pop: you swell, float, and burst into a party. ----
  const PARTY = ['#ff375f', '#ff9f0a', '#ffd60a', '#30d158', '#64d2ff', '#0a84ff', '#bf5af2'];

  function balloon(g, env, x, y, r, color, sway, alpha) {
    const { u } = env;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.rotate(sway);
    g.strokeStyle = 'rgba(40,40,50,0.55)';
    g.lineWidth = 1.6 * u;
    g.beginPath();
    g.moveTo(0, r * 1.2);
    g.bezierCurveTo(r * 0.5, r * 1.8, -r * 0.5, r * 2.4, r * 0.1, r * 3.2);
    g.stroke();
    const shine = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.06, 0, 0, r * 1.25);
    shine.addColorStop(0, '#ffffff');
    shine.addColorStop(0.18, color);
    shine.addColorStop(1, color);
    g.fillStyle = shine;
    g.beginPath();
    g.ellipse(0, 0, r, r * 1.2, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.beginPath();
    g.ellipse(r * 0.18, r * 0.2, r * 0.82, r, 0, -0.5, 1.9);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-r * 0.14, r * 1.32);
    g.lineTo(0, r * 1.16);
    g.lineTo(r * 0.14, r * 1.32);
    g.closePath();
    g.fill();
    g.restore();
  }

  // Ribbons and paper bits still coming down. s is seconds since the pop.
  function rain(env, x, y, s, alpha) {
    const { w, h, u } = env;
    if (alpha <= 0.003) return;
    env.paint((g) => {
      for (let i = 0; i < 130; i++) {
        const a = hash(i, 1) * TAU;
        const v = (0.18 + hash(i, 2) * 0.55) * w;
        const drag = (1 - Math.exp(-s * 2.4)) / 2.4;
        const px = x + Math.cos(a) * v * drag + Math.sin(s * (3 + hash(i, 3) * 4) + i) * 18 * u;
        const py = y + Math.sin(a) * v * drag * 0.8 + s * s * h * (0.1 + hash(i, 4) * 0.1) + s * h * 0.05;
        if (py > h * 1.05) continue;
        g.save();
        g.translate(px, py);
        g.rotate(s * (hash(i, 5) - 0.5) * 12 + i);
        g.globalAlpha = alpha;
        g.fillStyle = PARTY[i % PARTY.length];
        const flip = Math.abs(Math.sin(s * 9 + i * 1.7));
        if (i % 6 === 0) {
          g.strokeStyle = g.fillStyle;
          g.lineWidth = 4 * u;
          g.beginPath();
          g.moveTo(-18 * u, 0);
          g.bezierCurveTo(-6 * u, -12 * u * flip, 6 * u, 12 * u * flip, 18 * u, 0);
          g.stroke();
        } else g.fillRect(-7 * u, -4 * u * flip, 14 * u, Math.max(1, 8 * u * flip));
        g.restore();
      }
    });
  }

  MCM.effects.confetti = {
    start: (env) => ({ x: env.box.cx, y: lerp(env.box.y0, env.h, 0.42) }),
    render(env, data, t) {
      const { w, h, u, time, box } = env;
      const { x, y } = data;
      const POP = 0.46;
      const swell = span(t, 0.04, POP);
      const wobble = Math.sin(swell * swell * 46) * 0.035 * swell;
      const puff = easeIn(swell);
      const word = backOut(span(t, POP, POP + 0.08), 2.8) * (1 - smooth(span(t, 0.7, 0.8)));

      env.stage(t, 0.05, 0.02);
      const balloons = (front) => env.paint((g) => {
        for (let i = 0; i < 11; i++) {
          if ((i % 4 === 0) !== front) continue;
          const rise = easeOut(span(t, 0.08 + hash(i, 1) * 0.22, 0.66 + hash(i, 1) * 0.3));
          const gone = span(t, 0.82 + hash(i, 2) * 0.08, 0.98);
          const side = i % 2 ? 1 : -1;
          const bx = x + side * (w * 0.13 + hash(i, 3) * w * 0.33) + Math.sin(time * 1.4 + i) * 14 * u;
          const by = h * 1.25 - rise * h * (0.62 + hash(i, 4) * 0.5) - gone * h * 1.2;
          balloon(g, env, bx, by, (30 + hash(i, 5) * 24) * u * (front ? 1.25 : 1), PARTY[(i * 3) % PARTY.length], Math.sin(time * 1.9 + i) * 0.09,
            span(t, 0.06, 0.12) * (1 - span(t, 0.94, 0.98)));
        }
      });
      balloons(false);
      if (t < POP) {
        env.person({
          pivot: [x, h],
          dy: -easeIn(span(t, 0.24, POP)) * h * 0.09,
          sx: 1 + 0.22 * puff + wobble,
          sy: 1 + 0.09 * puff - wobble,
          warp: { mode: 5, a: [1 + 0.12 * puff, 1, -0.28 * puff, 2 * u * swell], b: [x, y, 0, 0] },
          rim: ['#ff7aa8', puff, 4 * u],
          tint: ['#ff5c8a', 0.3 * puff * (0.6 + 0.4 * Math.sin(swell * swell * 46))],
        });
      } else {
        env.dust({ progress: span(t, POP, 0.9) * 1.7, mode: 1, order: 7, origin: [x, y, 0, 0], param: [0, 620, 0, 0], cell: 9, size: 1.2 });
      }
      balloons(true);
      if (t > POP) {
        const s = (t - POP) * 4.4;
        rain(env, x, y, s, 1 - smooth(span(t, 0.86, 0.99)));
        const p = span(t, POP, POP + 0.2);
        if (p < 1) env.shock(x, y, p * w * 0.75, 30 * u * (1 - p));
      }
      env.paint((g) => {
        const bang = pulse(t, POP - 0.005, POP + 0.02, POP + 0.14);
        fx().star(g, x, y, 280 * u * bang, '#ffffff', bang, 0.15);
        fx().shout(g, 'POP!', x, box.y0 + h * 0.06, 118 * u * word, -0.09, '#ffffff', '#ff2d55', word > 0 ? 1 : 0);
        fx().shout(g, 'see ya', x, box.y0 + h * 0.19, 46 * u * word, 0.05, '#ffd60a', '#3a1420', word > 0 ? 1 : 0);
      }, { glow: 0.15 });
      env.post.flash = [1, 0.95, 0.97, 0.6 * pulse(t, POP - 0.01, POP + 0.012, POP + 0.09)];
      env.shake(5 * swell * swell * (t < POP ? 1 : 0) + 24 * pulse(t, POP - 0.005, POP + 0.02, POP + 0.16));
    },
    gone(env, data, s) {
      if (s > 2) return;
      rain(env, data.x, data.y, 2.4 + s, 0.85 * (1 - s / 2));
    },
  };
})();
