// The Anime segment: ten original moves in the spirit of the genre (wings,
// blooms, storm steps, seals, stopped clocks). The names, shapes and colours are
// this project's own; nothing is taken from any show.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const { TAU, clamp, lerp, span, smooth, easeOut, easeIn, easeInOut, backOut, spring, pulse, hash } = MCM;
  const fx = () => MCM.fx;

  const chest = (env) => ({ x: env.box.cx, y: Math.min(env.h * 0.84, env.head.chin.y + env.head.h * 0.7) });
  const widthOf = (env) => env.box.x1 - env.box.x0;

  // Snapshot the person once, so later frames can tear them apart.
  function still(env, data, t, at, name) {
    if (t >= at && !data.frozen) {
      env.freeze(name);
      data.frozen = true;
    }
    return data.frozen && t >= at ? name : undefined;
  }

  // ---- Phoenix Rise: ember wings unfold behind you, beat once, and carry you off. ----
  function feather(g, length, width, from, to) {
    const path = new Path2D();
    path.moveTo(0, 0);
    path.quadraticCurveTo(length * 0.34, -width, length, -width * 0.08);
    path.quadraticCurveTo(length * 0.56, width * 0.8, 0, width * 0.28);
    path.closePath();
    const fill = g.createLinearGradient(0, 0, length, 0);
    fill.addColorStop(0, from);
    fill.addColorStop(1, to);
    g.fillStyle = fill;
    g.fill(path);
    g.beginPath();
    g.moveTo(length * 0.05, 0);
    g.quadraticCurveTo(length * 0.5, -width * 0.24, length * 0.93, -width * 0.1);
    g.strokeStyle = 'rgba(255,232,206,0.7)';
    g.lineWidth = Math.max(1, width * 0.07);
    g.stroke();
  }

  const WING_ROWS = [
    { count: 13, length: 0.36, width: 0.064, from: '#4a0626', to: '#ff3b30', drop: 0 },
    { count: 12, length: 0.24, width: 0.062, from: '#8c0f38', to: '#ff7a45', drop: 0.006 },
    { count: 11, length: 0.14, width: 0.052, from: '#c92a3c', to: '#ffd2a0', drop: 0.01 },
  ];

  function wing(g, env, x, y, side, open, beat, alpha) {
    const { w, h, time } = env;
    const reach = w * 0.36 * (0.3 + 0.7 * open);
    g.save();
    g.translate(x, y);
    g.scale(side, 1);
    g.rotate(-0.1 - beat * 0.24);
    g.globalAlpha = alpha;
    const edge = (k) => ({ x: reach * k, y: -h * (0.36 * Math.sin(k * Math.PI * 0.66) + 0.05 * k) * open });
    for (const row of WING_ROWS) {
      for (let i = row.count - 1; i >= 0; i--) {
        const k = (i + 0.4) / row.count;
        const p = edge(k);
        // Feathers hang near the shoulder and sweep outward toward the tip.
        const angle = (Math.PI / 2) * (1 - k * 0.86) + Math.sin(time * 5 + i * 0.7) * 0.03 + beat * 0.2 * k;
        g.save();
        g.translate(p.x, p.y + h * row.drop);
        g.rotate(angle * (0.35 + 0.65 * open) + (1 - open) * 0.9);
        feather(g, h * row.length * (0.6 + 0.6 * Math.sin(Math.min(1, k * 0.9 + 0.15) * Math.PI * 0.62)), h * row.width, row.from, row.to);
        g.restore();
      }
    }
    // The bright leading edge that holds the feathers together.
    const arm = new Path2D();
    arm.moveTo(0, 0);
    for (let n = 1; n <= 20; n++) {
      const p = edge((n / 20) * 0.95);
      arm.lineTo(p.x, p.y);
    }
    fx().neon(g, arm, h * 0.011, '#ff5a2a', '#ffb070', '#fff3e0', alpha);
    g.restore();
  }

  // Loose feathers drifting down, each a pure function of its own age.
  function plumes(g, env, x, age, count, alpha) {
    const { w, h, u } = env;
    for (let i = 0; i < count; i++) {
      const a = age - hash(i, 1) * 0.5;
      if (a <= 0) continue;
      const px = x + (hash(i, 2) - 0.5) * w * 0.85 + Math.sin(a * 2.4 + i) * 46 * u;
      const py = h * (-0.05 + hash(i, 3) * 0.55) + a * h * (0.2 + hash(i, 4) * 0.22);
      g.save();
      g.translate(px, py);
      g.rotate(Math.sin(a * 2.4 + i) * 0.9 + (i % 2 ? Math.PI : 0));
      g.globalAlpha = alpha;
      feather(g, (42 + hash(i, 5) * 40) * u, 10 * u, i % 3 ? '#a8143a' : '#e0432f', '#ffc089');
      g.restore();
    }
  }

  MCM.effects.phoenix = {
    start: (env) => ({ x: env.box.cx, y: clamp(env.head.chin.y + env.head.h * 0.42, env.h * 0.4, env.h * 0.75) }),
    render(env, data, t) {
      const { w, h, u, time, box } = env;
      const { x, y } = data;
      const floor = h * 0.95;
      const charge = smooth(span(t, 0.02, 0.28));
      const open = backOut(span(t, 0.26, 0.46), 1.1);
      const beat = pulse(t, 0.46, 0.56, 0.63) - 1.15 * pulse(t, 0.58, 0.66, 0.76);
      const lift = easeIn(span(t, 0.64, 0.86));
      const rise = -lift * h * 1.35;
      const fade = 1 - smooth(span(t, 0.8, 0.9));

      env.stage(t, 0.2, 0.05);
      env.effect('mist', { uCenter: [x, floor], uRadius: h * 0.8, uPower: 0.65 * charge * fade, uColor: '#7a0d2b' });
      env.paint((g) => {
        for (const side of [-1, 1]) wing(g, env, x + side * widthOf(env) * 0.1, y + rise, side, clamp(open, 0, 1.15), beat, span(t, 0.26, 0.31) * fade);
      }, { glow: 0.24 });
      env.effect('aura', { uColorA: '#ff8a3c', uColorB: '#a3103c', uHeight: (30 + 70 * charge) * u, uShift: [0, rise], uPower: 0.8 * charge * fade * (1 - smooth(span(t, 0.7, 0.82))) },
        { glow: 0.12 });
      if (t < 0.87) {
        env.person({
          pivot: [x, h],
          dy: rise,
          sx: 1 - 0.18 * lift,
          sy: 1 + 0.16 * lift,
          rim: ['#ff8a4a', charge * fade, (4 + 3 * charge) * u],
          tint: ['#ff6a3a', 0.1 * charge + 0.22 * lift],
          dissolve: { amount: span(t, 0.72, 0.86), mode: 1, edge: '#ff9a5c', width: 0.05 },
          glow: 0.22,
        });
      }
      env.dust({ progress: span(t, 0.72, 0.92) * 1.5, mode: 4, order: 1, origin: [x, y + rise, 0, 0], color: '#ff5a2a', param: [170, -160, 0, 0], cell: 11, size: 0.85, round: 1, glow: 0.14 });
      for (const [at, strength] of [[0.3, 0.8], [0.645, 1.25]]) {
        const p = span(t, at, at + 0.18);
        if (p <= 0 || p >= 1) continue;
        env.effect('ring', { uCenter: [x, floor], uRadius: [p * w * 0.7 + 1, p * w * 0.13 + 1], uWidth: 7 * u * (1 - p), uPower: 1 - p, uHalf: 0,
          uColor: '#ff9a5c' }, { blend: 'screen', glow: 0.6 });
        env.shock(x, y, p * w * 0.8, 20 * u * (1 - p) * strength);
      }
      env.sparks({ mode: 1, origin: [x - widthOf(env) * 0.75, floor - h * 0.1, x + widthOf(env) * 0.75, floor], motion: [24, 250, 0, 0], age: time,
        life: 1.3, count: 150, size: 3.4, stretch: 1.8, color: '#ff8a3a', alpha: charge * fade });
      env.paint((g) => {
        plumes(g, env, x, (t - 0.66) * 4.6, 34, smooth(span(t, 0.66, 0.7)) * (1 - smooth(span(t, 0.88, 0.99))));
        const ping = pulse(t, 0.84, 0.88, 0.95);
        fx().star(g, x, h * 0.05, 100 * u * ping, '#ffe0b8', ping, time * 4);
      }, { glow: 0.2 });
      env.post.flash = [1, 0.72, 0.5, 0.24 * pulse(t, 0.28, 0.31, 0.4)];
      env.post.vignette = [0.14, 0, 0.04, 0.62 * charge * fade];
      env.post.heat = 2 * u * charge * fade;
      env.post.aberration = 0.006 * pulse(t, 0.6, 0.66, 0.84);
      env.shake(3 * charge * (1 - lift) + 12 * pulse(t, 0.29, 0.31, 0.42) + 18 * pulse(t, 0.63, 0.66, 0.82));
    },
    gone(env, data, s) {
      if (s > 2.4) return;
      env.paint((g) => plumes(g, env, data.x, 1.5 + s, 22, 0.8 * (1 - s / 2.4)));
    },
  };

  // ---- Lotus Bloom: a flower of light rises, closes into a bud around you, and floats away. ----
  function petal(g, bx, by, angle, length, width, front) {
    g.save();
    g.translate(bx, by);
    g.rotate(angle);
    const path = new Path2D();
    path.moveTo(0, 0);
    path.bezierCurveTo(-width * 0.8, -length * 0.16, -width * 0.62, -length * 0.72, 0, -length);
    path.bezierCurveTo(width * 0.62, -length * 0.72, width * 0.8, -length * 0.16, 0, 0);
    const fill = g.createLinearGradient(0, 0, 0, -length);
    fill.addColorStop(0, front ? '#fff6e8' : '#ffdbe9');
    fill.addColorStop(0.55, front ? '#ffb1d0' : '#ec74aa');
    fill.addColorStop(1, front ? '#de3b86' : '#a51f62');
    g.fillStyle = fill;
    g.fill(path);
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(255,238,246,0.95)';
    g.stroke(path);
    g.lineWidth = 1.4;
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    for (const s of [-0.55, -0.18, 0.18, 0.55]) {
      g.beginPath();
      g.moveTo(0, -length * 0.03);
      g.quadraticCurveTo(s * width * 0.85, -length * 0.45, s * width * 0.16, -length * (0.9 - Math.abs(s) * 0.2));
      g.stroke();
    }
    g.restore();
  }

  function lotus(g, env, data, t, front) {
    const { h } = env;
    const close = easeInOut(span(t, 0.46, 0.66));
    const shrink = easeIn(span(t, 0.73, 0.87));
    const k = 1 - shrink * 0.97;
    const petals = front ? [-2, 2, -1, 1, 0] : [-4, 4, -3, 3, -2, 2, -1, 1, 0];
    g.save();
    // The whole bud gathers itself and drifts upward.
    g.translate(data.x, lerp(h * 0.6, h * 0.16, shrink));
    g.scale(k, k);
    g.translate(-data.x, -h * 0.6);
    petals.forEach((n, i) => {
      const born = backOut(span(t, 0.12 + i * 0.014, 0.34 + i * 0.014), 1.15);
      if (born <= 0) return;
      const openAngle = front ? n * 0.66 + Math.sign(n) * 0.12 : n * 0.34;
      const shutAngle = front ? n * 0.13 : n * 0.085;
      const angle = lerp(openAngle, shutAngle, close);
      const length = front ? h * lerp(n === 0 ? 0.24 : 0.42, 1.02 - Math.abs(n) * 0.05, close) : h * lerp(0.7 - Math.abs(n) * 0.03, 1.12 - Math.abs(n) * 0.05, close);
      petal(g, data.x + n * h * 0.035 * (1 - close), h * 1.04, angle, length * born, h * (front ? 0.3 : 0.24) * born, front);
    });
    g.restore();
  }

  function fallingPetals(g, env, x, age, count, alpha) {
    const { w, h, u } = env;
    for (let i = 0; i < count; i++) {
      const a = age - hash(i, 1) * 0.35;
      if (a <= 0) continue;
      const px = x + (hash(i, 2) - 0.5) * w * 0.7 + Math.sin(a * 3 + i) * 40 * u;
      const py = h * (0.05 + hash(i, 3) * 0.3) + a * h * (0.24 + hash(i, 4) * 0.3);
      g.save();
      g.translate(px, py);
      g.rotate(a * 2.2 + i);
      g.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(a * 4 + i)));
      g.globalAlpha = alpha;
      petal(g, 0, 0, 0, (20 + hash(i, 5) * 22) * u, 17 * u, i % 2 === 0);
      g.restore();
    }
  }

  MCM.effects.lotus = {
    start: (env) => ({ x: env.box.cx }),
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x } = data;
      const calm = smooth(span(t, 0, 0.2));
      const close = smooth(span(t, 0.46, 0.66));
      const clear = 1 - smooth(span(t, 0.86, 0.97));
      const alive = 1 - span(t, 0.855, 0.875);

      env.stage(t, 0.1, 0.02);
      env.effect('mist', { uCenter: [x, h * 0.72], uRadius: h * 0.85, uPower: 0.6 * calm * clear, uColor: '#a0245f' });
      // Ripples on the unseen water.
      env.paint((g) => {
        for (let i = 0; i < 4; i++) {
          const p = (span(t, 0.02, 0.8) * 3 + i / 4) % 1;
          const path = new Path2D();
          path.ellipse(x, h * 0.93, p * w * 0.46 + 4, p * h * 0.085 + 1, 0, 0, TAU);
          fx().neon(g, path, 1.6 * u, '#2bbf9b', '#8ff0d2', '#ffffff', (1 - p) * calm * clear * 0.8);
        }
      }, { glow: 0.4 });
      if (alive > 0) env.paint((g) => lotus(g, env, data, t, false), { glow: 0.16, alpha: alive });
      if (t < 0.7) {
        env.person({
          rim: ['#ff9fc8', calm * (1 - close), 6 * u],
          tint: ['#ffc4dc', 0.18 * calm + 0.4 * close],
          alpha: 1 - span(t, 0.64, 0.69),
          glow: 0.3,
        });
      }
      if (alive > 0) env.paint((g) => lotus(g, env, data, t, true), { glow: 0.12, alpha: alive });
      env.sparks({ mode: 1, origin: [x - w * 0.3, h * 0.4, x + w * 0.3, h], motion: [26, 70, 0, 0], age: time, life: 2, count: 110, size: 3,
        color: '#ffd9e8', alpha: calm * clear });
      env.paint((g) => {
        const up = easeIn(span(t, 0.73, 0.87));
        const by = lerp(h * 0.6, h * 0.16, up);
        const glint = pulse(t, 0.8, 0.875, 0.97);
        fx().glow(g, x, by, h * 0.35 * glint, '#ffd1e4', glint);
        fx().star(g, x, by, 170 * u * glint, '#fff6fa', glint, t * 5);
        fallingPetals(g, env, x, (t - 0.86) * 9, 46, smooth(span(t, 0.86, 0.88)) * (1 - smooth(span(t, 0.93, 0.995))));
      }, { glow: 0.45 });
      if (t > 0.855) {
        const p = span(t, 0.86, 0.99);
        if (p < 1) env.effect('ring', { uCenter: [x, h * 0.16], uRadius: [p * w * 0.5 + 1, p * w * 0.5 + 1], uWidth: 6 * u * (1 - p), uPower: 1 - p,
          uHalf: 0, uColor: '#ffd1e4' }, { blend: 'screen', glow: 0.4 });
      }
      env.post.vignette = [0.1, 0, 0.08, 0.55 * calm * clear];
      env.post.bloom = 1 - 0.3 * close * alive;
      env.post.flash = [1, 0.9, 0.95, 0.5 * pulse(t, 0.84, 0.875, 0.95)];
      env.shake(5 * pulse(t, 0.6, 0.66, 0.74));
    },
    gone(env, data, s) {
      if (s > 2.4) return;
      env.paint((g) => fallingPetals(g, env, data.x, 1.2 + s * 0.6, 30, 0.85 * (1 - s / 2.4)));
    },
  };

  // ---- Storm Step: call down the weather, turn into the lightning, and leave with it. ----
  function clouds(g, env, p, alpha) {
    const { w, h, time } = env;
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const home = ((i + 0.5) / 18) * w * 1.1 - w * 0.05;
      const x = home + side * (1 - p) * w * 0.7 + Math.sin(time * 0.5 + i) * w * 0.02;
      const y = h * (-0.02 + hash(i, 2) * 0.13);
      fx().smoke(g, x, y, h * (0.16 + hash(i, 3) * 0.09), 0.22 + hash(i, 4) * 0.1, i % 3 ? '#222a3d' : '#39435c', i + 60, alpha);
    }
  }

  function rain(g, env, alpha) {
    const { w, h, u, time } = env;
    g.strokeStyle = 'rgba(190,215,255,0.55)';
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const k = (time * (1.5 + hash(i, 1)) + hash(i, 2)) % 1;
      const x = hash(i, 3) * w * 1.15 - k * w * 0.1;
      const y = k * h * 1.15 - h * 0.08;
      g.globalAlpha = alpha * (0.35 + hash(i, 4) * 0.55);
      g.lineWidth = (0.8 + hash(i, 5) * 1.6) * u;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 9 * u, y + (26 + hash(i, 6) * 30) * u);
      g.stroke();
    }
  }

  MCM.effects.storm = {
    start(env) {
      const { w, h, box, head } = env;
      const hands = [...env.hands].sort((a, b) => a.center.x - b.center.x);
      const y = clamp(head.chin.y + h * 0.14, h * 0.4, h * 0.8);
      const spread = Math.max(w * 0.24, widthOf(env) * 0.62);
      const palms = hands.length >= 2 ? [hands[0].center, hands[hands.length - 1].center]
        : [{ x: box.cx - spread, y }, { x: box.cx + spread, y }];
      return { palms: palms.map((p) => ({ x: p.x, y: p.y })), x: box.cx, y: lerp(box.y0, h, 0.45),
        dir: hash(Math.round(box.cx), 5) > 0.5 ? 1 : -1, frozen: false };
    },
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x, y, dir } = data;
      const gather = smooth(span(t, 0.02, 0.24));
      const clear = 1 - smooth(span(t, 0.8, 0.97));
      const strike = span(t, 0.5, 0.53);
      const glow = smooth(span(t, 0.5, 0.58));
      const thin = easeIn(span(t, 0.6, 0.67));
      const name = still(env, data, t, 0.6, 'storm');
      // The leap: a zig-zag from where you stood out past the top of the picture.
      const path = [[x, y], [x + dir * w * 0.2, h * 0.3], [x + dir * w * 0.04, h * 0.24], [x + dir * w * 0.3, h * 0.04], [x + dir * w * 0.36, -h * 0.2]];
      const leap = span(t, 0.66, 0.76);

      env.stage(t, 0.58, 0.02);
      env.paint((g) => clouds(g, env, easeOut(span(t, 0.02, 0.26)), span(t, 0.02, 0.1) * clear));
      // Small bolts flickering up in the cloud.
      for (let i = 0; i < 3; i++) {
        const k = Math.floor(time * 7) * 5 + i;
        const from = [hash(k, 1) * w, h * 0.04];
        env.effect('bolts', { uFrom: from, uTo: [from[0] + (hash(k, 2) - 0.5) * w * 0.3, h * (0.12 + hash(k, 3) * 0.12)], uAmp: 14 * u, uSeed: i * 7,
          uThick: 1.4 * u, uColor: '#aab8ff', uPower: gather * clear * (hash(k, 4) > 0.55 ? 0.9 : 0) }, { blend: 'screen', glow: 0.6 });
      }
      if (t < 0.67) {
        env.person({
          source: name,
          refine: !name,
          pivot: [x, y],
          sx: 1 - 0.95 * thin,
          sy: 1 + 0.28 * thin,
          rim: ['#7df9ff', gather, (4 + 6 * glow) * u],
          tint: ['#dffcff', 0.12 * gather + 0.88 * glow],
          split: 10 * u * glow * (1 - thin),
          glow: 0.35 + 0.4 * glow,
        });
      }
      // Current arcing from each palm, then into you.
      data.palms.forEach((p, i) => {
        const power = gather * (1 - span(t, 0.5, 0.56));
        env.effect('orb', { uCenter: [p.x, p.y], uRadius: h * 0.04 * gather + 0.1, uPower: power, uColor: '#35d6ff', uCore: '#ffffff' }, { glow: 0.8 });
        env.effect('bolts', { uFrom: [p.x, p.y], uTo: [x, y], uAmp: 32 * u, uSeed: i * 11, uThick: 2 * u, uColor: '#7df9ff',
          uPower: power * smooth(span(t, 0.2, 0.4)) }, { blend: 'screen', glow: 0.8 });
      });
      // The strike from the sky.
      const sky = pulse(t, 0.5, 0.525, 0.6);
      for (let i = 0; i < 3; i++) {
        env.effect('bolts', { uFrom: [x + (i - 1) * 60 * u, -20], uTo: [x + (i - 1) * 12 * u, y], uAmp: (i === 1 ? 46 : 70) * u, uSeed: i * 19 + 3,
          uThick: (i === 1 ? 6 : 2) * u, uColor: i === 1 ? '#eaffff' : '#9d8bff', uPower: sky * (strike > 0 ? 1.4 : 0) }, { blend: 'screen', glow: 0.9 });
      }
      for (let i = 0; i < path.length - 1; i++) {
        const shown = clamp(leap * (path.length - 1) - i);
        const power = (shown > 0 ? 1 : 0) * (1 - smooth(span(t, 0.74 + i * 0.012, 0.82 + i * 0.012)));
        const a = path[i];
        const b = path[i + 1];
        env.effect('bolts', { uFrom: a, uTo: [lerp(a[0], b[0], shown), lerp(a[1], b[1], shown)], uAmp: 20 * u, uSeed: i * 23 + 2, uThick: 7 * u,
          uColor: '#7df9ff', uPower: power * 1.3 }, { blend: 'screen', glow: 0.9 });
      }
      env.paint((g) => {
        rain(g, env, gather * clear * 0.85);
        const flash = sky;
        fx().glow(g, x, h * 0.95, w * 0.35 * flash, '#bff8ff', flash, h * 0.08);
        fx().cracks(g, x, h * 0.95, w * 0.3, easeOut(span(t, 0.51, 0.6)), 0.8 * (1 - smooth(span(t, 0.78, 0.9))) * span(t, 0.51, 0.53), 17);
        const away = pulse(t, 0.66, 0.69, 0.76);
        fx().glow(g, x, y, h * 0.28 * away, '#7df9ff', away);
        const stay = 1 - smooth(span(t, 0.75, 0.85));
        if (leap > 0 && stay > 0) {
          const bolt = new Path2D();
          bolt.moveTo(...path[0]);
          const steps = (path.length - 1) * 6;
          for (let n = 1; n <= Math.round(steps * leap); n++) {
            const i = Math.min(path.length - 2, Math.floor((n - 1) / 6));
            const f = (n - i * 6) / 6;
            const jag = f < 1 ? (hash(n + Math.floor(time * 18) * 31, 2) - 0.5) * 54 * u : 0;
            bolt.lineTo(lerp(path[i][0], path[i + 1][0], f) + jag, lerp(path[i][1], path[i + 1][1], f) - jag * 0.4);
          }
          fx().neon(g, bolt, 9 * u, '#3b7bff', '#7df9ff', '#ffffff', stay);
          const tip = Math.min(path.length - 2, Math.floor(leap * (path.length - 1)));
          const f = leap * (path.length - 1) - tip;
          fx().star(g, lerp(path[tip][0], path[tip + 1][0], f), lerp(path[tip][1], path[tip + 1][1], f), 90 * u * stay, '#eaffff', stay, time * 9);
        }
      }, { glow: 0.3 });
      for (const at of [0.52, 0.68]) {
        const p = span(t, at, at + 0.2);
        if (p <= 0 || p >= 1) continue;
        env.effect('ring', { uCenter: [x, h * 0.95], uRadius: [p * w * 0.8 + 1, p * w * 0.14 + 1], uWidth: 6 * u * (1 - p), uPower: 1 - p, uHalf: 0,
          uColor: '#bff8ff' }, { blend: 'screen', glow: 0.5 });
        env.shock(x, y, p * w, 22 * u * (1 - p));
      }
      env.sparks({ mode: 0, origin: [x, h * 0.93, 0, 0], motion: [760, 900, 0, 0], age: (t - 0.525) * 5, life: 0.9, count: 130, size: 3,
        color: '#bff8ff', alpha: span(t, 0.525, 0.54) * clear });
      env.post.brightness = 1 - 0.32 * gather * clear;
      env.post.saturation = 1 - 0.35 * gather * clear;
      env.post.tint = [1 - 0.1 * gather * clear, 1 - 0.04 * gather * clear, 1 + 0.1 * gather * clear];
      env.post.flash = [0.85, 0.97, 1, 0.75 * pulse(t, 0.5, 0.522, 0.58) + 0.45 * pulse(t, 0.66, 0.678, 0.73)];
      env.post.vignette = [0, 0.01, 0.07, 0.6 * gather * clear];
      env.post.aberration = 0.016 * pulse(t, 0.5, 0.54, 0.7);
      env.shake(3 * gather * (1 - thin) + 26 * pulse(t, 0.5, 0.525, 0.66) + 12 * pulse(t, 0.66, 0.68, 0.76));
    },
    gone(env, data, s) {
      if (s > 2) return;
      env.paint((g) => rain(g, env, 0.5 * (1 - s / 2)));
    },
  };

  // ---- Lantern Spirits: release one light, a whole sky answers, and you rise as one of them. ----
  function lantern(g, x, y, size, time, i, alpha) {
    if (alpha <= 0.003 || size < 1) return;
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(time * 1.4 + i * 1.9) * 0.09);
    g.globalAlpha = alpha;
    fx().glow(g, 0, 0, size * 1.9, '#ff9a2e', 0.5 * alpha);
    g.globalAlpha = alpha;
    const body = new Path2D();
    body.moveTo(-size * 0.42, -size * 0.66);
    body.bezierCurveTo(-size * 0.92, -size * 0.38, -size * 0.8, size * 0.42, -size * 0.34, size * 0.66);
    body.lineTo(size * 0.34, size * 0.66);
    body.bezierCurveTo(size * 0.8, size * 0.42, size * 0.92, -size * 0.38, size * 0.42, -size * 0.66);
    body.closePath();
    const paper = g.createRadialGradient(0, size * 0.2, size * 0.05, 0, 0, size);
    paper.addColorStop(0, '#fffbe0');
    paper.addColorStop(0.35, '#ffd166');
    paper.addColorStop(0.72, '#ff7a2f');
    paper.addColorStop(1, '#c4301c');
    g.fillStyle = paper;
    g.fill(body);
    g.strokeStyle = 'rgba(140,40,10,0.5)';
    g.lineWidth = Math.max(0.6, size * 0.035);
    for (const k of [-0.34, 0, 0.34]) {
      g.beginPath();
      g.ellipse(0, size * k, size * (0.72 - Math.abs(k) * 0.28), size * 0.09, 0, 0, Math.PI);
      g.stroke();
    }
    g.fillStyle = '#5a1b12';
    g.fillRect(-size * 0.45, -size * 0.76, size * 0.9, size * 0.13);
    g.fillRect(-size * 0.37, size * 0.64, size * 0.74, size * 0.13);
    g.strokeStyle = '#e0571f';
    g.lineWidth = Math.max(0.6, size * 0.05);
    for (const k of [-0.12, 0, 0.12]) {
      g.beginPath();
      g.moveTo(size * k, size * 0.77);
      g.quadraticCurveTo(size * (k + Math.sin(time * 2 + i) * 0.12), size * 1.02, size * k * 1.4, size * 1.24);
      g.stroke();
    }
    g.restore();
  }

  // Lanterns rising from below the picture; all of them are gone by t = 1.
  function festival(g, env, data, t, front) {
    const { w, h, u, time } = env;
    const count = front ? 9 : 30;
    for (let i = 0; i < count; i++) {
      const id = i + (front ? 100 : 0);
      const born = 0.08 + hash(id, 1) * 0.3;
      const p = span(t, born, born + 0.42 + hash(id, 2) * 0.2);
      if (p <= 0 || p >= 1) continue;
      const size = (front ? 34 + hash(id, 3) * 26 : 11 + hash(id, 3) * 24) * u;
      let lx = hash(id, 4) * w + Math.sin(time * 0.8 + id) * 18 * u;
      if (front) lx = data.x + (id % 2 ? 1 : -1) * w * (0.24 + hash(id, 4) * 0.24) + Math.sin(time * 0.8 + id) * 22 * u;
      const ly = h + size * 2 - p * (h + size * 5);
      lantern(g, lx, ly, size, time, id, smooth(span(p, 0, 0.08)));
    }
  }

  MCM.effects.lantern = {
    start(env, extra) {
      const at = extra.anchor || env.hands[0]?.center || chest(env);
      return { x: env.box.cx, y: lerp(env.box.y0, env.h, 0.45), px: at.x, py: at.y };
    },
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x, y } = data;
      const night = smooth(span(t, 0.02, 0.26)) * (1 - smooth(span(t, 0.82, 0.99)));
      const warm = smooth(span(t, 0.36, 0.56));
      const gather = easeInOut(span(t, 0.54, 0.68));
      const ascend = easeIn(span(t, 0.68, 0.92));
      const lx = x + Math.sin(ascend * Math.PI * 1.4) * w * 0.05;
      const ly = y - ascend * (y + h * 0.28);

      env.stage(t, 0.52, 0.03);
      env.effect('mist', { uCenter: [x, h], uRadius: h * 1.05, uPower: 0.5 * night, uColor: '#a0440f' });
      env.paint((g) => festival(g, env, data, t, false), { glow: 0.1 });
      if (t < 0.7) {
        env.person({
          pivot: [x, y],
          scale: 1 - 0.93 * gather,
          rim: ['#ffc46b', warm, (4 + 6 * warm) * u],
          tint: ['#ffb45c', 0.55 * warm + 0.45 * gather],
          alpha: 1 - span(t, 0.65, 0.69),
          glow: 0.3 + 0.3 * warm,
        });
      }
      env.paint((g) => {
        // The first light, released from your open hand.
        const spark = pulse(t, 0, 0.1, 0.4);
        const up = easeIn(span(t, 0.08, 0.4));
        lantern(g, data.px, data.py - up * (data.py + h * 0.2), 34 * u * backOut(span(t, 0, 0.1), 2), time, 3, span(t, 0, 0.03) * (1 - span(t, 0.38, 0.4)));
        fx().star(g, data.px, data.py, 110 * u * spark, '#fff0c8', spark, time);
        // You, as the biggest lantern of all.
        const big = h * 0.16 * backOut(span(t, 0.56, 0.68), 1.4) * (1 - 0.82 * ascend);
        lantern(g, lx, ly, big, time, 7, span(t, 0.56, 0.62) * (1 - span(t, 0.9, 0.92)));
        const ping = pulse(t, 0.88, 0.92, 0.98);
        fx().star(g, lx, h * 0.07, 90 * u * ping, '#fff0c8', ping, t * 6);
        festival(g, env, data, t, true);
      }, { glow: 0.28 });
      env.sparks({ mode: 1, origin: [0, h * 0.5, w, h * 1.1], motion: [20, 80, 0, 0], age: time, life: 2.4, count: 90, size: 2.6, color: '#ffcf7a', alpha: night });
      env.post.brightness = 1 - 0.3 * night;
      env.post.tint = [1 + 0.1 * night, 1 - 0.06 * night, 1 - 0.2 * night];
      env.post.vignette = [0.08, 0.02, 0.06, 0.65 * night];
      env.post.flash = [1, 0.85, 0.6, 0.35 * pulse(t, 0.64, 0.68, 0.76)];
    },
    gone(env, data, s) {
      if (s > 3) return;
      const { w, h, u, time } = env;
      env.paint((g) => {
        for (let i = 0; i < 7; i++) {
          const ly = h * (0.3 + hash(i, 2) * 0.5) - (s + 0.4) * h * (0.16 + hash(i, 3) * 0.14);
          lantern(g, hash(i, 1) * w, ly, (6 + hash(i, 4) * 7) * u, time, i, 0.9 * (1 - s / 3));
        }
      }, { glow: 0.5 });
    },
  };

  // ---- Kaleidoscope: you split into a turning mandala that folds itself into nothing. ----
  const PRISM = ['#ff6ad5', '#b388ff', '#6ab8ff', '#4ee6c1', '#ffe66a', '#ff9a6a'];

  function hexagon(g, x, y, radius, turn) {
    const path = new Path2D();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * TAU + turn;
      path[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    }
    return path;
  }

  MCM.effects.kaleido = {
    start: (env) => ({ x: env.box.cx, y: lerp(env.box.y0, env.h, 0.46) }),
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x, y } = data;
      const split = backOut(span(t, 0.12, 0.34), 1.2);
      const spin = span(t, 0.2, 0.8);
      const turn = spin * spin * TAU * 1.6;
      const fold = easeIn(span(t, 0.62, 0.8));
      const clear = 1 - smooth(span(t, 0.82, 0.97));
      const dim = smooth(span(t, 0.1, 0.3)) * clear;
      const cx = lerp(x, w / 2, clamp(split));
      const cy = lerp(y, h / 2, clamp(split));

      env.stage(t, 0.14, 0.04);
      env.effect('mist', { uCenter: [cx, cy], uRadius: h * 0.8, uPower: 0.65 * dim, uColor: '#3b1a78' });
      env.paint((g) => {
        for (let i = 0; i < 4; i++) {
          const r = h * (0.12 + i * 0.14) * clamp(split) * (1 - fold) + 1;
          fx().neon(g, hexagon(g, cx, cy, r, turn * (i % 2 ? -0.7 : 0.7) + i * 0.3), 2 * u, PRISM[i], PRISM[i + 1], '#ffffff', dim * (1 - fold) * 0.9);
        }
      }, { glow: 0.5 });
      // Two rings of mirrored selves, turning against each other.
      for (const [ring, radius, size, from] of [[0, 0.33, 0.42, 0.12], [1, 0.14, 0.2, 0.3]]) {
        const out = backOut(span(t, from, from + 0.2), 1.2);
        if (out <= 0.01 || t >= 0.8) continue;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + (ring ? -turn * 1.4 + TAU / 12 : turn) - Math.PI / 2;
          const reach = h * radius * out * (1 - fold);
          const k = size * (1 - 0.95 * fold);
          env.person({
            pivot: [x, y],
            dx: cx - x + Math.cos(a) * reach,
            dy: cy - y + Math.sin(a) * reach,
            sx: (i % 2 ? -1 : 1) * k,
            sy: k,
            rot: a + Math.PI / 2,
            tint: [PRISM[(i + ring * 3) % 6], 0.34],
            rim: [PRISM[(i + 2) % 6], 0.85, 3 * u],
            alpha: clamp(out) * (1 - span(t, 0.77, 0.8)),
            refine: false,
            glow: 0.14,
          });
        }
      }
      if (t < 0.28) {
        env.person({ rim: ['#b388ff', smooth(span(t, 0, 0.14)), 7 * u], alpha: 1 - span(t, 0.18, 0.27), split: 18 * u * pulse(t, 0.1, 0.2, 0.28), glow: 0.4 });
      }
      env.paint((g) => {
        const seal = pulse(t, 0, 0.09, 0.26);
        for (let i = 0; i < 3; i++) fx().neon(g, hexagon(g, x, y, h * (0.1 + i * 0.07) * seal + 1, time * (i + 1) * 0.8), 2.4 * u, PRISM[i + 1], PRISM[i + 2], '#ffffff', seal);
        const pop = pulse(t, 0.77, 0.8, 0.9);
        fx().glow(g, cx, cy, h * 0.4 * pop, '#e8d9ff', pop);
        fx().star(g, cx, cy, 230 * u * pop, '#ffffff', pop, time * 3);
        const burst = easeOut(span(t, 0.79, 0.96));
        if (burst > 0 && burst < 1) {
          for (let i = 0; i < 6; i++) fx().neon(g, hexagon(g, cx, cy, burst * w * (0.2 + i * 0.09), i * 0.5 + burst * 2), 2.5 * u * (1 - burst), PRISM[i], PRISM[i], '#ffffff', 1 - burst);
        }
      }, { glow: 0.55 });
      PRISM.forEach((color, i) => env.sparks({ mode: 0, origin: [cx, cy, 0, 0], motion: [1500, 250, 0, 0], age: (t - 0.79) * 5, life: 1, seed: i,
        count: 26, size: 4, stretch: 2, color, alpha: span(t, 0.79, 0.8) * (1 - span(t, 0.9, 0.97)) }));
      env.post.vignette = [0.08, 0, 0.16, 0.65 * dim];
      env.post.flash = [0.93, 0.88, 1, 0.6 * pulse(t, 0.77, 0.8, 0.88)];
      env.post.aberration = 0.012 * pulse(t, 0.6, 0.79, 0.9);
      if (t > 0.79 && t < 0.97) env.shock(cx, cy, span(t, 0.79, 0.97) * w * 0.8, 24 * u * (1 - span(t, 0.79, 0.97)));
      env.shake(14 * pulse(t, 0.77, 0.8, 0.9));
    },
    gone(env, data, s) {
      if (s > 2) return;
      env.sparks({ mode: 1, origin: [env.w * 0.3, env.h * 0.3, env.w * 0.7, env.h * 0.7], motion: [18, 24, 0, 0], age: s, life: 2, count: 40, size: 3,
        color: '#d9c4ff', alpha: 1 - s / 2 });
    },
  };

  // ---- Slingshot: two posts, one giant band, and you are the thing being fired. ----
  function post(g, u, x, floor, top, grow) {
    if (grow <= 0.01) return;
    const height = (floor - top) * grow;
    const fork = 46 * u;
    const shape = new Path2D();
    shape.moveTo(x, floor + 30 * u);
    shape.lineTo(x, floor - height + fork);
    shape.moveTo(x - fork * 0.75, floor - height - fork * 0.2);
    shape.quadraticCurveTo(x - fork * 0.65, floor - height + fork * 0.9, x, floor - height + fork);
    shape.quadraticCurveTo(x + fork * 0.65, floor - height + fork * 0.9, x + fork * 0.75, floor - height - fork * 0.2);
    g.lineCap = g.lineJoin = 'round';
    for (const [width, color] of [[30, '#3b2414'], [23, '#8a5a2e'], [8, '#c58a4c']]) {
      g.strokeStyle = color;
      g.lineWidth = width * u;
      g.stroke(shape);
    }
  }

  MCM.effects.slingshot = {
    start(env) {
      const { w, h, box } = env;
      const hands = [...env.hands].sort((a, b) => a.center.x - b.center.x);
      const reach = Math.max(w * 0.25, widthOf(env) * 0.68);
      const at = (side, hand) => ({ x: clamp(hand ? hand.center.x : box.cx + side * reach, w * 0.06, w * 0.94),
        y: clamp(hand ? hand.center.y : h * 0.56, h * 0.4, h * 0.68) });
      const pair = hands.length >= 2;
      const left = at(-1, pair && hands[0]);
      const right = at(1, pair && hands[hands.length - 1]);
      if (right.x - left.x < w * 0.45) {
        left.x = clamp(box.cx - reach, w * 0.06, w);
        right.x = clamp(box.cx + reach, 0, w * 0.94);
      }
      return { left, right, x: box.cx, y: lerp(box.y0, h, 0.45), dir: hash(Math.round(box.cx), 9) > 0.5 ? 1 : -1 };
    },
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { left, right, x, y, dir } = data;
      const grow = backOut(span(t, 0, 0.16), 1.4) * (1 - easeIn(span(t, 0.76, 0.9)));
      const pull = easeInOut(span(t, 0.16, 0.44));
      const release = span(t, 0.47, 0.6);
      const fly = easeIn(span(t, 0.48, 0.66));
      const tremble = pull * (1 - span(t, 0.46, 0.48));
      const back = 1 - 0.34 * pull;
      const scale = back + fly * 2.1;
      const dx = dir * fly * w * 0.95 + Math.sin(time * 47) * 3 * u * tremble;
      const dy = pull * (1 - fly) * h * 0.06 - fly * h * 0.78;

      env.stage(t, 0.1, 0.03);
      env.paint((g) => {
        post(g, u, left.x, h, left.y, grow);
        post(g, u, right.x, h, right.y, grow);
      }, { glow: 0.04, alpha: span(t, 0, 0.04) });
      const person = (lag, alpha) => {
        const f = easeIn(span(t - lag, 0.48, 0.66));
        env.person({
          pivot: [x, y],
          dx: lag ? dir * f * w * 0.95 : dx,
          dy: lag ? pull * (1 - f) * h * 0.06 - f * h * 0.78 : dy,
          scale: lag ? back + f * 2.1 : scale,
          rot: dir * (lag ? f : fly) * 1.5,
          alpha,
          rim: ['#2ee6a6', Math.max(tremble, fly) * 0.9, 5 * u],
          tint: ['#8dffd6', 0.3 * fly],
          refine: !lag,
          glow: 0.2,
        });
      };
      if (t < 0.7) {
        if (fly > 0.02) for (let i = 3; i >= 1; i--) person(i * 0.016, 0.16 * (4 - i));
        person(0, 1 - span(t, 0.64, 0.68));
      }
      // The band: stretched over your chest until it lets go and twangs.
      env.paint((g) => {
        const show = span(t, 0.12, 0.17) * (1 - span(t, 0.76, 0.82));
        if (show <= 0 || grow <= 0.05) return;
        const tips = [left, right].map((p) => ({ x: p.x, y: h - (h - p.y) * clamp(grow, 0, 1.2) }));
        const twang = release > 0 ? Math.sin(release * 26) * (1 - release) * 130 * u : Math.sin(time * 55) * 3 * u * tremble;
        const midY = (tips[0].y + tips[1].y) / 2 + (release > 0 ? twang : pull * h * 0.2 + twang);
        const band = new Path2D();
        band.moveTo(tips[0].x, tips[0].y);
        if (release > 0) band.quadraticCurveTo(x, midY, tips[1].x, tips[1].y);
        else {
          band.quadraticCurveTo(lerp(tips[0].x, x, 0.6), midY + 10 * u, x, midY);
          band.quadraticCurveTo(lerp(tips[1].x, x, 0.6), midY + 10 * u, tips[1].x, tips[1].y);
        }
        g.globalAlpha = show;
        fx().neon(g, band, (13 - 5 * pull * (1 - release)) * u, '#0c8f66', '#2ee6a6', '#eafff6', show);
      }, { glow: 0.3 });
      env.paint((g) => {
        const snap = pulse(t, 0.47, 0.5, 0.62);
        fx().star(g, x, y + h * 0.12, 200 * u * snap, '#eafff6', snap, 0.4);
        const word = pulse(t, 0.47, 0.51, 0.68);
        fx().shout(g, 'TWANG!', x - dir * w * 0.24, h * 0.2, 80 * u * backOut(span(t, 0.47, 0.55), 2.6), -0.14 * dir, '#c9ff5c', '#093c2c', word);
        for (let i = 0; i < 18; i++) {
          const k = hash(i, 2);
          const len = w * (0.15 + k * 0.35) * pulse(t, 0.49, 0.56, 0.7);
          const sx = x + dir * w * (hash(i, 3) * 0.7 - 0.1);
          const sy = hash(i, 4) * h * 0.9;
          g.globalAlpha = 0.6 * pulse(t, 0.49, 0.56, 0.7);
          g.strokeStyle = '#eafff6';
          g.lineWidth = (1 + k * 3) * u;
          g.beginPath();
          g.moveTo(sx, sy);
          g.lineTo(sx - dir * len * 0.78, sy + len * 0.62);
          g.stroke();
        }
        const ping = pulse(t, 0.66, 0.72, 0.84);
        fx().star(g, x + dir * w * 0.36, h * 0.09, 110 * u * ping, '#eafff6', ping, time * 7);
      }, { glow: 0.4 });
      const ring = span(t, 0.48, 0.66);
      if (ring > 0 && ring < 1) env.shock(x, y, ring * w * 0.8, 28 * u * (1 - ring));
      env.post.flash = [0.9, 1, 0.95, 0.4 * pulse(t, 0.47, 0.49, 0.56)];
      env.post.zoom = [x, y, 1 + 0.07 * pull * (1 - fly)];
      env.shake(5 * tremble + 22 * pulse(t, 0.47, 0.5, 0.68));
    },
  };

  // ---- Fourth Wall: one punch cracks the screen and the recoil throws you out. ----
  MCM.effects.breaker = {
    start(env, extra) {
      const at = extra.anchor || env.hands[0]?.center || chest(env);
      return { x: clamp(at.x, env.w * 0.22, env.w * 0.78), y: clamp(at.y, env.h * 0.3, env.h * 0.75), frozen: false };
    },
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x, y } = data;
      const gather = smooth(span(t, 0, 0.2));
      const hit = span(t, 0.22, 0.24);
      const fly = easeOut(span(t, 0.34, 0.62));
      const heal = 1 - smooth(span(t, 0.72, 0.93));
      const name = still(env, data, t, 0.24, 'breaker');
      const vx = w * 0.5 + (x < w / 2 ? w * 0.2 : -w * 0.2);
      const vy = h * 0.26;
      const cx = env.box.cx;
      const cy = lerp(env.box.y0, h, 0.45);

      env.stage(t, 0.3, 0.01);
      if (t < 0.63) {
        env.person({
          source: name,
          pivot: [cx, cy],
          dx: (vx - cx) * fly,
          dy: (vy - cy) * fly - Math.sin(fly * Math.PI) * h * 0.12,
          scale: (1 + 0.07 * gather * (1 - hit)) * lerp(1, 0.015, fly),
          rot: fly * fly * 9 * (x < w / 2 ? 1 : -1),
          rim: ['#ff4530', gather * (1 - span(t, 0.34, 0.4)), (4 + 4 * gather) * u],
          tint: ['#ff6a50', 0.2 * gather * (1 - fly)],
          refine: !name,
          glow: 0.45,
        });
      }
      env.effect('orb', { uCenter: [x, y], uRadius: h * 0.05 * gather * (1 - hit) + 0.1, uPower: gather * (1 - hit), uColor: '#ff3b1f',
        uCore: '#ffe8c0' }, { glow: 0.8 });
      const impact = pulse(t, 0.22, 0.25, 0.42);
      env.effect('speed', { uCenter: [x, y], uPower: Math.min(1, impact * 1.4), uInner: 0.12, uColor: '#0b0d12' });
      env.effect('speed', { uCenter: [x, y], uPower: impact * 0.75, uInner: 0.3, uColor: '#ffffff' }, { blend: 'screen' });
      for (let i = 0; i < 3; i++) {
        const p = span(t, 0.23 + i * 0.035, 0.45 + i * 0.05);
        if (p <= 0 || p >= 1) continue;
        env.effect('ring', { uCenter: [x, y], uRadius: [p * w * 0.95 + 1, p * w * 0.95 + 1], uWidth: (14 - i * 3) * u * (1 - p), uPower: 1 - p,
          uHalf: 0, uColor: '#ffffff' }, { blend: 'screen', glow: 0.4 });
        env.shock(x, y, p * w, 30 * u * (1 - p));
      }
      env.paint((g) => {
        fx().cracks(g, x, y, Math.max(w, h) * 0.66, easeOut(span(t, 0.23, 0.33)), heal * hit, 5);
        const star = pulse(t, 0.22, 0.25, 0.38);
        fx().star(g, x, y, 210 * u * star, '#ffffff', star, 0.3);
        const word = pulse(t, 0.23, 0.27, 0.56);
        fx().shout(g, 'WHAM!', x + (x < w / 2 ? 190 : -190) * u, y - 120 * u, 96 * u * backOut(span(t, 0.23, 0.3), 3), -0.16, '#ffd21f', '#190b06', word);
        const ping = pulse(t, 0.61, 0.66, 0.76);
        fx().star(g, vx, vy, 90 * u * ping, '#ffffff', ping, time * 7);
      }, { glow: 0.15 });
      env.post.zoom = [x, y, 1 + 0.1 * gather * (1 - hit) + 0.14 * pulse(t, 0.22, 0.235, 0.36)];
      env.post.saturation = 1 - 0.85 * pulse(t, 0.22, 0.26, 0.4);
      env.post.contrast = 1 + 0.45 * pulse(t, 0.22, 0.26, 0.4);
      env.post.flash = [1, 1, 1, 0.8 * pulse(t, 0.215, 0.23, 0.3)];
      env.post.vignette = [0.12, 0, 0, 0.65 * gather * (1 - smooth(span(t, 0.3, 0.6)))];
      env.post.aberration = 0.02 * pulse(t, 0.22, 0.25, 0.45);
      env.shake(4 * gather * (1 - hit) + 36 * pulse(t, 0.22, 0.24, 0.55));
    },
  };

  // ---- Comet Ribbon: threads of starlight wind around you, then one stroke lifts you into the sky. ----
  function threads(g, env, data, t, front) {
    const { w, h, u, time } = env;
    const head = easeInOut(span(t, 0.03, 0.52));
    const fade = 1 - smooth(span(t, 0.6, 0.72));
    if (head <= 0 || fade <= 0) return;
    const radius = Math.max(widthOf(env) * 0.62, w * 0.17);
    const tail = Math.max(0, head - 0.7);
    const colors = ['#ff4fd8', '#ffb347', '#8f7bff', '#ff7aa8', '#ffe08a'];
    for (let strand = 0; strand < 5; strand++) {
      const point = (k) => {
        const a = k * TAU * 2.2 * data.dir + time * 0.9 + strand * 0.34;
        const r = radius * (0.74 + 0.3 * Math.sin(k * Math.PI) + strand * 0.035);
        return { x: data.x + Math.cos(a) * r, y: lerp(h * 1.04, env.box.y0 - h * 0.02, k) + Math.sin(a) * r * 0.22 + (strand - 2) * 9 * u, depth: Math.sin(a) };
      };
      const path = new Path2D();
      let down = false;
      for (let i = 0; i <= 90; i++) {
        const p = point(lerp(tail, head, i / 90));
        if ((p.depth >= 0) !== front) {
          down = false;
          continue;
        }
        path[down ? 'lineTo' : 'moveTo'](p.x, p.y);
        down = true;
      }
      fx().neon(g, path, (strand === 2 ? 3.4 : 1.7) * u * (front ? 1 : 0.7), colors[strand], colors[(strand + 1) % 5], '#ffffff', fade * (front ? 0.95 : 0.7));
      for (let i = 0; i < 5; i++) {
        const p = point(lerp(tail, head, (i + hash(strand, i) * 0.8) / 5));
        if ((p.depth >= 0) !== front) continue;
        const twinkle = 0.5 + 0.5 * Math.sin(time * 7 + i * 2 + strand);
        fx().star(g, p.x, p.y, (7 + 13 * twinkle) * u, '#fff4d6', fade * twinkle, 0.4);
      }
    }
    if ((point0(env, data, head, radius, time).depth >= 0) === front) {
      const tip = point0(env, data, head, radius, time);
      fx().glow(g, tip.x, tip.y, 60 * u, '#ff8fe0', fade);
      fx().star(g, tip.x, tip.y, 52 * u, '#ffffff', fade, time * 3);
    }
  }

  // The leading spark of the ribbon.
  function point0(env, data, k, radius, time) {
    const a = k * TAU * 2.2 * data.dir + time * 0.9 + 0.68;
    const r = radius * (0.81 + 0.3 * Math.sin(k * Math.PI));
    return { x: data.x + Math.cos(a) * r, y: lerp(env.h * 1.04, env.box.y0 - env.h * 0.02, k) + Math.sin(a) * r * 0.22, depth: Math.sin(a) };
  }

  MCM.effects.comet = {
    start: (env, extra) => ({ x: env.box.cx, y: lerp(env.box.y0, env.h, 0.45), dir: extra.dir === -1 ? -1 : 1 }),
    render(env, data, t) {
      const { w, h, u, time } = env;
      const { x, y, dir } = data;
      const calm = smooth(span(t, 0.02, 0.2));
      const clear = 1 - smooth(span(t, 0.84, 0.98));
      const slash = span(t, 0.5, 0.57);
      const melt = easeInOut(span(t, 0.55, 0.72));
      const flight = easeIn(span(t, 0.68, 0.86));
      // The comet leaves along a gentle arc toward the top corner.
      const along = (f) => ({ x: lerp(x, x + dir * w * 0.62, f), y: lerp(y, -h * 0.12, f) - Math.sin(f * Math.PI) * h * 0.16 });

      env.stage(t, 0.5, 0.01);
      env.effect('mist', { uCenter: [x, y], uRadius: h * 0.8, uPower: 0.55 * calm * clear, uColor: '#5a1670' });
      env.paint((g) => threads(g, env, data, t, false), { glow: 0.16 });
      if (t < 0.74) {
        env.person({
          rim: ['#ff8fe0', calm * (1 - melt), 6 * u],
          tint: ['#ffb0e8', 0.12 * calm + 0.65 * melt],
          dissolve: { amount: melt, mode: 4, origin: [x, y, -dir, 0.5], edge: '#ffe7a8', width: 0.1 },
          cuts: slash > 0 ? [{ line: [0.42 * dir, 0.91, 0.42 * dir * x + 0.91 * y], shift: 26 * u * easeOut(span(t, 0.52, 0.62)) }] : [],
          glow: 0.35,
        });
        env.dust({ progress: span(t, 0.56, 0.78) * 1.55, mode: 2, order: 4, origin: [x, y, -dir, 0.5], color: '#ff8fe0', cell: 7, round: 1, glow: 0.3 });
      }
      env.paint((g) => threads(g, env, data, t, true), { glow: 0.45 });
      // The stroke itself: a brush of light across the whole picture.
      env.paint((g) => {
        const p = easeOut(span(t, 0.495, 0.56));
        const stay = 1 - smooth(span(t, 0.6, 0.72));
        if (p <= 0 || stay <= 0) return;
        const from = [x - dir * w * 0.46, y + w * 0.2];
        const to = [x + dir * w * 0.46, y - w * 0.22];
        const [bx, by] = [lerp(from[0], to[0], p), lerp(from[1], to[1], p)];
        const edge = new Path2D();
        edge.moveTo(...from);
        edge.quadraticCurveTo((from[0] + bx) / 2 - dir * 36 * u, (from[1] + by) / 2 - 90 * u, bx, by);
        fx().neon(g, edge, 9 * u, '#c2189a', '#ff8fe0', '#ffffff', stay);
        for (let i = 0; i < 14; i++) {
          const k = (i / 14) * p;
          fx().star(g, lerp(from[0], to[0], k) + (hash(i, 1) - 0.5) * 70 * u, lerp(from[1], to[1], k) - Math.sin(k * Math.PI) * 60 * u + (hash(i, 2) - 0.5) * 70 * u,
            (10 + hash(i, 3) * 20) * u, i % 2 ? '#ffe7a8' : '#ffc2ee', stay, hash(i, 4));
        }
        fx().star(g, bx, by, 90 * u * (1 - span(t, 0.56, 0.62)), '#ffffff', 1, time * 6);
      }, { glow: 0.6 });
      // The comet and its tail.
      env.paint((g) => {
        const show = span(t, 0.66, 0.7);
        if (show <= 0 || t > 0.9) return;
        for (let i = 22; i >= 0; i--) {
          const f = flight - i * 0.022;
          if (f < 0) continue;
          const p = along(f);
          const k = 1 - i / 23;
          fx().glow(g, p.x, p.y, (8 + 42 * k * k) * u, i < 8 ? '#ffd7f4' : '#b45cff', show * k * (1 - span(t, 0.84, 0.9)));
        }
        const head = along(flight);
        fx().star(g, head.x, head.y, 120 * u * show * (1 - span(t, 0.84, 0.9)), '#ffffff', show, time * 5);
      }, { glow: 0.6 });
      env.paint((g) => {
        const ping = pulse(t, 0.84, 0.88, 0.96);
        fx().star(g, clamp(x + dir * w * 0.45, w * 0.06, w * 0.94), h * 0.08, 120 * u * ping, '#fff4d6', ping, time * 6);
      }, { glow: 0.6 });
      env.sparks({ mode: 3, origin: [x, y, widthOf(env) * 0.8 + 1, h * 0.3], motion: [90, 2.4 * dir, 0, 0], age: time, life: 1, count: 100,
        size: 3, color: '#ffc2ee', alpha: calm * (1 - span(t, 0.56, 0.68)) });
      env.post.vignette = [0.08, 0, 0.12, 0.65 * calm * clear];
      env.post.flash = [1, 0.88, 0.97, 0.55 * pulse(t, 0.5, 0.53, 0.63)];
      env.shake(20 * pulse(t, 0.5, 0.53, 0.68));
    },
    gone(env, data, s) {
      if (s > 2.4) return;
      env.sparks({ mode: 1, origin: [data.x - env.w * 0.25, -env.h * 0.1, data.x + env.w * 0.25, env.h * 0.3], motion: [16, -90, 0, 0], age: s,
        life: 2.4, count: 60, size: 3, color: '#ffc2ee', alpha: 1 - s / 2.4 });
    },
  };

  // ---- Snow Globe: the world closes into glass around you, gets one good shake, and bursts into flakes. ----
  function snowfall(g, env, cx, cy, radius, count, speed, size, alpha, swirl) {
    const { u, time } = env;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < count; i++) {
      const k = (time * speed * (0.5 + hash(i, 1)) + hash(i, 2)) % 1;
      const a = time * swirl * (1 + hash(i, 5)) + hash(i, 3) * TAU;
      const x = cx + Math.cos(a) * radius * hash(i, 4) * (swirl ? 0.95 : 0) + (swirl ? 0 : (hash(i, 3) - 0.5) * 2 * radius) + Math.sin(time * 1.3 + i) * radius * 0.03;
      const y = cy - radius + k * radius * 2;
      if (Math.hypot(x - cx, y - cy) > radius * 0.94) continue;
      g.globalAlpha = alpha * (0.45 + hash(i, 6) * 0.55);
      g.beginPath();
      g.arc(x, y, (1 + hash(i, 7) * 2.6) * u * size, 0, TAU);
      g.fill();
    }
  }

  MCM.effects.globe = {
    start(env, extra) {
      const at = extra.anchor || env.hands[0]?.center || chest(env);
      return { x: env.box.cx, y: env.h * 0.62, px: at.x, py: at.y };
    },
    render(env, data, t) {
      const { w, h, u, time } = env;
      const R0 = Math.max(h * 0.6, widthOf(env) * 0.72);
      const seed = easeInOut(span(t, 0.02, 0.22));
      const shrink = easeInOut(span(t, 0.36, 0.58));
      const shaken = pulse(t, 0.6, 0.68, 0.8);
      const burst = span(t, 0.78, 0.8);
      const clear = 1 - smooth(span(t, 0.82, 0.97));
      const k = lerp(1, 0.34, shrink);
      const home = { x: data.x, y: data.y };
      const rest = { x: data.x, y: h * 0.48 };
      const c = {
        x: lerp(home.x, rest.x, shrink) + Math.sin(time * 34) * 30 * u * shaken,
        y: lerp(home.y, rest.y, shrink) + Math.sin(time * 1.8) * 8 * u * shrink + Math.cos(time * 41) * 18 * u * shaken,
      };
      const R = R0 * k;
      // The glass grows from a bead at your fingertips until it holds all of you.
      const glass = { x: lerp(data.px, c.x, seed), y: lerp(data.py, c.y, seed), r: Math.max(1, lerp(12 * u, R, seed)) };
      const show = span(t, 0.01, 0.06) * (1 - burst);
      const floorY = c.y + (h - data.y) * k;

      env.stage(t, 0.3, 0.03);
      // The night inside the glass, behind you.
      env.paint((g) => {
        if (show <= 0) return;
        const sky = g.createRadialGradient(glass.x, glass.y - glass.r * 0.3, glass.r * 0.1, glass.x, glass.y, glass.r);
        sky.addColorStop(0, '#3f6db8');
        sky.addColorStop(0.75, '#16305f');
        sky.addColorStop(1, '#0a1636');
        g.globalAlpha = show * smooth(span(t, 0.1, 0.3)) * 0.93;
        g.fillStyle = sky;
        g.beginPath();
        g.arc(glass.x, glass.y, glass.r, 0, TAU);
        g.fill();
        snowfall(g, env, glass.x, glass.y, glass.r, 70, 0.08, 0.7 * (0.4 + 0.6 * k), show * seed, 0);
      });
      if (t < 0.8) {
        env.person({
          pivot: [home.x, home.y],
          dx: c.x - home.x,
          dy: c.y - home.y,
          scale: k,
          rim: ['#bfe4ff', seed, (3 + 3 * k) * u],
          tint: ['#8fc4ff', 0.18 * seed],
          rot: Math.sin(time * 27) * 0.08 * shaken,
          glow: 0.25,
        });
      }
      env.paint((g) => {
        if (show <= 0) return;
        const { x, y, r } = glass;
        // Snow drifted over the bottom, the flurry, then the glass itself.
        g.save();
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.clip();
        const drift = smooth(span(t, 0.2, 0.36));
        const top = lerp(y + r, Math.min(y + r * 0.8, floorY - 26 * u * k), drift);
        g.globalAlpha = show * drift;
        const snow = g.createLinearGradient(0, top - 40 * u, 0, top + r * 0.5);
        snow.addColorStop(0, '#ffffff');
        snow.addColorStop(1, '#b7cfe8');
        g.fillStyle = snow;
        g.beginPath();
        g.moveTo(x - r, y + r);
        g.lineTo(x - r, top + 16 * u);
        g.bezierCurveTo(x - r * 0.5, top - 26 * u, x - r * 0.15, top + 20 * u, x + r * 0.2, top - 8 * u);
        g.bezierCurveTo(x + r * 0.55, top - 34 * u, x + r * 0.8, top + 24 * u, x + r, top);
        g.lineTo(x + r, y + r);
        g.fill();
        g.restore();
        snowfall(g, env, x, y, r, 110, 0.14 + 0.5 * shaken, 0.5 + 0.7 * k, show * seed, shaken > 0.05 ? 5 * shaken : 0);
        const shine = g.createRadialGradient(x, y, r * 0.72, x, y, r);
        shine.addColorStop(0, 'rgba(255,255,255,0)');
        shine.addColorStop(0.9, 'rgba(190,225,255,0.16)');
        shine.addColorStop(1, 'rgba(235,248,255,0.75)');
        g.globalAlpha = show;
        g.fillStyle = shine;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.lineWidth = Math.max(2, r * 0.035);
        g.beginPath();
        g.arc(x, y, r * 0.86, Math.PI * 1.08, Math.PI * 1.42);
        g.stroke();
        g.lineWidth = Math.max(1.5, r * 0.02);
        g.beginPath();
        g.arc(x, y, r * 0.86, Math.PI * 1.48, Math.PI * 1.54);
        g.stroke();
      }, { glow: 0.14 });
      // The turned wooden base slides in underneath.
      env.paint((g) => {
        const rise = backOut(span(t, 0.46, 0.6), 1.4) * (1 - burst);
        if (rise <= 0.01) return;
        const top = c.y + R * 0.82;
        const bw = R * 0.82;
        const bh = R * 0.36 * clamp(rise, 0, 1.2);
        g.globalAlpha = clamp(rise);
        const wood = g.createLinearGradient(c.x - bw, 0, c.x + bw, 0);
        wood.addColorStop(0, '#3a1f10');
        wood.addColorStop(0.35, '#a4643a');
        wood.addColorStop(0.55, '#c98a55');
        wood.addColorStop(1, '#43240f');
        g.fillStyle = wood;
        g.beginPath();
        g.moveTo(c.x - bw * 0.68, top);
        g.quadraticCurveTo(c.x, top + bh * 0.34, c.x + bw * 0.68, top);
        g.lineTo(c.x + bw * 0.9, top + bh);
        g.quadraticCurveTo(c.x, top + bh * 1.4, c.x - bw * 0.9, top + bh);
        g.closePath();
        g.fill();
        g.strokeStyle = '#f0c46a';
        g.lineWidth = Math.max(2, R * 0.025);
        for (const [wide, at] of [[0.7, 0.04], [0.86, 0.84]]) {
          g.beginPath();
          g.moveTo(c.x - bw * wide, top + bh * at);
          g.quadraticCurveTo(c.x, top + bh * (at + 0.36), c.x + bw * wide, top + bh * at);
          g.stroke();
        }
      });
      env.paint((g) => {
        const pop = pulse(t, 0.77, 0.8, 0.9);
        fx().glow(g, c.x, c.y, R * 1.7 * pop, '#dff1ff', pop);
        fx().star(g, c.x, c.y, 220 * u * pop, '#ffffff', pop, 0.5);
        // Shards of glass spinning away.
        const fly = span(t, 0.785, 0.97);
        if (fly > 0 && fly < 1) {
          for (let i = 0; i < 26; i++) {
            const a = hash(i, 2) * TAU;
            const d = R * (0.8 + easeOut(fly) * (1.4 + hash(i, 3) * 2.4));
            g.save();
            g.translate(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d + fly * fly * h * 0.4);
            g.rotate(a + fly * 8 * (hash(i, 4) - 0.5));
            g.globalAlpha = 1 - fly;
            const s = (10 + hash(i, 5) * 24) * u;
            g.beginPath();
            g.moveTo(-s, -s * 0.3);
            g.lineTo(s * 0.8, -s * 0.5);
            g.lineTo(s * 0.1, s * 0.8);
            g.closePath();
            g.fillStyle = 'rgba(200,230,255,0.45)';
            g.fill();
            g.strokeStyle = '#ffffff';
            g.lineWidth = 1.5 * u;
            g.stroke();
            g.restore();
          }
        }
      }, { glow: 0.4 });
      env.sparks({ mode: 0, origin: [c.x, c.y, 0, 0], motion: [1000, 320, 0, 0], age: (t - 0.79) * 5.6, life: 1.2, count: 240, size: 4.2,
        stretch: 0.4, color: '#eef8ff', alpha: span(t, 0.79, 0.8) * clear });
      const dim = smooth(span(t, 0.12, 0.4)) * clear;
      env.post.vignette = [0, 0.02, 0.08, 0.6 * dim];
      env.post.flash = [0.9, 0.96, 1, 0.55 * pulse(t, 0.775, 0.8, 0.88)];
      if (t > 0.79 && t < 0.97) env.shock(c.x, c.y, span(t, 0.79, 0.97) * w * 0.8, 24 * u * (1 - span(t, 0.79, 0.97)));
      env.shake(16 * pulse(t, 0.775, 0.8, 0.9));
    },
    gone(env, data, s) {
      if (s > 2.4) return;
      env.paint((g) => {
        g.fillStyle = '#ffffff';
        const { w, h, u } = env;
        for (let i = 0; i < 70; i++) {
          g.globalAlpha = (1 - s / 2.4) * (0.4 + hash(i, 2) * 0.6);
          g.beginPath();
          g.arc(hash(i, 3) * w + Math.sin(s * 2 + i) * 12 * u, (hash(i, 4) * 0.7 + s * (0.1 + hash(i, 5) * 0.14)) * h, (1 + hash(i, 6) * 2.6) * u, 0, TAU);
          g.fill();
        }
      });
    },
  };

  // ---- Time Freeze: the clock stops, your moment shatters, and time moves on without you. ----
  function clockFace(g, env, x, y, radius, hands, alpha) {
    if (alpha <= 0.003 || radius < 4) return;
    const { u } = env;
    g.save();
    g.translate(x, y);
    g.globalAlpha = alpha;
    g.strokeStyle = '#eafaff';
    g.lineCap = 'round';
    for (const [k, width] of [[1, 5], [0.9, 1.5], [0.56, 1]]) {
      g.lineWidth = width * u;
      g.beginPath();
      g.arc(0, 0, radius * k, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      g.lineWidth = (i % 5 ? 1.5 : 5) * u;
      g.beginPath();
      g.moveTo(Math.cos(a) * radius * (i % 5 ? 0.86 : 0.8), Math.sin(a) * radius * (i % 5 ? 0.86 : 0.8));
      g.lineTo(Math.cos(a) * radius * 0.89, Math.sin(a) * radius * 0.89);
      g.stroke();
    }
    const numerals = ['XII', 'III', 'VI', 'IX'];
    g.fillStyle = '#eafaff';
    g.font = `600 ${radius * 0.11}px Georgia, "Times New Roman", serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    numerals.forEach((n, i) => g.fillText(n, Math.sin((i / 4) * TAU) * radius * 0.68, -Math.cos((i / 4) * TAU) * radius * 0.68));
    for (const [angle, length, width] of hands) {
      g.lineWidth = width * u;
      g.beginPath();
      g.moveTo(-Math.sin(angle) * radius * 0.12, Math.cos(angle) * radius * 0.12);
      g.lineTo(Math.sin(angle) * radius * length, -Math.cos(angle) * radius * length);
      g.stroke();
    }
    g.restore();
  }

  // The person as jagged glass: a jittered grid of triangles thrown apart.
  function shards(env, data, t) {
    const { w, h, u, box } = env;
    const COLS = 9;
    const ROWS = 9;
    const x0 = box.x0 - 8 * u;
    const y0 = box.y0 - 8 * u;
    const cw = (box.x1 + 8 * u - x0) / COLS;
    const ch = (h - y0) / ROWS;
    const corner = (i, j) => [
      x0 + i * cw + (i > 0 && i < COLS ? (hash(i * 31 + j, 1) - 0.5) * cw * 0.7 : 0),
      y0 + j * ch + (j > 0 && j < ROWS ? (hash(i * 31 + j, 2) - 0.5) * ch * 0.7 : 0),
    ];
    const hx = data.x;
    const hy = data.y;
    const crack = span(t, 0.52, 0.6);
    const fall = span(t, 0.62, 0.92);
    const vertices = [];
    const edges = [];
    for (let i = 0; i < COLS; i++) {
      for (let j = 0; j < ROWS; j++) {
        const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
        const pair = hash(i * 7 + j, 3) > 0.5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
        pair.forEach((tri, k) => {
          const id = i * 97 + j * 13 + k;
          const pts = tri.map((n) => q[n]);
          const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
          const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
          const delay = Math.min(0.55, Math.hypot(cx - hx, cy - hy) / (h * 1.6)) + hash(id, 4) * 0.12;
          const p = clamp((fall - delay * 0.6) / (1 - delay * 0.6));
          const out = Math.atan2(cy - hy, cx - hx) + (hash(id, 5) - 0.5) * 0.9;
          const push = easeOut(p) * w * (0.08 + hash(id, 6) * 0.3) + crack * 7 * u;
          const dx = Math.cos(out) * push;
          const dy = Math.sin(out) * push * 0.7 + p * p * h * (0.5 + hash(id, 7) * 0.8);
          const spin = p * (hash(id, 8) - 0.5) * 9;
          const turn = Math.cos(p * (3 + hash(id, 9) * 7)); // glass flipping in the light
          const squash = 0.25 + 0.75 * Math.abs(turn);
          const alpha = 1 - smooth(span(p, 0.7, 1));
          const shade = 1 + crack * (hash(id, 10) - 0.5) * 0.3 + p * (turn > 0.8 ? 0.55 : -0.15);
          const moved = pts.map(([px, py]) => {
            const rx = (px - cx) * squash;
            const ry = py - cy;
            return [cx + dx + rx * Math.cos(spin) - ry * Math.sin(spin), cy + dy + rx * Math.sin(spin) + ry * Math.cos(spin)];
          });
          moved.forEach(([px, py], n) => vertices.push(px, py, pts[n][0], pts[n][1], shade, alpha));
          if (alpha > 0.05) edges.push({ moved, pts, alpha, glint: p > 0 && turn > 0.85 });
        });
      }
    }
    env.mesh(vertices, { source: 'freeze', masked: true });
    // Bright fracture lines, only where there is person to break.
    env.paint((g) => {
      const mask = env.mask;
      const inside = (x, y) => !mask || mask.data[clamp(Math.round((y / h) * (mask.h - 1)), 0, mask.h - 1) * mask.w + clamp(Math.round((x / w) * (mask.w - 1)), 0, mask.w - 1)] > 127;
      for (const e of edges) {
        const cx = (e.pts[0][0] + e.pts[1][0] + e.pts[2][0]) / 3;
        const cy = (e.pts[0][1] + e.pts[1][1] + e.pts[2][1]) / 3;
        if (!data.inside.has(`${Math.round(cx)},${Math.round(cy)}`)) data.inside.set(`${Math.round(cx)},${Math.round(cy)}`, inside(cx, cy));
        if (!data.inside.get(`${Math.round(cx)},${Math.round(cy)}`)) continue;
        g.beginPath();
        e.moved.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...p));
        g.closePath();
        g.globalAlpha = e.alpha * crack * (e.glint ? 0.95 : 0.6);
        g.lineWidth = (e.glint ? 2.4 : 1.3) * u;
        g.strokeStyle = '#effaff';
        g.stroke();
        if (e.glint) {
          g.globalAlpha = e.alpha * 0.22;
          g.fillStyle = '#ffffff';
          g.fill();
        }
      }
    }, { glow: 0.3 });
  }

  MCM.effects.freeze = {
    start: (env) => ({ x: env.box.cx, y: lerp(env.box.y0, env.h, 0.4), inside: new Map(), frozen: false }),
    render(env, data, t) {
      const { w, h, u } = env;
      const { x, y } = data;
      const name = still(env, data, t, 0.14, 'freeze');
      const stopped = smooth(span(t, 0.1, 0.24)) * (1 - smooth(span(t, 0.84, 0.97)));
      const full = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.05;

      if (t < 0.12) env.live();
      else env.plate();
      // A giant clock behind you slows to a halt.
      env.paint((g) => {
        const slow = easeOut(span(t, 0.04, 0.44));
        clockFace(g, env, x, y, h * 0.46 * backOut(span(t, 0.08, 0.26), 1.3), [[slow * TAU * 3, 0.78, 3], [slow * TAU * 0.25 + 5.2, 0.5, 8]],
          0.62 * stopped * (1 - smooth(span(t, 0.62, 0.8))));
      }, { glow: 0.25 });
      if (t < 0.52) {
        env.person({ source: name, refine: !name, rim: ['#9fe6ff', stopped, 5 * u], glow: 0.4 });
      } else if (t < 0.93) {
        shards(env, data, t);
      }
      // Motes hang motionless in the air.
      env.sparks({ mode: 1, origin: [w * 0.05, h * 0.1, w * 0.95, h * 0.95], motion: [6, 8, 0, 0], age: 1.3 + span(t, 0.62, 1) * 1.4, life: 3,
        count: 90, size: 3, color: '#cfefff', alpha: stopped * span(t, 0.2, 0.3) });
      // A clock hand sweeps once around, frosting the room behind it; later it winds back.
      const wave = easeInOut(span(t, 0.08, 0.34));
      const back = easeInOut(span(t, 0.8, 0.96));
      const angle = t < 0.6 ? wave * (TAU + 0.06) : (1 - back) * (TAU + 0.06);
      const moving = t < 0.6 ? pulse(t, 0.08, 0.2, 0.36) : pulse(t, 0.8, 0.86, 0.96);
      if (angle > 0) env.effect('sweep', { uCenter: [x, y], uAngle: angle, uPower: 1, uHand: Math.min(1, moving * 1.4) }, { blend: 'screen', glow: 0.35 });
      env.post.saturation = 1 - 0.9 * stopped;
      env.post.contrast = 1 + 0.14 * stopped;
      env.post.tint = [1 - 0.06 * stopped, 1, 1 + 0.06 * stopped];
      env.post.vignette = [0, 0.03, 0.07, 0.65 * stopped];
      env.post.bars = 0.09 * stopped;
      env.post.flash = [1, 1, 1, 0.3 * pulse(t, 0.5, 0.52, 0.6)];
      env.shake(12 * pulse(t, 0.51, 0.53, 0.62));
    },
  };
})();
