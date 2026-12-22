// The Heroes segment: classic power-fantasy moves, each drawn as this project's own design.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const { TAU, clamp, lerp, span, smooth, easeOut, easeIn, easeInOut, backOut, pulse, hash } = MCM;
  const fx = () => MCM.fx;

  const chest = (env) => [env.box.cx, Math.min(env.h * 0.86, env.head.chin.y + env.head.h * 0.75)];

  // ---- Prism Gaze: two braided beams from your eyes burn you off the screen. ----
  MCM.effects.optic = {
    start: () => ({}),
    render(env, data, t) {
      const { w, h, u, head, time } = env;
      const eyes = [head.eyeA, head.eyeB];
      const mid = [(head.eyeA.x + head.eyeB.x) / 2, (head.eyeA.y + head.eyeB.y) / 2];
      const charge = smooth(span(t, 0, 0.3));
      const firing = pulse(t, 0.28, 0.36, 0.72) + 0.0001;
      const burn = easeInOut(span(t, 0.42, 0.8));

      env.stage(t, 0.4);
      if (t < 0.82) {
        env.person({
          rim: ['#c44bff', 0.85 * charge * (1 - burn), 7 * u],
          dissolve: { amount: burn, mode: 3, origin: [mid[0], mid[1], 0, 0], edge: '#7ff0ff', width: 0.07 },
          tint: ['#b060ff', 0.2 * firing],
          split: firing * 3 * u,
        });
        env.dust({ progress: span(t, 0.42, 0.93) * 1.66, mode: 4, order: 3, origin: [mid[0], mid[1], 0, 0],
          param: [330, 240, 0, 0], color: '#c27aff', glow: 0.7, cell: 6 });
      }

      // Beams fan out past the camera.
      const reach = easeOut(span(t, 0.28, 0.4));
      const thick = (14 + 30 * firing) * u * (1 - smooth(span(t, 0.66, 0.78)));
      if (t > 0.28 && thick > 0.5) {
        eyes.forEach((eye, i) => {
          const side = i ? 1 : -1;
          const sweep = Math.sin(time * 5 + i) * 0.03 + lerp(0, 0.28, easeInOut(span(t, 0.4, 0.72)));
          env.effect('beam', {
            uFrom: [eye.x, eye.y], uTo: [eye.x + side * w * (0.24 + sweep), h * 1.25], uWidth: thick * 0.62,
            uGrow: reach, uTaper: 1, uPower: 1, uColor: i ? '#12cfff' : '#ff2fd0', uCore: '#ffffff',
          }, { blend: 'screen', glow: 0.9 });
        });
        // A second strand of light winds around each beam.
        env.paint((g) => eyes.forEach((eye, i) => {
          const side = i ? 1 : -1;
          const sweep = Math.sin(time * 5 + i) * 0.03 + lerp(0, 0.28, easeInOut(span(t, 0.4, 0.72)));
          const to = [eye.x + side * w * (0.24 + sweep), h * 1.25];
          const len = Math.hypot(to[0] - eye.x, to[1] - eye.y) || 1;
          const nx = -(to[1] - eye.y) / len;
          const ny = (to[0] - eye.x) / len;
          for (const phase of [0, Math.PI]) {
            const path = new Path2D();
            for (let k = 0; k <= 60; k++) {
              const f = (k / 60) * reach;
              const off = Math.sin(f * 26 - time * 22 + phase) * thick * (0.35 + 1.1 * f);
              path[k ? 'lineTo' : 'moveTo'](lerp(eye.x, to[0], f) + nx * off, lerp(eye.y, to[1], f) + ny * off);
            }
            fx().neon(g, path, 3 * u, i ? '#0aa6d6' : '#c4149c', phase ? '#8ff3ff' : '#ffa4ee', '#ffffff', 0.85);
          }
        }), { blend: 'screen', glow: 0.5 });
      }
      for (const eye of eyes) {
        const heat = charge * (1 - smooth(span(t, 0.74, 0.86)));
        env.effect('orb', { uCenter: [eye.x, eye.y], uRadius: head.w * (0.05 + 0.07 * heat + 0.05 * firing),
          uPower: heat, uColor: eye === eyes[1] ? '#12cfff' : '#ff2fd0', uCore: '#ffffff' }, { blend: 'screen', glow: 1 });
      }
      if (charge < 1) {
        env.sparks({ mode: 2, origin: [mid[0], mid[1], 0, 0], motion: [head.w * 1.5 / u, 1.2, 0, 0], age: time, life: 0.55,
          count: 80, size: 3.2, color: '#c27aff', alpha: charge * (1 - smooth(span(t, 0.28, 0.34))) });
      }
      env.paint((g) => {
        const flare = pulse(t, 0.24, 0.33, 0.62);
        for (const eye of eyes) {
          fx().glow(g, eye.x, eye.y, w * 0.2 * flare, '#c27aff', flare * 0.85, 4 * u);
          fx().star(g, eye.x, eye.y, head.w * 0.2 * charge * (1 - smooth(span(t, 0.7, 0.8))), '#f3e0ff', 0.9, time * 2);
        }
        const glint = pulse(t, 0.78, 0.85, 0.96);
        fx().star(g, mid[0], mid[1], 90 * u * glint, '#e7d4ff', glint, t * 6);
      }, { blend: 'screen', glow: 0.8 });

      env.post.heat = 9 * u * firing;
      env.post.aberration = 0.012 * firing;
      env.post.vignette = [0.1, 0, 0.18, 0.55 * pulse(t, 0, 0.3, 0.9)];
      env.post.flash = [0.85, 0.7, 1, 0.55 * pulse(t, 0.27, 0.31, 0.42)];
      env.shake(13 * firing + 3 * charge * (1 - burn));
    },
    gone(env, data, s) {
      if (s > 2) return;
      const { head } = env;
      env.sparks({ mode: 1, origin: [head.cx - head.w, head.cy, head.cx + head.w, head.cy + head.h * 2], motion: [14, 90, 0, 0],
        age: s, life: 2, count: 50, size: 3, color: '#c27aff', alpha: 1 - s / 2 });
    },
  };

  // ---- Forged Mask: plates lock on, a ring of green fire climbs you, the mask goes last. ----
  MCM.effects.mask = {
    start: (env) => ({ face: { ...env.head } }),
    render(env, data, t) {
      const { w, h, u, head, time, box } = env;
      // Follow the face while it is there to follow.
      if (t < 0.5 && !head.guessed) data.face = { ...head };
      const face = data.face;
      const climb = easeInOut(span(t, 0.36, 0.8));
      const ringY = lerp(h * 1.04, face.forehead.y - face.h * 0.34, climb);
      const ringIn = backOut(span(t, 0.27, 0.42), 1.4);
      const ringOut = smooth(span(t, 0.84, 0.95));
      const radius = [Math.max(w * 0.17, (box.x1 - box.x0) * 0.66) * ringIn * (1 - ringOut), h * 0.085 * ringIn * (1 - ringOut)];
      const ring = { uCenter: [box.cx, ringY], uRadius: radius, uSweep: span(t, 0.27, 0.4), uHeight: 58 * u,
        uPower: span(t, 0.27, 0.31) * (1 - ringOut), uColorA: '#d9ff8a', uColorB: '#07a52e' };
      const green = smooth(span(t, 0.2, 0.4));

      env.stage(t, 0.36, 0.02);
      if (radius[0] > 1) env.effect('fire', { ...ring, uHalf: -1 }, { glow: 0.45 });
      if (t < 0.83) {
        const burning = t > 0.36;
        env.person({
          rim: ['#3dff6a', 0.7 * green * (1 - smooth(span(t, 0.7, 0.82))), 6 * u],
          tint: ['#57d977', 0.18 * green],
          dissolve: burning ? { amount: 0.4717, mode: 6, origin: [0, ringY, 0, 0], edge: '#7dff5a', width: 0.055 } : null,
        });
        if (burning) {
          env.dust({ progress: 0.4717, order: 6, origin: [0, ringY, 0, 0], mode: 3, color: '#46ff6e', param: [0, 190, 0, 0], glow: 0.35, cell: 7 });
        }
      }
      if (radius[0] > 1) env.effect('fire', { ...ring, uHalf: 1 }, { glow: 0.45 });

      env.paint((g) => {
        MCM.maskArt.draw(g, env, face, span(t, 0.01, 0.3), easeIn(span(t, 0.86, 0.98)), 1, 26 * u * smooth(span(t, 0.72, 0.86)));
      }, { glow: 0.22 });

      env.sparks({ mode: 1, origin: [box.cx - radius[0], ringY - 8 * u, box.cx + radius[0], ringY + radius[1]], motion: [18, 170, 0, 0],
        age: time, life: 0.9, count: 90, size: 3, color: '#8dff6a', alpha: span(t, 0.3, 0.4) * (1 - ringOut) });
      if (t > 0.85) {
        env.sparks({ mode: 0, origin: [face.cx, face.cy, 0, 0], motion: [720, 500, 0, 0], age: (t - 0.86) * 5, life: 0.7,
          count: 160, size: 4, color: '#6dff8a', alpha: 1 - span(t, 0.95, 1) });
        env.shock(face.cx, face.cy, span(t, 0.86, 1) * w * 0.6, 16 * u * (1 - span(t, 0.86, 1)));
      }
      env.post.vignette = [0, 0.09, 0.02, 0.6 * green * (1 - smooth(span(t, 0.82, 0.96)))];
      env.post.flash = [0.75, 1, 0.8, 0.45 * pulse(t, 0.34, 0.37, 0.46) + 0.5 * pulse(t, 0.84, 0.87, 0.93)];
      env.shake(5 * pulse(t, 0.3, 0.4, 0.8) + 9 * pulse(t, 0.84, 0.87, 0.94));
    },
    gone(env, data, s) {
      if (s > 1.8) return;
      const { u } = env;
      const f = data.face;
      env.sparks({ mode: 1, origin: [f.cx - f.w, f.cy, f.cx + f.w, f.cy + f.h * 2], motion: [20, 110, 0, 0], age: s, life: 1.8,
        count: 46, size: 3.2 * (u > 0 ? 1 : 0), color: '#5dff7a', alpha: 1 - s / 1.8 });
    },
  };

  // ---- Sorcerer Portal: a six-sided star gate unfolds and draws you through. ----
  function polygon(x, y, radius, turn, sides = 6) {
    const path = new Path2D();
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU + turn;
      path[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    }
    return path;
  }

  function gate(g, env, x, y, R, alpha) {
    if (R < 3 || alpha <= 0) return;
    const { u, time } = env;
    const turn = time * 0.25;
    const shape = polygon(x, y, R, turn);
    g.save();
    g.globalAlpha = alpha;
    const deep = g.createRadialGradient(x, y, 0, x, y, R);
    deep.addColorStop(0, '#03020e');
    deep.addColorStop(0.55, '#150f4a');
    deep.addColorStop(0.85, '#3a2aa8');
    deep.addColorStop(1, '#2fd6c8');
    g.fillStyle = deep;
    g.fill(shape);
    g.clip(shape);
    // Spiral arms and stars falling into it.
    for (let arm = 0; arm < 5; arm++) {
      const path = new Path2D();
      for (let i = 0; i <= 36; i++) {
        const k = i / 36;
        const a = (arm / 5) * TAU + k * 5.4 - time * 2.4;
        path[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R * (1 - k), y + Math.sin(a) * R * (1 - k));
      }
      fx().neon(g, path, 2 * u, '#1b8f99', '#5ff0e2', '#eafffd', alpha * 0.45);
    }
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const k = 1 - ((hash(i, 1) + time * 0.3 * (0.4 + hash(i, 2))) % 1);
      const a = hash(i, 3) * TAU + (1 - k) * 2.4;
      g.globalAlpha = alpha * k;
      g.beginPath();
      g.arc(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k, (0.6 + 2 * hash(i, 4) * k) * u, 0, TAU);
      g.fill();
    }
    g.restore();
    // The frame: counter-turning polygons and six floating keystones.
    fx().neon(g, shape, 8 * u, '#0f8f8c', '#38e0d0', '#eafffd', alpha);
    fx().neon(g, polygon(x, y, R * 1.15, -turn * 1.7), 2.6 * u, '#4b2fc0', '#a78bff', '#ffffff', alpha * 0.9);
    for (const side of [0, 1]) {
      fx().neon(g, polygon(x, y, R * 1.15, time * 0.5 + side * (TAU / 6) - TAU / 12, 3), 1.4 * u, '#3a2aa8', '#7d6bff', '#d9d2ff', alpha * 0.55);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + time * 0.6;
      const px = x + Math.cos(a) * R * 1.3;
      const py = y + Math.sin(a) * R * 1.3;
      const s = R * 0.075;
      const stone = new Path2D();
      stone.moveTo(px + Math.cos(a) * s * 1.7, py + Math.sin(a) * s * 1.7);
      stone.lineTo(px - Math.sin(a) * s * 0.7, py + Math.cos(a) * s * 0.7);
      stone.lineTo(px - Math.cos(a) * s * 1.1, py - Math.sin(a) * s * 1.1);
      stone.lineTo(px + Math.sin(a) * s * 0.7, py - Math.cos(a) * s * 0.7);
      stone.closePath();
      g.globalAlpha = alpha;
      g.fillStyle = '#2a1f6e';
      g.fill(stone);
      fx().neon(g, stone, 1.8 * u, '#1b8f99', '#5ff0e2', '#ffffff', alpha);
    }
  }

  MCM.effects.portal = {
    start(env, extra) {
      const { w, h, head } = env;
      const circle = extra.circle || { x: head.cx + (head.cx > w / 2 ? -1 : 1) * w * 0.24, y: head.cy + h * 0.1, r: h * 0.18 };
      const R = clamp(circle.r * 1.5, h * 0.23, h * 0.34);
      return { x: clamp(circle.x, R * 1.1, w - R * 1.1), y: clamp(circle.y, R * 1.1, h - R * 0.9), R };
    },
    render(env, data, t) {
      const { u, time } = env;
      const from = chest(env);
      const open = backOut(span(t, 0, 0.2), 1.5);
      const close = smooth(span(t, 0.8, 0.92));
      const R = data.R * open * (1 - close);
      const tug = smooth(span(t, 0.2, 0.44));
      const swallow = easeInOut(span(t, 0.44, 0.78));

      env.stage(t, 0.4);
      env.paint((g) => gate(g, env, data.x, data.y, R, span(t, 0, 0.05) * (1 - span(t, 0.9, 0.93))), { glow: 0.45 });
      if (swallow < 0.995) {
        const dx = data.x - from[0];
        const dy = data.y - from[1];
        const s = lerp(1, 0.02, swallow);
        env.person({
          pivot: from,
          dx: dx * (swallow + tug * 0.06),
          dy: dy * (swallow + tug * 0.06),
          sx: s * (1 - 0.25 * pulse(t, 0.44, 0.6, 0.78)),
          sy: s,
          rot: swallow * swallow * 4.5 * Math.sign(dx || 1),
          warp: { mode: 2, a: [(tug * 0.35 + swallow * 1.6) * Math.sign(dx || 1), env.h * 0.45, 0, 0], b: [from[0], from[1], 0, 0] },
          rim: ['#4ce8d8', 0.8 * tug, 6 * u],
          tint: ['#7d6bff', 0.5 * swallow],
        });
        env.dust({ progress: span(t, 0.46, 0.86) * 1.5, mode: 2, origin: [data.x, data.y, 0, 0], color: '#6fe8e0', glow: 0.25, cell: 7, round: 0.7 });
      }
      env.sparks({ mode: 3, origin: [data.x, data.y, Math.max(R, 0.01) * 1.06, Math.max(R, 0.01) * 1.06], motion: [26, 5.5, 0, 0],
        age: time, life: 1, count: 70, size: 3, stretch: 1.4, color: '#8fdfff', alpha: 0.85 * span(t, 0.02, 0.14) * (1 - close), glow: 0.6 });
      if (t > 0.86) {
        const p = span(t, 0.86, 1);
        env.shock(data.x, data.y, p * env.w * 0.75, 24 * u * (1 - p));
        env.sparks({ mode: 0, origin: [data.x, data.y, 0, 0], motion: [900, 260, 0, 0], age: p * 1.1, life: 0.9, count: 180,
          size: 3.4, color: '#7ff0e4', alpha: 1 - p });
      }
      env.post.aberration = 0.01 * pulse(t, 0.3, 0.65, 0.85);
      env.post.vignette = [0.03, 0, 0.12, 0.5 * pulse(t, 0, 0.3, 0.95)];
      env.post.flash = [0.7, 1, 0.97, 0.5 * pulse(t, 0.84, 0.87, 0.95)];
      env.shake(4 * pulse(t, 0.15, 0.55, 0.85));
    },
  };

  // ---- Telepath Fade: your mind ripples outward and you dissolve with it. ----
  MCM.effects.telepath = {
    start: () => ({}),
    render(env, data, t) {
      const { w, h, u, head, time } = env;
      const brow = [head.cx, lerp(head.forehead.y, head.eyeY, 0.45)];
      const focus = smooth(span(t, 0, 0.25));
      const split = pulse(t, 0.2, 0.5, 0.72);
      const fade = easeInOut(span(t, 0.46, 0.84));

      env.stage(t, 0.3, 0.06);
      env.effect('mist', { uCenter: brow, uRadius: h * (0.35 + 0.4 * t), uPower: 0.7 * pulse(t, 0.05, 0.5, 0.98), uColor: '#8b3dff' }, { glow: 0.5 });
      if (split > 0.02) {
        for (const side of [-1, 1]) {
          env.person({ dx: side * split * w * 0.11 + Math.sin(time * 3 + side) * 8 * u, dy: -split * 14 * u, scale: 1 + split * 0.05,
            alpha: split * 0.45 * (1 - fade), tint: [side < 0 ? '#3fd0ff' : '#ff3fc8', 0.75], warp: { mode: 1, a: [9 * u * split, 0.035 / u, 5 * side, 0] } });
        }
      }
      if (t < 0.86) {
        env.person({
          warp: { mode: 1, a: [(3 * focus + 16 * fade) * u, 0.045 / u, 9, 0] },
          rim: ['#c58bff', 0.85 * focus * (1 - fade), 8 * u],
          tint: ['#a060ff', 0.25 * focus + 0.3 * fade],
          split: 9 * u * split,
          dissolve: { amount: fade, mode: 3, origin: [brow[0], brow[1], 0, 0], edge: '#d9a6ff', width: 0.09 },
        });
        env.dust({ progress: span(t, 0.46, 0.94) * 1.66, mode: 3, order: 3, origin: [brow[0], brow[1], 0, 0], color: '#b06bff', param: [0, 170, 0, 0], glow: 0.3, cell: 8 });
      }
      for (let i = 0; i < 4; i++) {
        const p = (t * 3.2 - i * 0.24) % 1;
        const live = t * 3.2 - i * 0.24 > 0 && t < 0.86 ? 1 : 0;
        const r = p * w * 0.55;
        env.effect('ring', { uCenter: brow, uRadius: [Math.max(r, 1), Math.max(r, 1) * 0.92], uWidth: 3 * u,
          uPower: live * (1 - p) * focus * 0.75, uHalf: 0, uColor: '#b56bff' }, { blend: 'screen', glow: 0.7 });
        if (live) env.shock(brow[0], brow[1], r, 11 * u * (1 - p) * focus);
      }
      env.paint((g) => {
        const eye = pulse(t, 0.04, 0.3, 0.6);
        fx().glow(g, brow[0], brow[1], head.w * 0.5 * eye, '#c58bff', eye * 0.8);
        fx().star(g, brow[0], brow[1], head.w * 0.3 * eye, '#f0dcff', eye, time);
      }, { blend: 'screen', glow: 1 });
      env.post.saturation = 1 - 0.45 * pulse(t, 0.1, 0.5, 0.92);
      env.post.vignette = [0.08, 0, 0.16, 0.65 * pulse(t, 0, 0.35, 0.97)];
      env.post.aberration = 0.009 * split;
    },
  };

  // ---- Claw Slash: a beast spirit lends you its talons, and three cuts divide the screen. ----
  function talons(g, env, hand, side, out) {
    const { u, time } = env;
    if (out <= 0.02) return;
    g.save();
    g.translate(hand.x, hand.y);
    g.scale(out * u, out * u);
    fx().glow(g, 0, -40, 120, '#8b3dff', 0.35);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 46;
      const len = 156 - Math.abs(i - 1.5) * 30;
      const sway = Math.sin(time * 9 + i) * 4;
      // A broad root tapering to a needle point that hooks toward the middle of the screen.
      const hook = -side;
      const at = (dx, k) => [x + hook * dx, -26 - len * k];
      const tip = at(44 + sway, 1);
      const claw = new Path2D();
      claw.moveTo(...at(-18, 0));
      claw.quadraticCurveTo(...at(-20, 0.86), ...tip);
      claw.quadraticCurveTo(...at(6, 0.64), ...at(16, 0));
      claw.quadraticCurveTo(...at(0, -0.12), ...at(-18, 0));
      claw.closePath();
      const bone = g.createLinearGradient(x, -26, tip[0], tip[1]);
      bone.addColorStop(0, '#2a0a66');
      bone.addColorStop(0.45, '#6d28d9');
      bone.addColorStop(0.8, '#c4a1ff');
      bone.addColorStop(1, '#ffffff');
      g.globalAlpha = 0.95;
      g.fillStyle = bone;
      g.fill(claw);
      fx().neon(g, claw, 1.6, '#6a1fe0', '#c79bff', '#ffffff', 0.8);
      // A bright ridge along the back of the claw.
      const ridge = new Path2D();
      ridge.moveTo(...at(-9, 0.08));
      ridge.quadraticCurveTo(...at(-11, 0.78), ...at(30 + sway, 0.95));
      g.globalAlpha = 0.85;
      g.lineWidth = 3.2;
      g.strokeStyle = '#f1e7ff';
      g.stroke(ridge);
      fx().star(g, ...tip, 17, '#ffffff', 0.95, i);
    }
    g.restore();
  }

  MCM.effects.claws = {
    start(env) {
      const { w, h, u, head, box } = env;
      const hands = [...env.hands].sort((a, b) => a.center.x - b.center.x).slice(0, 2);
      const fists = hands.length === 2 ? hands.map((x) => ({ x: x.center.x, y: x.center.y }))
        : [{ x: box.cx - w * 0.2, y: h * 0.78 }, { x: box.cx + w * 0.2, y: h * 0.78 }];
      // Three parallel cuts, leaning like a real swipe.
      const a = -1.02;
      const n = [-Math.sin(a), Math.cos(a)];
      const c = n[0] * box.cx + n[1] * (head.chin.y + 10 * u);
      return { fists, dir: [Math.cos(a), Math.sin(a)], cuts: [-95, 0, 95].map((o) => [n[0], n[1], c + o * u]) };
    },
    render(env, data, t) {
      const { w, h, u, box, time } = env;
      const out = backOut(span(t, 0, 0.14), 2.4) * (1 - smooth(span(t, 0.42, 0.52)));
      const hits = [0.2, 0.3, 0.4];
      const apart = easeOut(span(t, 0.42, 0.66));
      const fall = easeIn(span(t, 0.62, 0.9));

      env.stage(t, 0.19, 0.005);
      if (t < 0.9) {
        env.person({
          cuts: data.cuts.map((line, i) => ({ line, shift: (i === 1 ? -1 : 1) * (easeOut(span(t, hits[i], hits[i] + 0.1)) * 9 + apart * 60 + fall * 150) * u })),
          dy: fall * h * 0.75,
          alpha: 1 - smooth(span(t, 0.72, 0.88)),
          rim: ['#b07cff', 0.7 * pulse(t, 0.05, 0.18, 0.5), 5 * u],
        });
      }
      env.paint((g) => {
        data.fists.forEach((f, i) => talons(g, env, f, i ? 1 : -1, out));
        data.cuts.forEach((line, i) => {
          const p = easeOut(span(t, hits[i] - 0.035, hits[i] + 0.035));
          if (p <= 0) return;
          const [nx, ny, c] = line;
          const along = [data.dir[0], data.dir[1]];
          const mid = box.cx * along[0] + (box.y0 + h) * 0.5 * along[1];
          const at = (k) => [nx * c + along[0] * (mid + k), ny * c + along[1] * (mid + k)];
          const a = at(-w * 0.62);
          const b = at(-w * 0.62 + w * 1.24 * p);
          const flashP = 1 - span(t, hits[i], hits[i] + 0.1);
          const linger = 1 - smooth(span(t, 0.6, 0.86));
          // Gouge left in the air.
          const gouge = new Path2D();
          gouge.moveTo(a[0], a[1]);
          gouge.quadraticCurveTo((a[0] + b[0]) / 2 + nx * 9 * u, (a[1] + b[1]) / 2 + ny * 9 * u, b[0], b[1]);
          gouge.quadraticCurveTo((a[0] + b[0]) / 2 - nx * 9 * u, (a[1] + b[1]) / 2 - ny * 9 * u, a[0], a[1]);
          g.save();
          g.globalAlpha = linger * 0.95;
          g.fillStyle = '#17062e';
          g.fill(gouge);
          g.lineWidth = 2.6 * u;
          g.strokeStyle = '#e9d5ff';
          g.stroke(gouge);
          g.restore();
          if (flashP > 0) {
            const streak = new Path2D();
            streak.moveTo(...a);
            streak.lineTo(...b);
            fx().neon(g, streak, 11 * u * flashP, '#8b3dff', '#d8b4fe', '#ffffff', flashP);
            fx().star(g, ...b, 80 * u * flashP, '#ffffff', flashP, time * 8);
          }
        });
      }, { glow: 0.45 });
      data.cuts.forEach(([nx, ny, c], i) => {
        const age = (t - hits[i]) * 3.4;
        if (age < 0 || age > 0.8) return;
        const x = box.cx;
        const y = (c - nx * x) / ny;
        env.sparks({ mode: 0, origin: [x, y, 0, 0], motion: [1000, 1100, 0, 0], age, life: 0.7, count: 90, size: 2.6, seed: i,
          color: '#d8b4fe', alpha: 1 });
      });
      let hit = 0;
      for (const k of hits) hit = Math.max(hit, pulse(t, k - 0.01, k + 0.008, k + 0.075));
      env.post.flash = [1, 1, 1, 0.3 * hit];
      env.post.contrast = 1 + 0.25 * hit;
      env.post.aberration = 0.016 * hit;
      env.post.vignette = [0, 0, 0, 0.45 * pulse(t, 0.02, 0.3, 0.85)];
      env.shake(20 * hit);
    },
    gone(env, data, s) {
      if (s > 1.2) return;
      env.paint((g) => fx().smoke(g, env.box.cx, env.h * 1.0, env.h * 0.22, 0.45 + s * 0.45, '#b9bfc8', 4, 0.5 * (1 - s / 1.2)));
    },
  };

  // ---- Rainbow Bridge: a column of light comes down and takes you up. ----
  function runeCircle(g, env, cx, cy, rx, ry, spin, alpha, front) {
    if (alpha <= 0.003 || rx < 2) return;
    const { u } = env;
    g.save();
    g.beginPath();
    g.rect(0, front ? cy : 0, env.w, front ? env.h - cy : cy);
    g.clip();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    const path = new Path2D();
    for (const k of [1, 0.86, 0.5]) {
      path.moveTo(rx * k, 0);
      path.arc(0, 0, rx * k, 0, TAU);
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + spin;
      const at = (r, d = 0) => [Math.cos(a + d) * rx * r, Math.sin(a + d) * rx * r];
      path.moveTo(...at(0.88));
      path.lineTo(...at(0.98, (hash(i, 2) - 0.5) * 0.12));
      path.moveTo(...at(0.9, 0.08));
      path.lineTo(...at(0.96, hash(i, 3) * 0.14));
      if (i % 4 === 0) {
        path.moveTo(...at(0.5));
        path.lineTo(...at(0.86));
      }
    }
    for (let i = 0; i <= 3; i++) {
      const a = (i * TAU) / 3 - spin * 1.6;
      path[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * 0.5, Math.sin(a) * rx * 0.5);
    }
    g.globalAlpha = alpha;
    const rainbow = g.createConicGradient(spin * 2, 0, 0);
    ['#ff4d4d', '#ffb340', '#ffe95c', '#57e389', '#49c6ff', '#a46bff', '#ff4d4d'].forEach((c, i) => rainbow.addColorStop(i / 6, c));
    g.strokeStyle = rainbow;
    g.lineWidth = 9 * u;
    g.globalAlpha = alpha * 0.45;
    g.stroke(path);
    g.lineWidth = 2.6 * u;
    g.globalAlpha = alpha;
    g.stroke(path);
    g.restore();
  }

  MCM.effects.bifrost = {
    start: (env) => ({ x: env.box.cx, width: Math.max(env.w * 0.13, (env.box.x1 - env.box.x0) * 0.44) }),
    render(env, data, t) {
      const { w, h, u, time } = env;
      const floor = h * 0.93;
      const circle = backOut(span(t, 0.02, 0.2), 1.3);
      const slam = easeIn(span(t, 0.2, 0.3));
      const thin = smooth(span(t, 0.78, 0.92));
      const width = data.width * (0.2 + 0.8 * slam) * (1 - thin);
      const lift = easeIn(span(t, 0.5, 0.78));
      const rx = data.width * 1.55 * circle;
      const circleAlpha = span(t, 0.02, 0.1) * (1 - smooth(span(t, 0.86, 1)));
      const beamOn = span(t, 0.2, 0.22) * (1 - span(t, 0.9, 0.93));

      env.stage(t, 0.42);
      env.paint((g) => runeCircle(g, env, data.x, floor, rx, rx * 0.2, time * 0.9, circleAlpha, false), { glow: 0.9 });
      env.effect('column', { uX: data.x, uWidth: width * 1.1, uTop: -h, uBottom: lerp(0, floor, slam), uPower: beamOn * 0.96,
        uRainbow: 1, uColor: '#ffffff' }, { glow: 0.22 });
      if (lift < 1) {
        env.person({
          pivot: [data.x, floor],
          dy: -lift * h * 1.5,
          sx: 1 - 0.55 * lift,
          sy: 1 + 1.3 * lift,
          rim: ['#ffffff', 0.5 * smooth(span(t, 0.24, 0.45)), 6 * u],
          glow: 0.35,
          tint: ['#bfe9ff', 0.3 * smooth(span(t, 0.36, 0.6))],
          split: 14 * u * pulse(t, 0.4, 0.65, 0.8),
          dissolve: { amount: smooth(span(t, 0.62, 0.78)), mode: 1, edge: '#ffffff', width: 0.12 },
        });
        env.dust({ progress: span(t, 0.46, 0.92) * 1.6, mode: 3, order: 1, color: '#7fd4ff', param: [0, 560, 0, 0], glow: 0.25, cell: 8 });
      }
      // A thinner veil of light in front of you.
      env.effect('column', { uX: data.x, uWidth: width * 0.8, uTop: -h, uBottom: lerp(0, floor, slam), uPower: beamOn * 0.17,
        uRainbow: 1, uColor: '#ffffff' }, { blend: 'screen', glow: 0.1 });
      env.paint((g) => {
        runeCircle(g, env, data.x, floor, rx, rx * 0.2, time * 0.9, circleAlpha, true);
        const sky = pulse(t, 0.08, 0.22, 0.45);
        fx().glow(g, data.x, 0, w * 0.34 * sky, '#cfefff', sky, h * 0.2 * sky);
        const tip = pulse(t, 0.76, 0.82, 0.96);
        fx().star(g, data.x, h * 0.06, 100 * u * tip, '#ffffff', tip, t * 3);
      }, { glow: 0.8 });
      env.sparks({ mode: 1, origin: [data.x - width, floor - 20 * u, data.x + width, floor], motion: [10, 420, 0, 0], age: time,
        life: 1.1, count: 130, size: 3.4, stretch: 2.4, color: '#c9f0ff', alpha: beamOn * (1 - thin) });
      if (t > 0.29 && t < 0.5) env.shock(data.x, floor, span(t, 0.29, 0.5) * w * 0.6, 20 * u * (1 - span(t, 0.29, 0.5)));
      env.post.flash = [0.92, 0.97, 1, 0.45 * pulse(t, 0.26, 0.3, 0.42) + 0.22 * pulse(t, 0.76, 0.8, 0.9)];
      env.post.brightness = 1 - 0.22 * pulse(t, 0.03, 0.18, 0.3);
      env.post.aberration = 0.008 * pulse(t, 0.28, 0.6, 0.85);
      env.shake(16 * pulse(t, 0.27, 0.31, 0.55) + 4 * beamOn * (1 - thin));
    },
    gone(env, data, s) {
      if (s > 2.2) return;
      const { h, time } = env;
      const floor = h * 0.93;
      env.paint((g) => runeCircle(g, env, data.x, floor, data.width * 1.55, data.width * 0.31, time * 0.2, 0.55 * (1 - s / 2.2), true));
      env.sparks({ mode: 1, origin: [data.x - data.width, floor - 8, data.x + data.width, floor], motion: [12, 70, 0, 0], age: s,
        life: 2.2, count: 40, size: 2.8, color: '#a8dcff', alpha: 1 - s / 2.2 });
    },
  };

  // ---- Ash Snap: you turn to ash grain by grain, and the ash takes wing as ember moths. ----
  function moths(g, env, data, age, alpha) {
    const { w, h, u, box, time } = env;
    for (let i = 0; i < 16; i++) {
      const a = age - hash(i, 1) * 0.45;
      if (a <= 0) continue;
      const x = lerp(box.x0, box.x1, hash(i, 2)) + data.dir * a * w * (0.14 + hash(i, 3) * 0.22) + Math.sin(a * 7 + i) * 26 * u;
      const y = lerp(box.y0, h, hash(i, 4) * 0.8) - a * h * (0.2 + hash(i, 5) * 0.34) + Math.cos(a * 9 + i) * 14 * u;
      const size = (19 + hash(i, 6) * 21) * u;
      const flap = 0.5 + 0.5 * Math.abs(Math.sin(time * 14 + i * 2));
      g.save();
      g.translate(x, y);
      g.rotate(data.dir * 0.5 + Math.sin(a * 5 + i) * 0.35);
      g.globalAlpha = alpha * clamp(a * 6);
      fx().glow(g, 0, 0, size * 1.6, '#ff7a2a', 0.4 * alpha);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side * flap, 1);
        g.globalAlpha = alpha * clamp(a * 6);
        g.beginPath();
        g.moveTo(0, -size * 0.15);
        g.bezierCurveTo(size * 0.5, -size * 1.1, size * 1.35, -size * 0.75, size * 1.05, -size * 0.05);
        g.bezierCurveTo(size * 1.0, size * 0.55, size * 0.4, size * 0.75, 0, size * 0.2);
        const wingFill = g.createRadialGradient(0, 0, 0, 0, 0, size * 1.3);
        wingFill.addColorStop(0, '#ffe0a8');
        wingFill.addColorStop(0.45, '#d8641f');
        wingFill.addColorStop(1, '#2c1712');
        g.fillStyle = wingFill;
        g.fill();
        g.lineWidth = 1.4 * u;
        g.strokeStyle = '#ff9a45';
        g.stroke();
        g.restore();
      }
      g.fillStyle = '#ffd09a';
      g.beginPath();
      g.ellipse(0, 0, size * 0.1, size * 0.42, 0, 0, TAU);
      g.fill();
      g.strokeStyle = '#ffb066';
      g.lineWidth = 1.2 * u;
      g.beginPath();
      for (const side of [-1, 1]) {
        g.moveTo(0, -size * 0.35);
        g.quadraticCurveTo(side * size * 0.12, -size * 0.75, side * size * 0.42, -size * 0.92);
      }
      g.stroke();
      g.restore();
    }
  }

  MCM.effects.snap = {
    start(env, extra) {
      const at = extra.anchor || env.hands[0]?.center || { x: env.box.x1, y: env.h * 0.65 };
      return { at, dir: at.x < env.box.cx ? 1 : -1, frozen: false };
    },
    render(env, data, t) {
      const { w, h, u } = env;
      const q = span(t, 0.16, 0.92) * 1.66;
      const origin = [env.box.cx, (env.box.y0 + h) / 2, data.dir * 0.93, -0.37];

      if (t >= 0.09 && !data.frozen) {
        env.freeze('snap');
        data.frozen = true;
      }
      if (env.stage(t, 0.11, 0.03)) {
        env.person({ source: 'snap', dissolve: { amount: clamp(q), mode: 4, origin, edge: '#c98a52', width: 0.045 }, refine: false });
        env.dust({ source: 'snap', progress: q, mode: 0, order: 4, origin, param: [data.dir * 340, 170, 0, 0], cell: 3.6, size: 1.15 });
        env.sparks({ mode: 1, origin: [env.box.x0, env.box.y0, env.box.x1, h], motion: [data.dir * 60, 50, 0, 0], age: t * 4.6, life: 1.6,
          count: 70, size: 2.2, color: '#ffb36b', alpha: pulse(t, 0.18, 0.55, 0.95) });
      }
      env.paint((g) => moths(g, env, data, (t - 0.24) * 1.9, 1 - smooth(span(t, 0.8, 0.97))), { glow: 0.3 });
      env.paint((g) => {
        const p = pulse(t, 0, 0.05, 0.22);
        fx().star(g, data.at.x, data.at.y, 120 * u * p, '#fff0d8', p, t * 9);
        fx().glow(g, data.at.x, data.at.y, 90 * u * p, '#ffc27a', p);
      }, { blend: 'screen', glow: 1 });
      const ring = span(t, 0.03, 0.3);
      if (ring > 0 && ring < 1) env.shock(data.at.x, data.at.y, ring * w * 0.8, 26 * u * (1 - ring));
      env.post.saturation = 1 - 0.75 * pulse(t, 0.04, 0.22, 0.96);
      env.post.contrast = 1 + 0.12 * pulse(t, 0.04, 0.22, 0.96);
      env.post.vignette = [0.12, 0.07, 0.02, 0.6 * pulse(t, 0.02, 0.4, 0.98)];
      env.post.grain = 0.09 * pulse(t, 0.04, 0.4, 0.96);
      env.post.flash = [1, 0.93, 0.8, 0.55 * pulse(t, 0.01, 0.035, 0.12)];
    },
    gone(env, data, s) {
      if (s > 2.4) return;
      const { h, box } = env;
      env.sparks({ mode: 1, origin: [box.x0, box.y0 + h * 0.2, box.x1, h], motion: [data.dir * 90, 40, 0, 0], age: s, life: 2.4,
        count: 60, size: 2, color: '#b8a48e', alpha: 0.8 * (1 - s / 2.4), blend: 'over', glow: 0 });
    },
  };

  // ---- Gold Rings: rings orbit you, tighten, and fold you into a point of light. ----
  function goldRing(g, env, ring, front, alpha) {
    if (alpha <= 0.003 || ring.rx < 3) return;
    const { u, time } = env;
    g.save();
    g.translate(ring.x, ring.y);
    g.rotate(ring.tilt);
    const [from, to] = front ? [0, Math.PI] : [Math.PI, TAU];
    const path = new Path2D();
    path.ellipse(0, 0, ring.rx, Math.max(1, ring.ry), 0, from, to);
    fx().neon(g, path, (front ? 7 : 5) * u, '#b86a00', '#ffcc33', '#fff6cf', alpha * (front ? 1 : 0.8));
    const inner = new Path2D();
    inner.ellipse(0, 0, ring.rx * 0.93, Math.max(1, ring.ry * 0.93), 0, from, to);
    g.globalAlpha = alpha * 0.8;
    g.strokeStyle = '#ffdf7a';
    g.lineWidth = 1.6 * u;
    g.stroke(inner);
    // Etched marks that travel around the band.
    for (let i = 0; i < 40; i++) {
      const a = ((i / 40) * TAU + time * ring.spin) % TAU;
      const th = a < 0 ? a + TAU : a;
      if (th < from || th > to) continue;
      const c = Math.cos(th);
      const s = Math.sin(th);
      g.beginPath();
      g.moveTo(c * ring.rx * 0.935, s * ring.ry * 0.935);
      g.lineTo(c * ring.rx * (i % 5 ? 0.975 : 0.999), s * ring.ry * (i % 5 ? 0.975 : 0.999));
      g.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const a = (time * ring.spin * 2.4 + (k * TAU) / 3) % TAU;
      const th = a < 0 ? a + TAU : a;
      if (th >= from && th <= to) fx().star(g, Math.cos(th) * ring.rx, Math.sin(th) * ring.ry, 17 * u, '#fff1b8', alpha, th);
    }
    g.restore();
  }

  MCM.effects.rings = {
    start: () => ({}),
    render(env, data, t) {
      const { w, h, u, box, head, time } = env;
      const centre = [box.cx, lerp(head.chin.y, h, 0.28)];
      const tighten = easeInOut(span(t, 0.56, 0.78));
      const squash = easeIn(span(t, 0.62, 0.8));
      const burst = span(t, 0.8, 1);
      const reach = Math.max(w * 0.2, (box.x1 - box.x0) * 0.66);
      const rings = [0, 1, 2].map((i) => {
        const grow = backOut(span(t, 0.02 + i * 0.07, 0.24 + i * 0.07), 2);
        const radius = reach * (1 - i * 0.05) * grow * lerp(1, 0.14, tighten) * (1 + easeOut(burst) * 5);
        const tilt = [-0.3, 0.28, 0.02][i] + Math.sin(time * (1.1 + i * 0.3) + i) * 0.12;
        return {
          x: centre[0], y: lerp(centre[1] + (i - 1) * h * 0.14, centre[1] - h * 0.12, tighten), tilt: tilt * (1 - tighten * 0.7),
          rx: radius, ry: radius * (0.24 + 0.06 * Math.sin(time * 1.7 + i * 2)), spin: (i % 2 ? -1 : 1) * (0.7 + tighten * 4),
        };
      });
      const alpha = 1 - smooth(span(t, 0.82, 0.97));

      env.stage(t, 0.56);
      env.paint((g) => rings.forEach((r) => goldRing(g, env, r, false, alpha)), { glow: 0.85 });
      if (squash < 1) {
        env.person({
          pivot: [centre[0], centre[1] - h * 0.12],
          sx: 1 - squash * 0.985,
          sy: 1 + 0.25 * pulse(t, 0.62, 0.74, 0.8) - squash * squash * 0.985,
          rim: ['#ffd24d', 0.95 * smooth(span(t, 0.1, 0.4)), 8 * u],
          tint: ['#ffcc55', 0.12 * smooth(span(t, 0.1, 0.4)) + 0.85 * squash],
        });
        env.dust({ progress: span(t, 0.62, 0.92) * 1.5, mode: 2, origin: [centre[0], centre[1] - h * 0.12, 0, 0], color: '#ffd45c', glow: 0.25, cell: 8, round: 0.8 });
      }
      env.paint((g) => {
        rings.forEach((r) => goldRing(g, env, r, true, alpha));
        const core = pulse(t, 0.7, 0.8, 0.93);
        fx().glow(g, centre[0], centre[1] - h * 0.12, w * 0.16 * core, '#ffd45c', core);
        fx().star(g, centre[0], centre[1] - h * 0.12, 220 * u * core, '#fff3c4', core, t * 5);
      }, { glow: 0.85 });
      env.sparks({ mode: 3, origin: [centre[0], centre[1], reach * lerp(1, 0.2, tighten), h * 0.28], motion: [40, 2.6, 0, 0], age: time,
        life: 1, count: 90, size: 2.6, color: '#ffcf4a', alpha: pulse(t, 0.08, 0.5, 0.82) });
      if (burst > 0) {
        env.shock(centre[0], centre[1] - h * 0.12, burst * w * 0.8, 22 * u * (1 - burst));
        env.sparks({ mode: 0, origin: [centre[0], centre[1] - h * 0.12, 0, 0], motion: [1000, 380, 0, 0], age: burst * 1.2, life: 1,
          count: 220, size: 3.2, color: '#ffd45c', alpha: 1 - burst });
      }
      env.post.vignette = [0.1, 0.05, 0, 0.55 * pulse(t, 0.02, 0.45, 0.96)];
      env.post.flash = [1, 0.9, 0.55, 0.4 * pulse(t, 0.77, 0.8, 0.9)];
      env.shake(8 * pulse(t, 0.76, 0.81, 0.9));
    },
  };
})();
