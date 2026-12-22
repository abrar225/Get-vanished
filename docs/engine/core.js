// Shared registry of segments and powers, plus tiny math helpers.
(() => {
  const MCM = (globalThis.__MCM ||= {});

  MCM.SEGMENTS = [
    { id: 'heroes', name: 'Heroes' },
    { id: 'anime', name: 'Anime' },
    { id: 'exits', name: 'Exits' },
  ];

  // [segment, id, name, gesture, colour, holdMs, durationMs, backMs, icon path (24x24)]
  // holdMs 0 = a movement gesture that fires the moment it is recognised.
  const LIST = [
    ['heroes', 'optic', 'Prism Gaze', 'V sign held across your eyes', '#c44bff', 600, 3800, 1500,
      'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12ZM12 9a3 3 0 1 0 .01 0'],
    ['heroes', 'mask', 'Forged Mask', 'Cover your face with an open palm', '#30d158', 700, 5000, 1900,
      'M4 5l8-2 8 2v7c0 5-4 8-8 9-4-1-8-4-8-9ZM7.5 10.5l3 1M16.5 10.5l-3 1M9 16h6'],
    ['heroes', 'portal', 'Sorcerer Portal', 'Draw a circle with your index finger', '#14b8a6', 0, 4200, 1700,
      'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 .01 0'],
    ['heroes', 'telepath', 'Telepath Fade', 'Index fingers on both temples', '#bf5af2', 700, 4000, 1600,
      'M12 8a4 4 0 1 0 .01 0M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14'],
    ['heroes', 'claws', 'Claw Slash', 'Raise both fists', '#8b5cf6', 600, 3400, 1500,
      'M5 4c3 5 4 10 3 16M11 3c3 6 4 11 3 18M17 4c3 5 3 10 2 15'],
    ['heroes', 'bifrost', 'Rainbow Bridge', 'One fist held above eye level', '#5ac8fa', 700, 4200, 1600,
      'M3 20a9 9 0 0 1 18 0M6 20a6 6 0 0 1 12 0M9 20a3 3 0 0 1 6 0'],
    ['heroes', 'snap', 'Ash Snap', 'Snap your fingers at the camera', '#d9b08c', 0, 4600, 2400,
      'M7 17l6-6M14 10l3-1M15 6l.5-2M18 8l2-1M17 12l3 .5M4 20l1-1'],
    ['heroes', 'rings', 'Gold Rings', 'Both open palms apart, held still', '#ffd60a', 1100, 4600, 1900,
      'M3 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0M9 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0'],

    ['anime', 'phoenix', 'Phoenix Rise', 'Two fists below your chin', '#ff5a36', 700, 5400, 1900,
      'M12 21c-4 0-6-3-6-6 0-4 4-5 4-9 3 2 3 4 3 5 1-1 2-2 2-4 2 3 3 5 3 8 0 3-2 6-6 6ZM2 8c3 1 4 3 5 5M22 8c-3 1-4 3-5 5'],
    ['anime', 'lotus', 'Lotus Bloom', 'Wrists together, hands fanned open', '#ff6fae', 700, 5200, 1800,
      'M12 5c3 3 3 9 0 13-3-4-3-10 0-13ZM12 18c-5 1-9-2-9-8 4 0 8 3 9 8ZM12 18c5 1 9-2 9-8-4 0-8 3-9 8Z'],
    ['anime', 'storm', 'Storm Step', 'Palms far apart, at the edges', '#32ade6', 750, 5000, 1800,
      'M7 15a4 4 0 1 1 1-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 15M13 12l-3 5h4l-3 5'],
    ['anime', 'lantern', 'Lantern Spirits', 'Hold a fist, then open your hand', '#ff9f0a', 0, 5800, 2000,
      'M9 5h6M9 19h6M9 5c-4 3-4 11 0 14M15 5c4 3 4 11 0 14M12 2v3M12 19v3M8 12h8'],
    ['anime', 'kaleido', 'Kaleidoscope', 'Two-finger seals, a little apart', '#af52de', 600, 5000, 1800,
      'M12 3l8 4.5v9L12 21l-8-4.5v-9ZM12 3v18M4 7.500l16 9M20 7.500l-16 9'],
    ['anime', 'slingshot', 'Slingshot', 'Pinch with both hands and pull apart', '#30d158', 0, 4400, 1700,
      'M12 22v-9M12 13C8 13 6 10 6 4M12 13c4 0 6-3 6-9M6 6c3 5 9 5 12 0'],
    ['anime', 'breaker', 'Fourth Wall', 'Punch toward the camera', '#ff3b30', 0, 4200, 1700,
      'M12 2l2 6 6-2-3 5 5 3-6 1 1 6-5-4-5 4 1-6-6-1 5-3-3-5 6 2Z'],
    ['anime', 'comet', 'Comet Ribbon', 'Two fingers, slash sideways', '#ff4fd8', 0, 4800, 1700,
      'M16 8a3.500 3.500 0 1 0 .01 0M13 11 3 21M11 8 4 13M16 15l-5 6'],
    ['anime', 'globe', 'Snow Globe', 'OK sign at your chest, like a tiny globe', '#5ac8fa', 750, 5800, 2000,
      'M12 2a8 8 0 1 0 .01 0M7 17l-2 5h14l-2-5M9 8h.01M14 7h.01M11 12h.01M15 11h.01'],
    ['anime', 'freeze', 'Time Freeze', 'Make a time-out T with your hands', '#64d2ff', 600, 5200, 1900,
      'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2'],

    ['exits', 'tv', 'TV Switch-Off', 'Thumbs down', '#8e8e93', 700, 3000, 1500,
      'M3 6h18v12H3zM8 21h8M9 3l3 3 3-3'],
    ['exits', 'code', 'Backspace', 'Rock sign: index and little finger up', '#5e5ce6', 650, 4600, 1700,
      'M8 5h13v14H8l-6-7zM12 9l6 6M18 9l-6 6'],
    ['exits', 'blackhole', 'Black Hole', 'Make an OK sign', '#ff9f0a', 700, 5000, 1900,
      'M12 9a3 3 0 1 0 .01 0M2 14c4-5 16-9 20-4-4 5-16 9-20 4Z'],
    ['exits', 'plane', 'Paper Plane', 'Wave goodbye', '#5ac8fa', 0, 5200, 1900,
      'M3 11l18-8-7 18-3-7ZM11 14l10-11'],
    ['exits', 'beamup', 'Saucer Lift', 'Point straight up, above your head', '#00c7be', 700, 4400, 1700,
      'M8 3h8M7 21h10M9 6v12M12 5v14M15 6v12'],
    ['exits', 'confetti', 'Confetti Pop', 'Hold up three fingers', '#ff2d55', 650, 4400, 1800,
      'M4 20l5-12 7 7ZM13 7c1-2 3-3 5-2M15 11c2-1 4-1 6 1M10 3l1 2'],
  ];

  const count = {};
  MCM.POWERS = LIST.map(([segment, id, name, gesture, color, hold, duration, back, icon]) => {
    const key = (count[segment] = (count[segment] || 0) + 1);
    return { segment, id, name, gesture, color, hold, duration, back, icon, key };
  });
  MCM.power = (id) => MCM.POWERS.find((p) => p.id === id);
  MCM.powersIn = (segment) => MCM.POWERS.filter((p) => p.segment === segment);
  // Alt+Shift+1..9, then Alt+Shift+- for a tenth power.
  MCM.keyCode = (p) => (p.key === 10 ? 'Minus' : `Digit${p.key}`);
  MCM.keyLabel = (p) => (p.key === 10 ? '-' : String(p.key));

  MCM.TAU = Math.PI * 2;
  MCM.clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  MCM.lerp = (a, b, t) => a + (b - a) * t;
  // Progress of t through the window [a, b], clamped to 0..1.
  MCM.span = (t, a, b) => MCM.clamp((t - a) / (b - a));
  MCM.smooth = (t) => {
    const x = MCM.clamp(t);
    return x * x * (3 - 2 * x);
  };
  MCM.easeOut = (t) => 1 - Math.pow(1 - MCM.clamp(t), 3);
  MCM.easeIn = (t) => Math.pow(MCM.clamp(t), 3);
  MCM.easeInOut = (t) => {
    const x = MCM.clamp(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
  // Overshoots, then settles: things that "land".
  MCM.backOut = (t, k = 1.7) => {
    const x = MCM.clamp(t) - 1;
    return 1 + (k + 1) * x * x * x + k * x * x;
  };
  // Damped spring from 0 to 1.
  MCM.spring = (t, bounce = 0.3, freq = 2.2) => {
    const x = MCM.clamp(t);
    if (x >= 1) return 1;
    return 1 - Math.exp(-x * (8 - bounce * 6)) * Math.cos(x * freq * Math.PI);
  };
  // A pulse that rises over [a, b] and falls over [b, c].
  MCM.pulse = (t, a, b, c) => (t <= a || t >= c ? 0 : t < b ? MCM.smooth((t - a) / (b - a)) : 1 - MCM.smooth((t - b) / (c - b)));
  // Deterministic pseudo-random in [0,1). Effects use it so they can play backwards.
  MCM.hash = (i, salt = 0) => {
    const s = Math.sin(i * 127.1 + salt * 311.7 + 0.5) * 43758.5453123;
    return s - Math.floor(s);
  };
  MCM.effects ||= {};
})();
