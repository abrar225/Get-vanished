// The live demo: your camera, the extension's own engine, all in this tab.
// Frames are handed to the engine one at a time, so it works without the
// Chrome-only stream APIs the extension uses inside Meet.
(() => {
  const MCM = globalThis.__MCM;
  const $ = (id) => document.getElementById(id);

  const studio = new MCM.Studio(new MCM.LocalTracker((path) => new URL(path, document.baseURI).href));
  const { host } = MCM.ui.createOverlay(studio);
  document.documentElement.append(host);
  MCM.ui.installHotkeys(studio);

  const view = $('view');
  const g = view.getContext('2d');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;

  let camera = null;
  let stream = null;
  let chosen = 'optic';
  let last = {};
  let drawing = false;
  let handle = 0;

  const say = (text) => {
    $('error').textContent = text;
    $('error').hidden = !text;
  };

  async function start() {
    say('');
    if (!navigator.mediaDevices?.getUserMedia) return say('This browser cannot open a camera here. Use a recent Chrome or Edge over https.');
    if (!window.OffscreenCanvas || !new OffscreenCanvas(2, 2).getContext('webgl2')) {
      return say('Your browser cannot draw the effects. Use a recent Chrome or Edge with hardware acceleration on.');
    }
    $('start').disabled = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      video.srcObject = stream;
      await video.play();
    } catch (error) {
      stop();
      return say(error.name === 'NotAllowedError' ? 'Camera access was blocked. Allow it from the address bar, then try again.'
        : `The camera could not start: ${error.message}`);
    }
    stream.getVideoTracks()[0].addEventListener('ended', stop);
    camera = {};
    studio.cameras.set('web', camera);
    studio.loadTracker();
    studio.status();
    $('gate').hidden = true;
    $('stop').hidden = false;
    handle = requestAnimationFrame(pump);
  }

  function stop() {
    cancelAnimationFrame(handle);
    stream?.getTracks().forEach((t) => t.stop());
    stream = camera = null;
    video.srcObject = null;
    studio.cameras.delete('web');
    studio.plate = null; // the picture of your room is forgotten with the camera
    studio.cameraClosed();
    g.clearRect(0, 0, view.width, view.height);
    view.classList.remove('live');
    $('screen').style.aspectRatio = ''; // back to the welcome card's shape
    $('gate').hidden = false;
    $('start').disabled = false;
    $('stop').hidden = true;
    $('seen').hidden = true;
    $('holding').hidden = true;
  }

  // One frame at a time: a slow computer drops frames instead of falling behind.
  let videoTime = -1;
  async function pump() {
    handle = requestAnimationFrame(pump);
    const owner = camera;
    if (drawing || !owner || video.readyState < 2 || video.currentTime === videoTime) return;
    drawing = true;
    videoTime = video.currentTime;
    let frame = null;
    try {
      frame = await createImageBitmap(video);
      frame.displayWidth = frame.width;
      frame.displayHeight = frame.height;
      let out = null;
      try {
        out = await studio.frame(owner, frame);
      } catch (error) {
        console.warn(error); // show the plain camera rather than a frozen picture
      }
      if (camera === owner) {
        if (view.width !== frame.width || view.height !== frame.height) {
          view.width = frame.width;
          view.height = frame.height;
          $('screen').style.aspectRatio = `${frame.width} / ${frame.height}`;
        }
        view.classList.add('live');
        g.drawImage(out || frame, 0, 0, view.width, view.height);
      }
    } catch (error) {
      console.warn(error);
    } finally {
      frame?.close();
      drawing = false;
    }
  }

  // ---- controls ----
  const el = MCM.ui.el;
  const tabs = $('tabs');
  const cards = $('cards');

  const coach = () => {
    const p = MCM.power(chosen);
    $('coach-name').textContent = p.name;
    $('coach-gesture').textContent = p.gesture;
    $('demo').style.setProperty('--c', p.color);
    $('coach-step').textContent = !last.camera ? 'Start your camera to begin.'
      : last.tracker === 'loading' ? 'Loading the trackers (about 22 MB the first time)…'
        : last.tracker === 'error' ? 'The trackers could not load. Reload the page.'
          : !last.plate ? 'Press “Capture background”, then step completely out of the picture until the countdown ends.'
            : last.state === 'gone' ? 'You are gone. Give a thumbs up, or press “Come back”.'
              : last.state === 'idle' ? 'Do the gesture and hold it, or press “Vanish”.' : 'Vanishing…';
  };

  const choose = (id) => {
    chosen = id;
    for (const card of cards.children) card.setAttribute('aria-pressed', String(card.dataset.power === id));
    coach();
  };

  let shown = null;
  const list = (segment) => {
    shown = segment;
    for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.segment === segment));
    cards.replaceChildren(...MCM.powersIn(segment).map((p, i) => {
      const card = el('button', { type: 'button', class: 'power', 'data-power': p.id, 'aria-pressed': 'false', title: p.gesture, onclick: () => choose(p.id) },
        el('img', { src: `img/fx/${p.id}.webp`, alt: '', width: '480', height: '270', loading: 'lazy' }),
        el('span', {}, MCM.ui.icon(p.icon), el('b', {}, p.name)));
      card.style.setProperty('--c', p.color);
      card.style.setProperty('--i', i);
      return card;
    }));
  };
  tabs.append(...MCM.SEGMENTS.map((s) => el('button', { type: 'button', role: 'tab', 'data-segment': s.id, onclick: () => {
    studio.set('segment', s.id);
    choose(MCM.powersIn(s.id)[0].id);
  } }, s.name)));

  $('start').addEventListener('click', start);
  $('stop').addEventListener('click', stop);
  $('capture').addEventListener('click', () => studio.captureBackground(5));
  $('cast').addEventListener('click', () => studio.cast(chosen));
  $('back').addEventListener('click', () => studio.comeBack());
  for (const name of ['gestures', 'softFlash', 'shake']) $(name).addEventListener('change', (e) => studio.set(name, e.target.checked));
  $('mirror').addEventListener('change', (e) => $('screen').classList.toggle('mirror', e.target.checked));

  studio.on('status', (s) => {
    last = s;
    if (s.segment !== shown) {
      list(s.segment);
      if (MCM.power(chosen).segment !== s.segment) chosen = MCM.powersIn(s.segment)[0].id;
      choose(chosen);
    }
    if (s.power && s.state !== 'idle') choose(s.power);
    const ready = s.camera && s.tracker === 'ready';
    $('capture').disabled = !ready || s.state !== 'idle';
    $('capture').textContent = s.plate ? '1 · Recapture background' : '1 · Capture background';
    $('cast').disabled = !ready || !s.plate || s.state !== 'idle';
    $('back').disabled = !s.camera || s.state === 'idle';
    $('back').classList.toggle('go', s.state === 'gone');
    for (const name of ['gestures', 'softFlash', 'shake']) $(name).checked = s[name];
    coach();
  });

  studio.on('tracking', ({ hands, face }) => {
    $('seen').hidden = studio.director.state !== 'idle';
    $('seen').textContent = `${face ? '● Face' : '○ No face'}${hands.length ? ` · ${hands.length} hand${hands.length > 1 ? 's' : ''}: ${hands.map((h) => h.pose).join(' + ')}` : ''}`;
  });
  studio.on('candidate', ({ id, progress }) => {
    const p = id && id !== 'return' ? MCM.power(id) : null;
    const show = !!camera && studio.director.state === 'idle' && !!p && progress > 0.05;
    $('holding').hidden = !show;
    if (!show) return;
    $('holding').firstElementChild.textContent = `Hold it: ${p.name}`;
    $('holding').querySelector('i').style.transform = `scaleX(${progress})`;
  });
  addEventListener('pagehide', stop);

  // Deep link from the landing page: demo.html#phoenix
  const wanted = MCM.power(location.hash.slice(1));
  if (wanted) {
    chosen = wanted.id;
    studio.set('segment', wanted.segment);
  }
  studio.status();
})();
