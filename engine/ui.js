// The control surface, styled after macOS: a floating orb, a window of powers,
// a countdown HUD, notification toasts and keyboard shortcuts. Built with DOM
// calls only (no innerHTML) so Meet's Trusted Types policy is happy.
(() => {
  const MCM = (globalThis.__MCM ||= {});

  const CSS = `
    .mcm-theme {
      --bg: rgba(34,34,38,.74); --solid: #232327; --text: #f5f5f7; --text2: rgba(235,235,245,.64); --text3: rgba(235,235,245,.42);
      --sep: rgba(255,255,255,.1); --fill: rgba(120,120,128,.24); --fill2: rgba(255,255,255,.06); --fill3: rgba(255,255,255,.11);
      --thumb: rgba(110,110,116,.92); --edge: rgba(255,255,255,.14); --accent: #0a84ff; --on: #30d158; --warn: #ff9f0a; --bad: #ff453a;
      color: var(--text); font: 13px/1.35 -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased; letter-spacing: -.005em; color-scheme: dark;
    }
    @media (prefers-color-scheme: light) {
      .mcm-theme { --bg: rgba(246,246,248,.78); --solid: #f2f2f5; --text: #1d1d1f; --text2: rgba(60,60,67,.72); --text3: rgba(60,60,67,.5);
        --sep: rgba(60,60,67,.14); --fill: rgba(120,120,128,.14); --fill2: rgba(255,255,255,.62); --fill3: #fff; --thumb: #fff;
        --edge: rgba(255,255,255,.75); --accent: #007aff; --on: #34c759; color-scheme: light; }
    }
    .mcm-theme *, .mcm-theme *::before, .mcm-theme *::after { box-sizing: border-box; }
    .mcm-theme button { font: inherit; color: inherit; letter-spacing: inherit; border: 0; margin: 0; cursor: default; -webkit-tap-highlight-color: transparent; }
    .mcm-theme :focus { outline: none; }
    .mcm-theme :focus-visible { box-shadow: 0 0 0 3.5px color-mix(in srgb, var(--accent) 65%, transparent); }
    .mcm-theme [hidden] { display: none !important; }
    .mcm-glass { background: var(--bg); -webkit-backdrop-filter: blur(40px) saturate(180%); backdrop-filter: blur(40px) saturate(180%);
      box-shadow: inset 0 0 0 .5px var(--edge), 0 0 0 .5px rgba(0,0,0,.45), 0 24px 70px rgba(0,0,0,.5), 0 4px 14px rgba(0,0,0,.24); }

    /* ---- segmented control ---- */
    .mcm-seg { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; padding: 2px; border-radius: 9px; background: var(--fill); }
    .mcm-seg-thumb { position: absolute; top: 2px; bottom: 2px; left: 2px; border-radius: 7px; background: var(--thumb);
      box-shadow: 0 3px 8px rgba(0,0,0,.14), 0 1px 1px rgba(0,0,0,.08); transition: transform .42s cubic-bezier(.32,.72,0,1); }
    .mcm-seg button { position: relative; background: none; padding: 4px 6px; border-radius: 7px; font-weight: 500; font-size: 12px; transition: opacity .12s; }
    .mcm-seg button[aria-selected="true"] { font-weight: 600; }
    .mcm-seg button:active { opacity: .55; }

    /* ---- power tiles ---- */
    .mcm-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 10px; }
    .mcm-grid.from-right { animation: mcm-right .32s cubic-bezier(.32,.72,0,1); }
    .mcm-grid.from-left { animation: mcm-left .32s cubic-bezier(.32,.72,0,1); }
    @keyframes mcm-right { from { opacity: 0; transform: translateX(18px); } }
    @keyframes mcm-left { from { opacity: 0; transform: translateX(-18px); } }
    .mcm-theme .mcm-tile { position: relative; display: flex; align-items: center; gap: 9px; min-height: 56px; padding: 8px 8px 8px 9px; overflow: hidden;
      text-align: left; border-radius: 11px; background: var(--fill2); box-shadow: inset 0 0 0 .5px var(--sep);
      transition: background-color .14s ease-out, transform .1s ease-out, box-shadow .14s ease-out; }
    .mcm-theme .mcm-tile:hover { background: var(--fill3); }
    .mcm-theme .mcm-tile:active { transform: scale(.965); }
    .mcm-theme .mcm-tile:focus-visible { box-shadow: 0 0 0 3.5px color-mix(in srgb, var(--accent) 65%, transparent); }
    .mcm-theme .mcm-tile.is-live, .mcm-theme .mcm-tile.is-playing { box-shadow: inset 0 0 0 1.5px var(--c); }
    .mcm-theme .mcm-tile.is-playing { background: color-mix(in srgb, var(--c) 22%, transparent); }
    .mcm-icon { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; color: #fff;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c) 82%, #fff), color-mix(in srgb, var(--c) 88%, #000));
      box-shadow: inset 0 .5px 0 rgba(255,255,255,.55), inset 0 0 0 .5px rgba(0,0,0,.18), 0 2px 5px rgba(0,0,0,.24); }
    .mcm-icon svg { width: 21px; height: 21px; filter: drop-shadow(0 1px 1px rgba(0,0,0,.3)); }
    .mcm-label { min-width: 0; display: block; }
    .mcm-label b { display: block; font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mcm-label small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--text2);
      font-size: 10.5px; line-height: 1.22; letter-spacing: .004em; }
    .mcm-progress { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--c); transform-origin: left; transform: scaleX(0); }
    .mcm-hint { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 34px; margin-top: 8px; color: var(--text2); font-size: 11px; }
    .mcm-theme kbd { flex: none; padding: 1px 6px; border-radius: 5px; background: var(--fill); font: 500 10.5px/1.6 -apple-system, system-ui, sans-serif; color: var(--text); }
    .mcm-compact .mcm-grid { grid-template-columns: repeat(5, 1fr); }
    .mcm-compact .mcm-tile { flex-direction: column; justify-content: center; min-height: 0; padding: 9px 2px; }
    .mcm-compact .mcm-label { display: none; }

    /* ---- orb ---- */
    .mcm-orb { position: fixed; width: 54px; height: 54px; padding: 0; border-radius: 50%; pointer-events: auto; touch-action: none; transition: transform .1s ease-out; }
    .mcm-theme .mcm-orb { display: grid; place-items: center; }
    .mcm-orb:active { transform: scale(.94); }
    .mcm-orb svg { width: 26px; height: 26px; }
    .mcm-orb::before { content: ""; position: absolute; inset: 2.5px; border-radius: 50%; padding: 3px; pointer-events: none;
      background: conic-gradient(var(--ring, #30d158) calc(var(--p, 0) * 1turn), transparent 0);
      -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; }
    .mcm-orb .mcm-dot { position: absolute; top: 3px; right: 3px; width: 11px; height: 11px; border-radius: 50%; background: var(--warn); box-shadow: 0 0 0 2px var(--solid); }
    .mcm-theme .mcm-return { position: fixed; display: flex; align-items: center; gap: 7px; padding: 8px 14px 8px 11px; border-radius: 99px; pointer-events: auto;
      font-weight: 600; white-space: nowrap; animation: mcm-pop .34s cubic-bezier(.32,.72,0,1); }
    .mcm-return i { width: 8px; height: 8px; border-radius: 50%; background: var(--on); animation: mcm-pulse 1.6s ease-in-out infinite; }
    @keyframes mcm-pulse { 50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--on) 30%, transparent); } }
    @keyframes mcm-pop { from { opacity: 0; transform: scale(.9); filter: blur(5px); } }

    /* ---- window ---- */
    .mcm-window { position: fixed; width: 368px; max-height: calc(100vh - 20px); display: flex; flex-direction: column; border-radius: 14px; pointer-events: auto;
      transform-origin: var(--ox, 0) var(--oy, 100%); transition: opacity .24s ease-out, transform .32s cubic-bezier(.32,.72,0,1), filter .24s ease-out; }
    .mcm-window.is-closed { opacity: 0; transform: scale(.86); filter: blur(8px); pointer-events: none; visibility: hidden;
      transition: opacity .16s ease-out, transform .2s ease-in, filter .16s ease-out, visibility 0s .2s; }
    .mcm-titlebar { position: relative; display: flex; align-items: center; height: 40px; padding: 0 10px 0 13px; flex: none; touch-action: none; user-select: none; }
    .mcm-title { position: absolute; left: 70px; right: 70px; text-align: center; font-size: 13px; font-weight: 600; pointer-events: none; white-space: nowrap; }
    .mcm-lights { display: flex; gap: 8px; }
    .mcm-theme .mcm-light { display: grid; place-items: center; width: 12px; height: 12px; padding: 0; border-radius: 50%; background: var(--l);
      box-shadow: inset 0 0 0 .5px rgba(0,0,0,.25); color: rgba(0,0,0,.55); font: 700 10px/1 system-ui, sans-serif; }
    .mcm-light span { opacity: 0; transform: translateY(-.5px); }
    .mcm-lights:hover span, .mcm-light:focus-visible span { opacity: 1; }
    .mcm-light:active { filter: brightness(.78); }
    .mcm-theme .mcm-tool { margin-left: auto; display: grid; place-items: center; width: 28px; height: 26px; padding: 0; border-radius: 6px; background: none; color: var(--text2); }
    .mcm-tool:hover, .mcm-tool[aria-pressed="true"] { background: var(--fill); color: var(--text); }
    .mcm-tool svg { width: 16px; height: 16px; }
    .mcm-body { overflow: auto; padding: 2px 14px 12px; overscroll-behavior: contain; }
    .mcm-shaded .mcm-body { display: none; }
    .mcm-status { display: flex; gap: 6px; margin-bottom: 10px; }
    .mcm-chip { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 4px 6px; border-radius: 99px; background: var(--fill2);
      box-shadow: inset 0 0 0 .5px var(--sep); color: var(--text2); font-size: 10.5px; white-space: nowrap; }
    .mcm-chip i { width: 7px; height: 7px; border-radius: 50%; background: var(--text3); }
    .mcm-chip.ok i { background: var(--on); }
    .mcm-chip.wait i { background: var(--warn); }
    .mcm-chip.bad i { background: var(--bad); }
    .mcm-actions { display: flex; gap: 7px; margin-bottom: 10px; }
    .mcm-theme .mcm-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 30px; border-radius: 8px; font-weight: 500; font-size: 12.5px;
      background: var(--fill); box-shadow: inset 0 .5px 0 rgba(255,255,255,.12); transition: transform .1s ease-out, filter .1s ease-out; }
    .mcm-btn:active { transform: scale(.97); filter: brightness(.86); }
    .mcm-theme .mcm-btn.primary { background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 88%, #fff), var(--accent)); color: #fff;
      box-shadow: inset 0 .5px 0 rgba(255,255,255,.35), 0 1px 3px rgba(0,0,0,.25); }
    .mcm-theme .mcm-btn.go { background: var(--on); color: #05240f; font-weight: 600; }
    .mcm-btn svg { width: 15px; height: 15px; }

    /* ---- settings ---- */
    .mcm-group { margin: 0 0 12px; border-radius: 10px; background: var(--fill2); box-shadow: inset 0 0 0 .5px var(--sep); }
    .mcm-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 11px; }
    .mcm-row + .mcm-row { border-top: .5px solid var(--sep); }
    .mcm-row small { display: block; color: var(--text2); font-size: 10.5px; }
    .mcm-switch { appearance: none; -webkit-appearance: none; flex: none; position: relative; width: 36px; height: 22px; margin: 0; border-radius: 99px; background: var(--fill);
      box-shadow: inset 0 0 0 .5px var(--sep); transition: background-color .2s ease-out; }
    .mcm-switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff;
      box-shadow: 0 1px 3px rgba(0,0,0,.35); transition: transform .3s cubic-bezier(.32,.72,0,1), width .15s ease-out; }
    .mcm-switch:checked { background: var(--on); }
    .mcm-switch:checked::after { transform: translateX(14px); }
    .mcm-switch:active::after { width: 21px; }
    .mcm-switch:checked:active::after { transform: translateX(11px); }
    .mcm-theme .mcm-link { display: block; width: 100%; padding: 8px 11px; background: none; text-align: left; color: var(--accent); }
    .mcm-foot { padding-top: 8px; border-top: .5px solid var(--sep); color: var(--text3); font-size: 10.5px; text-align: center; }

    /* ---- countdown HUD, toasts, leave banner ---- */
    .mcm-hud { position: fixed; inset: 0; display: grid; place-items: center; background: rgba(0,0,0,.28); }
    .mcm-hud-card { display: grid; justify-items: center; gap: 12px; padding: 26px 34px 22px; border-radius: 26px; text-align: center; animation: mcm-pop .34s cubic-bezier(.32,.72,0,1); }
    .mcm-dial { position: relative; display: grid; place-items: center; width: 132px; height: 132px; }
    .mcm-dial svg { position: absolute; inset: 0; transform: rotate(-90deg); }
    .mcm-dial circle { fill: none; stroke-width: 7; stroke-linecap: round; }
    .mcm-dial .track { stroke: var(--fill); }
    .mcm-dial .arc { stroke: var(--accent); stroke-dasharray: 351.9; transition: stroke-dashoffset 1s linear; }
    .mcm-dial b { font-size: 64px; font-weight: 300; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
    .mcm-hud-card p { margin: 0; max-width: 240px; font-size: 14px; font-weight: 500; }
    .mcm-toasts { position: fixed; top: 14px; right: 14px; display: flex; flex-direction: column; gap: 9px; width: min(340px, calc(100vw - 28px)); }
    .mcm-toast { display: flex; gap: 10px; align-items: center; padding: 11px 13px; border-radius: 16px; pointer-events: auto;
      animation: mcm-in .42s cubic-bezier(.32,.72,0,1); transition: opacity .2s ease-out, transform .2s ease-out; }
    .mcm-toast.is-leaving { opacity: 0; transform: translateX(30px); }
    @keyframes mcm-in { from { opacity: 0; transform: translateX(110%); } }
    .mcm-toast .mcm-icon { --c: #5e5ce6; width: 32px; height: 32px; border-radius: 8px; }
    .mcm-toast b { display: block; font-size: 12px; }
    .mcm-toast span { font-size: 12px; color: var(--text); }
    .mcm-leave { position: fixed; left: 50%; bottom: 110px; translate: -50% 0; display: flex; align-items: center; gap: 14px; padding: 9px 10px 9px 18px; border-radius: 99px;
      pointer-events: auto; font-weight: 500; white-space: nowrap; animation: mcm-pop .3s cubic-bezier(.32,.72,0,1); }
    .mcm-theme .mcm-leave button { padding: 5px 13px; border-radius: 99px; background: var(--bad); color: #fff; font-weight: 600; }

    @media (prefers-reduced-motion: reduce) {
      .mcm-theme *, .mcm-theme *::after { animation-name: mcm-fade !important; animation-duration: .2s !important; animation-iteration-count: 1 !important; }
      .mcm-window, .mcm-window.is-closed { transform: none; filter: none; transition: opacity .2s ease, visibility 0s .2s; }
      .mcm-window:not(.is-closed) { transition: opacity .2s ease; }
      .mcm-seg-thumb, .mcm-switch::after { transition: none; }
    }
    @keyframes mcm-fade { from { opacity: 0; } }
    @media (prefers-reduced-transparency: reduce) { .mcm-glass { background: var(--solid); -webkit-backdrop-filter: none; backdrop-filter: none; } }
    @media (prefers-contrast: more) { .mcm-theme { --sep: rgba(127,127,127,.7); --text2: var(--text); } .mcm-glass { background: var(--solid); } }
  `;

  const ICONS = {
    bolt: 'M13 2 4.5 13.5H11L9.5 22 19 10h-6.5Z',
    sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
    camera: 'M4 8h3l2-2.5h6L17 8h3v11H4ZM12 10.5a3 3 0 1 0 .01 0',
    back: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6',
  };

  const MAC = /Mac/.test(globalThis.navigator?.platform || '');
  const shortcut = (key) => (MAC ? `⌥⇧${key}` : `Alt+Shift+${key}`);

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
  }

  function shape(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function icon(path, { filled = false } = {}) {
    const svg = shape('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    svg.append(shape('path', {
      d: path, fill: filled ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': filled ? 1 : 1.8,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }));
    return svg;
  }

  let sheet;
  function styleSheet() {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    return sheet;
  }

  // Segmented control, tiles and a description line. Shared with the practice page.
  function createDeck(studio) {
    const thumb = el('span', { class: 'mcm-seg-thumb' });
    thumb.style.width = `calc((100% - 4px) / ${MCM.SEGMENTS.length})`;
    const tabs = MCM.SEGMENTS.map((s) => el('button', { role: 'tab', type: 'button', 'data-segment': s.id, onclick: () => studio.set('segment', s.id) }, s.name));
    const seg = el('div', { class: 'mcm-seg', role: 'tablist', 'aria-label': 'Segment' }, thumb, ...tabs);
    seg.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const i = (MCM.SEGMENTS.findIndex((s) => s.id === studio.settings.segment) + step + tabs.length) % tabs.length;
      studio.set('segment', MCM.SEGMENTS[i].id);
      tabs[i].focus();
      e.preventDefault();
    });

    const grid = el('div', { class: 'mcm-grid' });
    const hintText = el('span');
    const hintKey = el('kbd');
    const hint = el('div', { class: 'mcm-hint' }, hintText, hintKey);
    const describe = (p) => {
      hintText.textContent = p ? `${p.name}: ${p.gesture}.` : 'Hold a gesture until the ring fills, or click a power. Thumbs up brings you back.';
      hintKey.textContent = p ? shortcut(MCM.keyLabel(p)) : '';
      hintKey.hidden = !p;
    };
    describe();

    let shown = null;
    let tiles = new Map();
    const render = (segment) => {
      const from = shown && MCM.SEGMENTS.findIndex((s) => s.id === shown);
      const to = MCM.SEGMENTS.findIndex((s) => s.id === segment);
      shown = segment;
      tiles = new Map();
      grid.replaceChildren(...MCM.powersIn(segment).map((p) => {
        const bar = el('span', { class: 'mcm-progress' });
        const tile = el('button', {
          class: 'mcm-tile', type: 'button', 'data-power': p.id, title: `${p.name}: ${p.gesture}`,
          'aria-label': `${p.name}. Gesture: ${p.gesture}. Shortcut: ${shortcut(MCM.keyLabel(p))}.`,
          onclick: () => studio.cast(p.id), onpointerenter: () => describe(p), onpointerleave: () => describe(),
          onfocus: () => describe(p), onblur: () => describe(),
        }, el('span', { class: 'mcm-icon' }, icon(p.icon)), el('span', { class: 'mcm-label' }, el('b', {}, p.name), el('small', {}, p.gesture)), bar);
        tile.style.setProperty('--c', p.color);
        tiles.set(p.id, { tile, bar });
        return tile;
      }));
      grid.classList.remove('from-left', 'from-right');
      if (from !== null) {
        void grid.offsetWidth; // restart the slide
        grid.classList.add(to > from ? 'from-right' : 'from-left');
      }
      describe();
      thumb.style.transform = `translateX(${to * 100}%)`;
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === to));
        tab.tabIndex = i === to ? 0 : -1;
      });
    };

    studio.on('status', (s) => {
      if (s.segment !== shown) render(s.segment);
      for (const [id, { tile }] of tiles) tile.classList.toggle('is-playing', s.state !== 'idle' && s.power === id);
    });
    studio.on('candidate', ({ id, progress }) => {
      for (const [power, { tile, bar }] of tiles) {
        tile.classList.toggle('is-live', power === id);
        bar.style.transform = `scaleX(${power === id ? progress : 0})`;
      }
    });
    render(studio.settings.segment);
    return { node: el('div', { class: 'mcm-deck' }, seg, grid, hint) };
  }

  // Countdown, toasts and the leave banner live in a click-through layer.
  function createOverlay(studio, { leaveCall } = {}) {
    const host = el('div', { id: 'mcm-root' });
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.adoptedStyleSheets = [styleSheet()];
    const root = el('div', { class: 'mcm-theme' });
    shadow.append(root);
    // Keys pressed on our controls must not reach the meeting page's shortcuts.
    for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

    const number = el('b');
    const caption = el('p');
    const dial = shape('svg', { viewBox: '0 0 132 132', 'aria-hidden': 'true' });
    const arc = shape('circle', { class: 'arc', cx: 66, cy: 66, r: 56 });
    dial.append(shape('circle', { class: 'track', cx: 66, cy: 66, r: 56 }), arc);
    const hud = el('div', { class: 'mcm-hud', role: 'status', hidden: '' },
      el('div', { class: 'mcm-hud-card mcm-glass' }, el('div', { class: 'mcm-dial' }, dial, number), caption));
    const toasts = el('div', { class: 'mcm-toasts', 'aria-live': 'polite' });
    root.append(hud, toasts);

    let total = 0;
    studio.on('countdown', (s) => {
      hud.hidden = s === null;
      if (s === null) {
        total = 0;
        return;
      }
      total = Math.max(total, s);
      number.textContent = s || '';
      if (!s) number.append(icon(ICONS.camera));
      arc.style.strokeDashoffset = String(351.9 * (1 - (total ? Math.max(0, s - 1) / total : 0)));
      caption.textContent = s ? 'Step completely out of the frame' : 'Capturing. Stay out…';
    });

    studio.on('toast', (text) => {
      if ([...toasts.children].some((t) => t.dataset.text === text)) return;
      const toast = el('div', { class: 'mcm-toast mcm-glass', role: 'status' },
        el('span', { class: 'mcm-icon' }, icon(ICONS.bolt, { filled: true })),
        el('div', {}, el('b', {}, 'Main Character Mode'), el('span', {}, text)));
      toast.dataset.text = text;
      toasts.append(toast);
      while (toasts.children.length > 3) toasts.firstChild.remove();
      setTimeout(() => toast.classList.add('is-leaving'), 4600);
      setTimeout(() => toast.remove(), 4900);
    });

    // Optionally hang up once you have vanished, with time to change your mind.
    let banner = null;
    let timer = null;
    let lastState = 'idle';
    const cancel = () => {
      clearInterval(timer);
      banner?.remove();
      banner = timer = null;
    };
    studio.on('status', (s) => {
      const arrived = s.state === 'gone' && lastState !== 'gone';
      lastState = s.state;
      if (s.state !== 'gone' || !s.autoLeave) return cancel();
      if (!arrived || !leaveCall || banner) return;
      let left = 3;
      const text = el('span', {}, `Leaving the call in ${left}…`);
      banner = el('div', { class: 'mcm-leave mcm-glass', role: 'alert' }, text, el('button', { type: 'button', onclick: cancel }, 'Stay'));
      root.append(banner);
      timer = setInterval(() => {
        if (--left > 0) {
          text.textContent = `Leaving the call in ${left}…`;
          return;
        }
        cancel();
        if (!leaveCall()) studio.toast('I could not find the Leave button. Leave the call by hand.');
      }, 1000);
    });
    return { host, root };
  }

  const store = {
    get(key) {
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* storage blocked: the position just isn't remembered */
      }
    },
  };

  // Call `move(x, y)` while the handle is dragged. Returns whether it moved.
  function draggable(handle, start, move, end) {
    let drag = null;
    let moved = false;
    handle.addEventListener('pointerdown', (e) => {
      if (e.button || (e.target !== handle && e.target.closest('button'))) return;
      const at = start();
      drag = { dx: e.clientX - at.x, dy: e.clientY - at.y, x: e.clientX, y: e.clientY };
      moved = false;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!drag) return;
      moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
      if (moved) move(e.clientX - drag.dx, e.clientY - drag.dy);
    });
    const stop = () => {
      if (drag && moved) end?.();
      drag = null;
    };
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
    return () => moved;
  }

  function mount(studio, { openPractice, leaveCall } = {}) {
    const { host, root } = createOverlay(studio, { leaveCall });
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    // ---- orb ----
    const dot = el('span', { class: 'mcm-dot' });
    const bolt = icon(ICONS.bolt, { filled: true });
    bolt.style.color = '#ffd60a';
    const orb = el('button', { class: 'mcm-orb mcm-glass', type: 'button', 'aria-label': 'Main Character Mode', title: `Main Character Mode (${shortcut('M')})` }, bolt, dot);
    const comeBack = el('button', { class: 'mcm-return mcm-glass', type: 'button', hidden: '', onclick: () => studio.comeBack() }, el('i'), 'Come back');

    // ---- window ----
    const light = (color, symbol, label, run) => {
      const b = el('button', { class: 'mcm-light', type: 'button', 'aria-label': label, title: label, onclick: run }, el('span', {}, symbol));
      b.style.setProperty('--l', color);
      return b;
    };
    const gear = el('button', { class: 'mcm-tool', type: 'button', 'aria-label': 'Settings', title: 'Settings', 'aria-pressed': 'false' }, icon(ICONS.sliders));
    const titlebar = el('div', { class: 'mcm-titlebar' },
      el('div', { class: 'mcm-lights' },
        light('#ff5f57', '×', 'Close', () => toggle(false)),
        light('#febc2e', '−', 'Collapse', () => {
          panel.classList.toggle('mcm-shaded');
          place();
        }),
        light('#28c840', '+', 'Compact or full tiles', () => {
          panel.classList.remove('mcm-shaded');
          store.set('mcm.compact', panel.classList.toggle('mcm-compact'));
          place();
        })),
      el('div', { class: 'mcm-title' }, 'Main Character Mode'),
      gear);

    const chips = {};
    for (const key of ['camera', 'tracker', 'plate']) chips[key] = el('span', { class: 'mcm-chip' }, el('i'), el('span'));
    const chip = (key, state, text) => {
      chips[key].className = `mcm-chip ${state}`;
      chips[key].lastChild.textContent = text;
    };
    const capture = el('button', { class: 'mcm-btn primary', type: 'button', title: shortcut('C'), onclick: () => { toggle(false); studio.captureBackground(); } });
    const back = el('button', { class: 'mcm-btn', type: 'button', title: shortcut('0'), onclick: () => studio.comeBack() }, icon(ICONS.back), 'Come Back');
    const main = el('div', {},
      el('div', { class: 'mcm-status' }, chips.camera, chips.tracker, chips.plate),
      el('div', { class: 'mcm-actions' }, capture, back),
      createDeck(studio).node);

    const switches = new Map();
    const row = (name, title, detail) => {
      const input = el('input', { class: 'mcm-switch', type: 'checkbox', role: 'switch', 'aria-label': title, onchange: (e) => studio.set(name, e.target.checked) });
      switches.set(name, input);
      return el('label', { class: 'mcm-row' }, el('span', {}, title, detail ? el('small', {}, detail) : ''), input);
    };
    const settings = el('div', { hidden: '' },
      el('div', { class: 'mcm-group' }, row('gestures', 'Hand gestures', `Toggle with ${shortcut('G')}`), row('enabled', 'Effects', 'Off sends your plain camera')),
      el('div', { class: 'mcm-group' }, row('shake', 'Camera shake'), row('softFlash', 'Soft flashes', 'Dims the bright bursts of light')),
      leaveCall ? el('div', { class: 'mcm-group' }, row('autoLeave', 'Leave after vanishing', 'Hangs up 3 seconds after you are gone. You can cancel.')) : '',
      openPractice ? el('div', { class: 'mcm-group' }, el('button', { class: 'mcm-link', type: 'button', onclick: openPractice }, 'Open the practice room')) : '');
    gear.addEventListener('click', () => {
      const open = settings.hidden;
      settings.hidden = !open;
      main.hidden = open;
      gear.setAttribute('aria-pressed', String(open));
      panel.classList.remove('mcm-shaded');
      place();
    });

    const body = el('div', { class: 'mcm-body' }, main, settings, el('div', { class: 'mcm-foot' }, 'Video is processed on this computer and never uploaded.'));
    const panel = el('div', { class: 'mcm-window mcm-glass is-closed', role: 'dialog', 'aria-label': 'Main Character Mode' }, titlebar, body);
    if (store.get('mcm.compact')) panel.classList.add('mcm-compact');
    panel.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      toggle(false);
      orb.focus();
    });
    root.append(orb, comeBack, panel);

    // ---- placement ----
    let spot = store.get('mcm.button') || { x: 18, y: innerHeight - 170 };
    let moved = null; // where the user dragged the window, if they did
    const open = () => !panel.classList.contains('is-closed');
    function place() {
      const x = clamp(spot.x, 8, Math.max(8, innerWidth - 62));
      const y = clamp(spot.y, 8, Math.max(8, innerHeight - 62));
      Object.assign(orb.style, { left: `${x}px`, top: `${y}px` });
      const right = x > innerWidth / 2;
      Object.assign(comeBack.style, right
        ? { left: 'auto', right: `${innerWidth - x + 8}px`, top: `${y + 9}px` }
        : { right: 'auto', left: `${x + 62}px`, top: `${y + 9}px` });
      const width = panel.offsetWidth || 368;
      const height = panel.offsetHeight || 560;
      const want = moved || { x: right ? x + 54 - width : x, y: y - height - 10 < 8 ? y + 64 : y - height - 10 };
      const px = clamp(want.x, 8, Math.max(8, innerWidth - width - 8));
      const py = clamp(want.y, 8, Math.max(8, innerHeight - height - 8));
      Object.assign(panel.style, { left: `${px}px`, top: `${py}px` });
      panel.style.setProperty('--ox', `${x + 27 - px}px`);
      panel.style.setProperty('--oy', `${y + 27 - py}px`);
    }
    function toggle(show = !open()) {
      if (show) place();
      panel.classList.toggle('is-closed', !show);
      orb.setAttribute('aria-expanded', String(show));
    }
    const dragged = draggable(orb, () => ({ x: orb.offsetLeft, y: orb.offsetTop }), (x, y) => {
      spot = { x, y };
      moved = null;
      place();
    }, () => store.set('mcm.button', spot));
    orb.addEventListener('click', (e) => {
      if (!e.detail || !dragged()) toggle(); // keyboard clicks have no detail
    });
    draggable(titlebar, () => ({ x: panel.offsetLeft, y: panel.offsetTop }), (x, y) => {
      moved = { x, y };
      place();
    });
    addEventListener('resize', place);

    // ---- state ----
    studio.on('status', (s) => {
      chip('camera', s.camera ? 'ok' : '', s.camera ? 'Camera on' : 'Camera off');
      chip('tracker', s.tracker === 'ready' ? 'ok' : s.tracker === 'loading' ? 'wait' : s.tracker === 'error' ? 'bad' : '',
        { ready: 'Tracking', loading: 'Loading…', error: 'Tracking failed', off: 'Tracking idle' }[s.tracker]);
      chip('plate', s.plate ? 'ok' : 'wait', s.plate ? 'Background' : 'No background');
      capture.replaceChildren(icon(ICONS.camera), s.plate ? 'Recapture' : 'Capture Background');
      capture.classList.toggle('primary', !s.plate);
      back.classList.toggle('go', s.state === 'gone');
      comeBack.hidden = s.state !== 'gone';
      dot.hidden = !s.camera || s.plate;
      for (const [name, input] of switches) input.checked = !!s[name];
    });
    studio.on('candidate', ({ id, progress }) => {
      orb.style.setProperty('--p', id ? progress.toFixed(2) : 0);
      if (id) orb.style.setProperty('--ring', MCM.power(id)?.color || '#30d158');
    });

    // Meet rebuilds parts of the page; keep the controls attached.
    const attach = () => {
      if (document.documentElement && !host.isConnected) {
        document.documentElement.append(host);
        place();
      }
    };
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', attach, { once: true });
    else attach();
    setInterval(attach, 2000);
    studio.status();
    return { toggle };
  }

  function installHotkeys(studio, { toggleMenu } = {}) {
    const say = (text) => studio.toast(text);
    addEventListener('keydown', (e) => {
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const power = MCM.powersIn(studio.settings.segment).find((p) => e.code === MCM.keyCode(p));
      if (power) studio.cast(power.id);
      else if (e.code === 'Digit0') studio.comeBack();
      else if (e.code === 'KeyC') studio.captureBackground();
      else if (e.code === 'KeyS') {
        const i = MCM.SEGMENTS.findIndex((s) => s.id === studio.settings.segment);
        const next = MCM.SEGMENTS[(i + 1) % MCM.SEGMENTS.length];
        studio.set('segment', next.id);
        say(`${next.name} powers selected`);
      } else if (e.code === 'KeyG') {
        studio.set('gestures', !studio.settings.gestures);
        say(`Hand gestures ${studio.settings.gestures ? 'on' : 'off'}`);
      } else if (e.code === 'KeyM' && toggleMenu) toggleMenu();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
  }

  MCM.ui = { el, icon, ICONS, shortcut, styleSheet, createDeck, createOverlay, mount, installHotkeys };
})();
