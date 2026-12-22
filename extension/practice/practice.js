// The practice room: the same engine Meet gets, with extra feedback.
(() => {
  const MCM = globalThis.__MCM;
  const $ = (id) => document.getElementById(id);

  document.adoptedStyleSheets = [MCM.ui.styleSheet()];

  const studio = new MCM.Studio(new MCM.LocalTracker((path) => chrome.runtime.getURL(path)));
  MCM.studio = studio;
  const { host } = MCM.ui.createOverlay(studio);
  document.documentElement.append(host);
  MCM.ui.installHotkeys(studio);
  $('side').append(MCM.ui.createDeck(studio).node);

  const chip = (id, state, text) => {
    $(id).className = `mcm-chip ${state}`;
    $(id).lastElementChild.textContent = text;
  };

  $('capture').addEventListener('click', () => studio.captureBackground());
  $('back').addEventListener('click', () => studio.comeBack());
  for (const name of ['gestures', 'softFlash']) $(name).addEventListener('change', (e) => studio.set(name, e.target.checked));
  $('mirror').addEventListener('change', (e) => $('stage').classList.toggle('mirror', e.target.checked));

  studio.on('status', (s) => {
    chip('s-tracker', s.tracker === 'ready' ? 'ok' : s.tracker === 'loading' ? 'wait' : s.tracker === 'error' ? 'bad' : '',
      { ready: 'Tracking ready', loading: 'Loading tracking…', error: 'Tracking failed', off: 'Trackers idle' }[s.tracker]);
    chip('s-plate', s.plate ? 'ok' : 'wait', s.plate ? 'Background captured' : 'No background');
    $('capture').textContent = s.plate ? 'Recapture Background' : 'Capture Background';
    $('capture').classList.toggle('primary', !s.plate);
    $('back').classList.toggle('go', s.state === 'gone');
    $('gestures').checked = s.gestures;
    $('softFlash').checked = s.softFlash;
    $('hint').textContent = !s.camera ? 'Your camera is off.'
      : s.tracker === 'loading' ? 'Loading hand and face tracking…'
        : s.tracker === 'error' ? 'Tracking failed to load.' : '';
  });

  const points = $('points');
  const g = points.getContext('2d');
  const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
  let lastSeen = '';
  studio.on('tracking', ({ hands, face, w, h }) => {
    const seen = `${face ? 'Face' : 'No face'}${hands.length ? `, hands: ${hands.map((x) => x.pose).join(' + ')}` : ''}`;
    if (seen !== lastSeen) chip('s-seen', face || hands.length ? 'ok' : '', (lastSeen = seen));
    if (points.width !== w || points.height !== h) Object.assign(points, { width: w, height: h });
    g.clearRect(0, 0, w, h);
    // Hide the overlay while you are vanished, or it would give you away.
    if (!$('skeleton').checked || studio.director.state !== 'idle') return;
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = h / 260;
    for (const hand of hands) {
      const pts = hand.smooth || hand.pts;
      g.strokeStyle = 'rgba(100,210,255,.85)';
      for (const chain of BONES) {
        g.beginPath();
        chain.forEach((i, n) => g[n ? 'lineTo' : 'moveTo'](pts[i].x * h, pts[i].y * h));
        g.stroke();
      }
      g.fillStyle = '#fff';
      for (const p of pts) {
        g.beginPath();
        g.arc(p.x * h, p.y * h, h / 210, 0, MCM.TAU);
        g.fill();
      }
    }
    if (face) {
      g.strokeStyle = 'rgba(191,160,255,.75)';
      g.beginPath();
      g.ellipse(face.cx * h, face.cy * h, (face.w / 2) * h, (face.h / 2) * h, face.roll, 0, MCM.TAU);
      g.stroke();
      g.fillStyle = '#fff';
      for (const eye of [face.eyeA, face.eyeB]) {
        g.beginPath();
        g.arc(eye.x * h, eye.y * h, h / 160, 0, MCM.TAU);
        g.fill();
      }
    }
  });

  async function start() {
    try {
      const raw = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
      $('video').srcObject = studio.process(raw);
    } catch (error) {
      $('hint').textContent = `Camera unavailable: ${error.message}. Allow camera access for this page and reload.`;
    }
  }
  start();
})();
