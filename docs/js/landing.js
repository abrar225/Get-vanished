// Landing page: kinetic headlines, embers, the live stages and the power lab.
(() => {
  const MCM = globalThis.__MCM;
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
  };
  const svgIcon = (path) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', path);
    svg.append(p);
    return svg;
  };

  // ---- headlines rise letter by letter ----
  document.querySelectorAll('[data-split]').forEach((line) => {
    const text = line.textContent;
    line.setAttribute('aria-label', text);
    let n = 0;
    line.replaceChildren(...text.split(' ').map((word) => {
      const w = el('span', { class: 'word', 'aria-hidden': 'true' });
      for (const ch of word) {
        const c = el('span', { class: 'ch' }, ch);
        c.style.setProperty('--i', n++);
        w.append(c);
      }
      return w;
    }).flatMap((w, i) => (i ? [' ', w] : [w])));
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      line.classList.add('in');
      observer.disconnect();
    }).observe(line);
  });

  // ---- marquee ----
  const row = (list) => {
    const chips = () => list.map((p) => {
      const chip = el('span', { class: 'chip' }, svgIcon(p.icon), p.name);
      chip.style.setProperty('--c', p.color);
      return chip;
    });
    return [...chips(), ...chips()];
  };
  $('marquee-a').append(...row(MCM.POWERS.slice(0, 12)));
  $('marquee-b').append(...row(MCM.POWERS.slice(12)));

  // ---- live stages ----
  const unsupported = (e) => {
    const screen = e.target.closest('.screen');
    screen.querySelector('.nogl').hidden = false;
    screen.classList.add('broken');
  };
  document.addEventListener('unsupported', unsupported);

  const SHOW = ['portal', 'phoenix', 'mask', 'comet', 'blackhole', 'lotus', 'optic', 'beamup', 'bifrost', 'confetti'];
  let turn = 0;
  let hero;
  let lab;
  try {
    hero = new Theatre($('hero-stage'), {
      onPower: (p) => {
        $('hero-name').textContent = p.name;
        $('hero-gesture').textContent = p.gesture;
        $('hero-call').style.setProperty('--c', p.color);
      },
      onEnd: () => hero.play(SHOW[++turn % SHOW.length]),
    });
    hero.onProgress = (k) => ($('hero-progress').style.transform = `scaleX(${k})`);
    lab = new Theatre($('lab-stage'), { onEnd: (p) => lab.play(p.id) });
  } catch (error) {
    console.warn(error);
    document.querySelectorAll('.screen').forEach((s) => unsupported({ target: s }));
  }
  hero?.play(SHOW[0]);
  if (still) hero?.pause(true);
  const pause = $('hero-pause');
  const paintPause = (paused) => {
    pause.textContent = paused ? '▶' : '❚❚';
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
  };
  paintPause(still);
  pause.addEventListener('click', () => {
    if (!hero) return;
    hero.pause(!hero.paused);
    paintPause(hero.paused);
  });
  $('hero-next').addEventListener('click', () => {
    hero?.play(SHOW[++turn % SHOW.length]);
    if (hero?.paused) {
      hero.pause(false);
      paintPause(false);
    }
  });

  // ---- power lab ----
  let segment = 'heroes';
  let chosen = 'optic';
  const tabs = $('tabs');
  const cards = $('cards');

  const choose = (p, play = true) => {
    chosen = p.id;
    $('lab-name').textContent = p.name;
    $('lab-gesture').textContent = p.gesture;
    $('lab-try').setAttribute('href', `demo.html#${p.id}`);
    $('powers').style.setProperty('--c', p.color);
    for (const card of cards.children) card.setAttribute('aria-pressed', String(card.dataset.power === chosen));
    if (play) lab?.play(p.id);
  };

  const list = () => {
    for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.segment === segment));
    cards.replaceChildren(...MCM.powersIn(segment).map((p, i) => {
      const card = el('button', { type: 'button', class: 'power', 'data-power': p.id, 'aria-pressed': String(p.id === chosen), onclick: () => {
        choose(p);
        if (innerWidth < 960) $('lab-stage').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
      } },
      el('img', { src: `img/fx/${p.id}.webp`, alt: '', width: '480', height: '270', loading: 'lazy' }),
      el('span', {}, svgIcon(p.icon), el('b', {}, p.name)));
      card.style.setProperty('--c', p.color);
      card.style.setProperty('--i', i);
      return card;
    }));
  };
  tabs.append(...MCM.SEGMENTS.map((s) => el('button', { type: 'button', role: 'tab', 'data-segment': s.id, onclick: () => {
    segment = s.id;
    list();
    choose(MCM.powersIn(segment)[0]);
  } }, `${s.name} · ${MCM.powersIn(s.id).length}`)));
  list();
  choose(MCM.power(chosen), false);
  // Start the lab only when it scrolls into view.
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    lab?.play(chosen);
    if (still) lab?.pause(false);
  }, { rootMargin: '100px' }).observe($('lab-stage'));

  // ---- copy buttons ----
  document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
    const label = button.querySelector('span');
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Select and copy';
    }
    setTimeout(() => (label.textContent = 'Copy'), 1800);
  }));

  if (still || !matchMedia('(pointer: fine)').matches) return embers();

  // ---- pointer effects: tilt, spotlight, magnetic buttons ----
  document.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--rx', `${(0.5 - y) * 6}deg`);
      card.style.setProperty('--ry', `${(x - 0.5) * 8}deg`);
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
  document.querySelectorAll('.magnetic').forEach((button) => {
    button.addEventListener('pointermove', (e) => {
      const r = button.getBoundingClientRect();
      button.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.18}px ${(e.clientY - r.top - r.height / 2) * 0.3}px`;
    });
    button.addEventListener('pointerleave', () => (button.style.translate = '0 0'));
  });
  embers();

  // ---- drifting embers behind everything ----
  function embers() {
    const canvas = $('embers');
    const g = canvas.getContext('2d');
    const colors = ['#c44bff', '#ff4fd8', '#ff9f0a', '#5ac8fa', '#30d158'];
    let dots = [];
    const pointer = { x: -999, y: -999 };
    const size = () => {
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      dots = Array.from({ length: Math.min(90, Math.round(innerWidth / 16)) }, (_, i) => ({
        x: MCM.hash(i, 1) * innerWidth,
        y: MCM.hash(i, 2) * innerHeight,
        r: 0.6 + MCM.hash(i, 3) * 1.8,
        v: 8 + MCM.hash(i, 4) * 22,
        c: colors[i % colors.length],
        p: MCM.hash(i, 5) * MCM.TAU,
      }));
    };
    size();
    addEventListener('resize', size);
    addEventListener('pointermove', (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }), { passive: true });
    let last = performance.now();
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, canvas.width, canvas.height);
      for (const d of dots) {
        d.y -= d.v * dt;
        d.x += Math.sin(now / 1400 + d.p) * 6 * dt;
        const dx = d.x - pointer.x;
        const dy = d.y - pointer.y;
        const near = Math.hypot(dx, dy);
        if (near < 120 && near > 1) {
          d.x += (dx / near) * (120 - near) * dt * 2;
          d.y += (dy / near) * (120 - near) * dt * 2;
        }
        if (d.y < -8) {
          d.y = canvas.height + 8;
          d.x = Math.random() * canvas.width;
        }
        g.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now / 600 + d.p));
        g.fillStyle = d.c;
        g.beginPath();
        g.arc(d.x, d.y, d.r, 0, MCM.TAU);
        g.fill();
      }
      if (!still) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
})();
