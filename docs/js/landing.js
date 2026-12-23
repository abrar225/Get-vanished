// Landing page: ticker, headlines, the live stages, the carousel, hotspots,
// timeline and quiz.
(() => {
  const MCM = globalThis.__MCM;
  const $ = (id) => document.getElementById(id);
  const all = (selector) => document.querySelectorAll(selector);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smooth = still ? 'auto' : 'smooth';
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

  // ---- repeating strips ----
  const repeat = (target, items, times) => {
    for (let i = 0; i < times; i++) target.append(...items());
  };
  repeat($('ticker'), () => [el('span', {}, 'A home for dramatic exits'), el('b', {}, '✦')], 12);
  repeat($('facts'), () => [['24', 'exits to choose from'], ['0', 'videos uploaded'], ['1', 'thumbs up to return'], ['$0', 'to use']]
    .map(([n, t]) => el('span', {}, el('i', {}), el('b', {}, n), el('small', {}, t))), 4);

  // ---- headlines rise letter by letter ----
  all('[data-split]').forEach((line) => {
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

  // ---- words sliding along the wave ----
  const wave = $('wave-text');
  if (!still) {
    addEventListener('scroll', () => wave.setAttribute('startOffset', String(-((scrollY * 0.45) % 1100))), { passive: true });
  }

  // ---- live stages ----
  document.addEventListener('unsupported', (e) => {
    const screen = e.target.closest('.screen');
    screen.querySelector('.nogl').hidden = false;
    screen.classList.add('broken');
  });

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
    all('.screen').forEach((s) => s.dispatchEvent(new CustomEvent('unsupported', { bubbles: true })));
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
    if (!hero) return;
    hero.pause(false);
    paintPause(false);
    hero.play(SHOW[++turn % SHOW.length]);
  });

  // ---- the collection ----
  let segment = 'heroes';
  let chosen = 'optic';
  let started = false;
  const tabs = $('tabs');
  const cards = $('cards');

  const choose = (p, play = true) => {
    chosen = p.id;
    $('lab-name').textContent = p.name;
    $('lab-gesture').textContent = p.gesture;
    $('lab-try').setAttribute('href', `demo.html#${p.id}`);
    $('lab').style.setProperty('--c', p.color);
    for (const card of cards.children) card.classList.toggle('on', card.dataset.power === chosen);
    if (play) {
      started = true;
      lab?.play(p.id);
    }
  };
  const watch = (p) => {
    choose(p);
    // Bring the stage into view only when it is not already on screen.
    const box = $('lab').getBoundingClientRect();
    if (box.top < 70 || box.bottom > innerHeight) $('exits').scrollIntoView({ behavior: smooth, block: 'start' });
  };

  const scrub = () => {
    const room = cards.scrollWidth - cards.clientWidth;
    const size = cards.scrollWidth ? cards.clientWidth / cards.scrollWidth : 1;
    $('scrub').style.width = `${size * 100}%`;
    $('scrub').style.transform = `translateX(${room > 0 ? (cards.scrollLeft / room) * (1 / size - 1) * 100 : 0}%)`;
  };

  const list = (next) => {
    segment = next;
    for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.segment === segment));
    cards.replaceChildren(...MCM.powersIn(segment).map((p, i) => {
      const card = el('article', { class: 'product', 'data-power': p.id, onclick: () => watch(p) },
        el('div', { class: 'thumb' }, el('img', { src: `img/fx/${p.id}.webp`, alt: '', width: '480', height: '270', loading: 'lazy' })),
        el('h4', {}, svgIcon(p.icon), p.name),
        el('p', {}, p.gesture),
        el('button', { type: 'button', 'aria-label': `Watch ${p.name}` }, 'Watch it')); // the click bubbles to the card
      card.style.setProperty('--c', p.color);
      card.style.setProperty('--i', i);
      return card;
    }));
    cards.scrollLeft = 0;
    scrub();
  };
  tabs.append(...MCM.SEGMENTS.map((s) => el('button', { type: 'button', role: 'tab', 'data-segment': s.id, onclick: () => {
    list(s.id);
    choose(MCM.powersIn(s.id)[0]);
  } }, `${s.name} (${MCM.powersIn(s.id).length})`)));
  list(segment);
  choose(MCM.power(chosen), false);
  cards.addEventListener('scroll', scrub, { passive: true });
  addEventListener('resize', scrub);
  all('[data-scroll]').forEach((b) => b.addEventListener('click', () => cards.scrollBy({ left: Number(b.dataset.scroll) * cards.clientWidth * 0.8, behavior: smooth })));
  // Start the big stage only when it scrolls into view.
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (!started) lab?.play(chosen);
  }, { rootMargin: '100px' }).observe($('lab-stage'));

  all('[data-goto]').forEach((row) => row.addEventListener('click', () => {
    list(row.dataset.goto);
    watch(MCM.powersIn(segment)[0]);
  }));

  // ---- grid paper: measure one cell so that pictures and numbers sit on the lines ----
  const sheets = all('.grid-paper');
  const measure = () => sheets.forEach((s) => {
    if (innerWidth <= 1000) return s.style.removeProperty('--cell');
    const pad = parseFloat(getComputedStyle(s).paddingLeft);
    s.style.setProperty('--cell', `${(s.clientWidth - 2 * pad) / 12}px`);
  });
  addEventListener('resize', measure);
  measure();

  // ---- program rows light up in turn, and follow the pointer ----
  const rows = [...all('.row')];
  let lit = 1;
  let held = false;
  const light = (i) => {
    lit = i;
    rows.forEach((r, n) => r.classList.toggle('on', n === i));
  };
  light(lit);
  rows.forEach((r, i) => {
    r.addEventListener('pointerenter', () => {
      held = true;
      light(i);
    });
    r.addEventListener('pointerleave', () => (held = false));
  });
  if (!still) setInterval(() => !held && !document.hidden && light((lit + 1) % rows.length), 2200);

  // ---- numbers count up when they arrive ----
  all('.num b').forEach((b) => {
    const goal = Number(b.textContent);
    if (still || !goal) return;
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, Math.max(0, (now - t0) / 1100));
        b.textContent = String(Math.round(goal * (1 - (1 - k) ** 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 }).observe(b);
  });

  // ---- hotspots ----
  all('.bit').forEach((bit) => bit.addEventListener('click', () => {
    all('.bit').forEach((b) => b.classList.toggle('on', b === bit));
    const fact = $('fact');
    fact.textContent = bit.dataset.fact;
    fact.classList.remove('pop');
    void fact.offsetWidth; // restart the animation
    fact.classList.add('pop');
  }));

  // ---- timeline arrows ----
  all('[data-story]').forEach((b) => b.addEventListener('click', () => $('timeline').scrollBy({ left: Number(b.dataset.story) * 320, behavior: smooth })));

  // ---- quiz ----
  const QUESTIONS = [
    ['The meeting is 20 minutes over. You…', [['Stand up and save the day', 'heroes'], ['Power up in silence', 'anime'], ['Look for the nearest door', 'exits']]],
    ['Your entrance music is…', [['Big brass and drums', 'heroes'], ['An opening theme with lyrics', 'anime'], ['A single comedy trombone', 'exits']]],
    ['Pick a finish.', [['Clean and mysterious', 0], ['Loud and fiery', 1], ['Soft and pretty', 2]]],
  ];
  const RESULTS = { heroes: ['telepath', 'mask', 'portal'], anime: ['storm', 'phoenix', 'lotus'], exits: ['code', 'blackhole', 'confetti'] };
  const options = $('quiz-options');
  const text = $('quiz-text');
  const startButton = $('quiz-start');
  let answers = [];

  const ask = (i) => {
    if (i < QUESTIONS.length) {
      const [question, choices] = QUESTIONS[i];
      text.textContent = `${i + 1} of ${QUESTIONS.length}. ${question}`;
      options.replaceChildren(...choices.map(([label, value]) => el('button', { type: 'button', onclick: () => {
        answers.push(value);
        ask(i + 1);
      } }, label)));
      options.firstChild.focus({ preventScroll: true });
      return;
    }
    const [instinct, music, finish] = answers;
    // Your entrance music decides, unless your first instinct was to leave.
    const winner = instinct === 'exits' ? instinct : music;
    const p = MCM.power(RESULTS[winner][finish]);
    text.textContent = `You are ${p.name}. To do it: ${p.gesture.toLowerCase()}.`;
    options.replaceChildren(
      el('img', { src: `img/fx/${p.id}.webp`, alt: p.name, width: '480', height: '270' }),
      el('a', { class: 'pill lime', href: `demo.html#${p.id}` }, 'Try it on me'),
      el('button', { type: 'button', onclick: () => {
        list(p.segment);
        watch(p);
      } }, 'Watch it above'));
    startButton.textContent = 'Play again';
    startButton.hidden = false;
  };
  startButton.addEventListener('click', () => {
    answers = [];
    startButton.hidden = true;
    ask(0);
  });

  // ---- copy buttons ----
  all('[data-copy]').forEach((button) => button.addEventListener('click', async () => {
    const label = button.querySelector('em');
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Select and copy';
    }
    setTimeout(() => (label.textContent = 'Copy'), 1800);
  }));

  // ---- pointer effects ----
  if (still || !matchMedia('(pointer: fine)').matches) return;
  all('.magnetic').forEach((button) => {
    button.addEventListener('pointermove', (e) => {
      const r = button.getBoundingClientRect();
      button.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.14}px ${(e.clientY - r.top - r.height / 2) * 0.28}px`;
    });
    button.addEventListener('pointerleave', () => (button.style.translate = '0 0'));
  });
  const bits = all('.bit');
  $('main').addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    bits.forEach((b, i) => (b.style.translate = `${x * (16 + i * 7)}px ${y * (12 + i * 6)}px`));
  }, { passive: true });
})();
