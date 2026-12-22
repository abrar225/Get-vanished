// The video pipeline: camera frames in, processed frames out. It owns the clean
// background, asks the tracker for landmarks, and lets the Director draw.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const DETECT_WIDTH = 640;
  const LOW_W = 64;
  const LOW_H = 36;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const cover = (ctx, image, iw, ih, w, h) => {
    const s = Math.max(w / iw, h / ih);
    ctx.drawImage(image, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  };

  // Blend each new mask with the last one where they nearly agree, which stops the
  // edge from shimmering without making it lag behind real movement.
  function steady(previous, next) {
    if (!previous || previous.data.length !== next.data.length) return next;
    const a = previous.data;
    const b = next.data;
    for (let i = 0; i < b.length; i++) {
      const d = a[i] - b[i];
      if (d < 70 && d > -70) b[i] += d * 0.45;
    }
    return next;
  }

  // One physical camera, fanned out to however many tracks the page asked for.
  class Camera {
    constructor(studio, raw, key) {
      this.studio = studio;
      this.key = key;
      this.outputs = new Set();
      this.start(raw);
    }

    start(raw) {
      const previous = this.reader;
      this.raw = raw;
      this.reader = new MediaStreamTrackProcessor({ track: raw }).readable.getReader();
      previous?.cancel().catch(() => {});
      this.pump(this.reader);
    }

    async pump(reader) {
      for (;;) {
        const { value: frame, done } = await reader.read().catch(() => ({ done: true }));
        if (done) break;
        if (reader !== this.reader) {
          frame.close();
          return;
        }
        try {
          await this.deliver(frame);
        } catch (error) {
          console.warn('[Main Character Mode]', error);
        } finally {
          frame.close();
        }
      }
      if (reader === this.reader) this.release(); // unplugged, or permission revoked
    }

    async deliver(frame) {
      if (!this.outputs.size) return;
      let image = null;
      try {
        image = await this.studio.frame(this, frame);
      } catch (error) {
        console.warn('[Main Character Mode]', error); // fail open: send the raw frame
      }
      const init = { timestamp: frame.timestamp };
      if (frame.duration != null) init.duration = frame.duration;
      const out = new VideoFrame(image || frame, init);
      for (const output of this.outputs) {
        if (output.writer.desiredSize === null) this.remove(output);
        else if (output.writer.desiredSize > 0) output.writer.write(out.clone()).catch(() => this.remove(output));
      }
      out.close();
    }

    add() {
      const track = new MediaStreamTrackGenerator({ kind: 'video' });
      const output = { track, writer: track.writable.getWriter() };
      this.outputs.add(output);
      const stop = track.stop.bind(track);
      // Make the generated track answer like the real camera.
      Object.defineProperties(track, {
        label: { get: () => this.raw.label, configurable: true },
        getSettings: { value: () => this.raw.getSettings() },
        getCapabilities: { value: () => this.raw.getCapabilities?.() || {} },
        getConstraints: { value: () => this.raw.getConstraints() },
        applyConstraints: { value: (c) => this.raw.applyConstraints(c) },
        clone: { value: () => this.add() },
        stop: {
          value: () => {
            stop();
            this.remove(output);
          },
        },
      });
      return track;
    }

    remove(output) {
      if (!this.outputs.delete(output)) return;
      output.writer.close().catch(() => {});
      if (!this.outputs.size) this.release();
    }

    release() {
      if (this.released) return;
      this.released = true;
      for (const output of this.outputs) output.writer.close().catch(() => {});
      this.outputs.clear();
      this.reader.cancel().catch(() => {});
      this.reader = null;
      this.raw.stop(); // turns the camera light off
      this.studio.cameras.delete(this.key);
      this.studio.cameraClosed();
    }
  }

  class Studio {
    constructor(tracker) {
      this.tracker = tracker;
      this.recognizer = new MCM.Recognizer();
      this.director = new MCM.Director();
      this.cameras = new Map();
      this.listeners = {};
      // Someone who asks the system for less motion starts with calmer effects.
      const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      this.settings = { gestures: true, enabled: true, segment: 'heroes', autoLeave: false, shake: !calm, softFlash: calm };
      try {
        Object.assign(this.settings, JSON.parse(localStorage.getItem('mcm.settings') || '{}'));
      } catch {
        /* storage blocked: keep defaults */
      }
      if (!MCM.SEGMENTS.some((s) => s.id === this.settings.segment)) this.settings.segment = 'heroes';
      this.recognizer.setSegment(this.settings.segment);
      this.trackerState = 'off';
      this.plate = null;
      this.latest = { hands: [], face: null, mask: null };
      this.latency = 0;
      this.gain = 1;
      this.frames = 0;
      this.faceFilters = new Map();
    }

    on(name, fn) {
      (this.listeners[name] ||= []).push(fn);
    }

    emit(name, data) {
      for (const fn of this.listeners[name] || []) {
        try {
          fn(data);
        } catch (error) {
          console.warn('[Main Character Mode]', error);
        }
      }
    }

    toast(text) {
      this.emit('toast', text);
    }

    status() {
      this.emit('status', {
        camera: this.cameras.size > 0,
        tracker: this.trackerState,
        plate: !!this.plate,
        state: this.director.state,
        power: this.director.id,
        ...this.settings,
      });
    }

    set(name, value) {
      this.settings[name] = value;
      try {
        localStorage.setItem('mcm.settings', JSON.stringify(this.settings));
      } catch {
        /* ignore */
      }
      if (name === 'segment') this.recognizer.setSegment(value);
      if (name === 'enabled' && !value) {
        this.director.reset();
        this.recognizer.reset();
        this.pendingCast = null;
      }
      this.status();
    }

    // Swap the camera track in a getUserMedia stream for a processed one.
    process(stream) {
      const raw = stream.getVideoTracks()[0];
      if (!raw || !globalThis.MediaStreamTrackProcessor || !globalThis.MediaStreamTrackGenerator) return stream;
      const key = raw.getSettings().deviceId || raw.id;
      let camera = this.cameras.get(key);
      if (!camera) {
        camera = new Camera(this, raw, key);
        this.cameras.set(key, camera);
      } else if ((raw.getSettings().width || 0) > (camera.raw.getSettings().width || 0)) {
        const old = camera.raw;
        camera.start(raw); // a sharper request takes over
        old.stop();
      } else raw.stop();
      const track = camera.add();
      this.loadTracker();
      this.status();
      return new MediaStream([track, ...stream.getAudioTracks()]);
    }

    cameraClosed() {
      if (!this.cameras.size) {
        this.director.reset();
        this.recognizer.reset();
        this.pendingCast = null;
        this.latest = { hands: [], face: null, mask: null };
      }
      this.status();
    }

    loadTracker() {
      if (this.trackerState === 'loading' || this.trackerState === 'ready') return;
      this.trackerState = 'loading';
      this.status();
      this.tracker.ready().then(
        () => {
          this.trackerState = 'ready';
          this.status();
        },
        (error) => {
          this.trackerState = 'error';
          this.status();
          this.toast(`Tracking could not start: ${error.message || error}`);
        },
      );
    }

    primary() {
      return [...this.cameras.values()].at(-1);
    }

    // ---- commands ----

    cast(id, extra = {}) {
      if (this.director.state !== 'idle') return this.comeBack();
      if (!MCM.power(id)) return;
      if (!this.settings.enabled) return this.toast('Effects are switched off.');
      if (!this.primary()) return this.toast('Turn your camera on first.');
      if (this.trackerState !== 'ready') {
        this.loadTracker();
        return this.toast('Still warming up the trackers. Try again in a moment.');
      }
      if (!this.plate) return this.toast('Capture your background first: Alt+Shift+C');
      this.pendingCast = { id, extra, at: performance.now() };
    }

    comeBack() {
      this.pendingCast = null;
      if (this.director.comeBack(performance.now())) {
        this.recognizer.cooldown(performance.now(), 2000);
        this.status();
      }
    }

    async captureBackground(seconds = 5) {
      if (this.capturing) return;
      if (!this.primary()) return this.toast('Turn your camera on first.');
      this.capturing = true;
      this.director.reset();
      this.pendingCast = null;
      this.status();
      try {
        this.loadTracker();
        for (let s = seconds; s > 0; s--) {
          this.emit('countdown', s);
          await sleep(1000);
        }
        this.emit('countdown', 0);
        const shot = await this.grab(20);
        await this.tracker.ready();
        const bitmap = await createImageBitmap(shot, {
          resizeWidth: DETECT_WIDTH,
          resizeHeight: Math.round((DETECT_WIDTH * shot.height) / shot.width),
        });
        const seen = await this.tracker.detect(bitmap, performance.now(), { face: true, mask: true });
        const solid = seen.mask.data.reduce((n, v) => n + (v > 160), 0) / seen.mask.data.length;
        // Furniture can fool the segmenter, so a second try overrides it (never a visible face).
        const insist = performance.now() - (this.refusedAt || -Infinity) < 30000;
        if (seen.face || (solid > 0.05 && !insist)) {
          this.refusedAt = performance.now();
          this.toast(seen.face ? 'I can still see your face. Step right out of frame and try again.'
            : 'Someone may still be in frame. If you really are out, capture once more to keep it.');
        } else {
          this.plate = shot;
          this.gain = 1;
          this.toast('Background captured. Come on back!');
        }
      } catch (error) {
        this.toast(`Could not capture the background: ${error.message || error}`);
      } finally {
        this.capturing = false;
        this.emit('countdown', null);
        this.status();
      }
    }

    // Average several frames to get a low-noise still.
    grab(count) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          this.grabbing = null;
          reject(new Error('no video frames arrived'));
        }, 6000);
        this.grabbing = {
          count,
          n: 0,
          done: (canvas) => {
            clearTimeout(timer);
            resolve(canvas);
          },
        };
      });
    }

    feedGrab(frame, w, h) {
      const g = this.grabbing;
      if (!g.canvas || g.canvas.width !== w || g.canvas.height !== h) {
        g.canvas = new OffscreenCanvas(w, h);
        g.ctx = g.canvas.getContext('2d', { alpha: false });
        g.n = 0;
      }
      g.ctx.globalAlpha = 1 / (g.n + 1);
      g.ctx.drawImage(frame, 0, 0, w, h);
      if (++g.n >= g.count) {
        this.grabbing = null;
        g.done(g.canvas);
      }
    }

    // ---- per frame ----

    detect(frame, w, h, now) {
      const busy = this.director.state !== 'idle' || !!this.pendingCast;
      const skipFace = this.latency > 45 && this.frames % 2 === 1;
      const wants = {
        hands: this.settings.gestures || busy,
        face: !skipFace,
        mask: !!this.plate || busy,
      };
      const width = Math.min(DETECT_WIDTH, w);
      return createImageBitmap(frame, { resizeWidth: width, resizeHeight: Math.round((width * h) / w) })
        .then((bitmap) => this.tracker.detect(bitmap, now, wants))
        .then((result) => {
          const took = performance.now() - now;
          this.latency = this.latency ? this.latency * 0.9 + took * 0.1 : took;
          if (!this.cameras.size) return;
          if (!wants.hands) this.latest.hands = [];
          if (result.mask) result.mask = steady(this.latest.mask, result.mask);
          Object.assign(this.latest, result);
          this.fresh = true;
        })
        .catch((error) => console.warn('[Main Character Mode]', error))
        .finally(() => {
          this.inflight = null;
        });
    }

    // Where the person is, in output pixels.
    measure(w, h) {
      const fallback = { x0: w * 0.28, x1: w * 0.72, y0: h * 0.14, y1: h, cx: w / 2 };
      const mask = this.latest.mask;
      if (!mask) return fallback;
      let x0 = mask.w;
      let x1 = 0;
      let y0 = mask.h;
      let y1 = 0;
      let sum = 0;
      let n = 0;
      for (let y = 0; y < mask.h; y += 3) {
        for (let x = 0; x < mask.w; x += 3) {
          if (mask.data[y * mask.w + x] < 128) continue;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          sum += x;
          n++;
        }
      }
      if (n * 9 < mask.w * mask.h * 0.01) return fallback;
      const sx = w / mask.w;
      const sy = h / mask.h;
      return { x0: x0 * sx, x1: Math.min(w, (x1 + 3) * sx), y0: y0 * sy, y1: Math.min(h, (y1 + 3) * sy), cx: (sum / n) * sx };
    }

    // Compare the room now with the captured plate (outside the person): match
    // exposure drift, and notice if the camera or the room has moved.
    compare(frame, w, h) {
      if (!this.low) this.low = new OffscreenCanvas(LOW_W, LOW_H);
      const g = this.low.getContext('2d', { willReadFrequently: true });
      g.drawImage(frame, 0, 0, LOW_W, LOW_H);
      const live = g.getImageData(0, 0, LOW_W, LOW_H).data;
      cover(g, this.plate, this.plate.width, this.plate.height, LOW_W, LOW_H);
      const still = g.getImageData(0, 0, LOW_W, LOW_H).data;
      const mask = this.latest.mask;
      let a = 0;
      let b = 0;
      let diff = 0;
      let n = 0;
      for (let y = 0; y < LOW_H; y++) {
        for (let x = 0; x < LOW_W; x++) {
          if (mask && mask.data[(((y + 0.5) / LOW_H) * mask.h | 0) * mask.w + (((x + 0.5) / LOW_W) * mask.w | 0)] > 30) continue;
          const i = (y * LOW_W + x) * 4;
          const la = live[i] + live[i + 1] + live[i + 2];
          const lb = still[i] + still[i + 1] + still[i + 2];
          a += la;
          b += lb;
          diff += Math.abs(la - lb) / 3;
          n++;
        }
      }
      if (n < 100 || b === 0) return { gain: 1, diff: 0 };
      return { gain: MCM.clamp(a / b, 0.82, 1.22), diff: diff / n };
    }

    // The renderer is only needed while something is being drawn.
    rendererFor() {
      if (!this.renderer || this.renderer.lost) this.renderer = new MCM.Renderer();
      return this.renderer;
    }

    // What an effect sees: where you are, and the drawing operations.
    environment(frame, w, h, now, face, hands) {
      const r = this.rendererFor();
      r.begin(frame, w, h, now / 1000);
      r.setMask(this.latest.mask);
      r.setPlate(this.plate);
      const box = this.box || this.measure(w, h);
      const u = h / 720;
      const env = {
        r, w, h, u, now, time: now / 1000, box, hands, face,
        post: r.post,
        mask: this.latest.mask,
        // Face, or a sensible guess from the outline of the person.
        head: face || guessHead(box, h),
        live: (alpha) => r.backdrop('live', alpha),
        plate: (alpha) => r.backdrop(this.plate ? 'plate' : 'live', alpha, this.gain),
        backdrop: (name, alpha) => r.backdrop(name, alpha),
        person: (o) => r.person(o),
        effect: (name, values, o) => r.effect(name, values, o),
        paint: (draw, o) => r.paint(draw, o),
        dust: (o) => r.dust({ box, ...o }),
        sparks: (o) => r.sparks(o),
        mesh: (v, o) => r.mesh(v, o),
        freeze: (name) => r.freeze(name),
        shock: (x, y, radius, strength) => strength > 0.3 && r.post.shocks.push([x, y, radius, strength]),
        shake: (amount) => {
          if (amount <= 0 || !this.settings.shake) return;
          const t = now / 1000;
          r.post.shake = [Math.sin(t * 83) * amount * u, Math.cos(t * 67 + 1.7) * amount * u];
          r.post.zoom[2] *= 1 + amount / 500;
        },
        // Before `from`, show the camera. After it, show the clean room so the
        // effect can draw the person on top however it likes.
        stage: (t, from, fade = 0.04) => {
          if (t < from) {
            env.live();
            return false;
          }
          env.plate();
          if (t < from + fade) env.live(1 - (t - from) / fade);
          return true;
        },
      };
      return env;
    }

    // Landmarks in output pixels, filtered so overlays don't jitter.
    pixels(result, h, now) {
      const scale = (p) => ({ x: p.x * h, y: p.y * h });
      const hands = result.hands.map((x) => ({
        pts: (x.smooth || x.pts).map(scale),
        pose: x.pose,
        palm: x.palm * h,
        center: scale(x.center),
      }));
      const f = result.face;
      if (!f) return { face: null, hands };
      const smooth = (key, v) => {
        let filter = this.faceFilters.get(key);
        if (!filter) this.faceFilters.set(key, (filter = new MCM.OneEuro(1.4, 6)));
        return filter.next(v, now);
      };
      const face = {};
      for (const key of ['roll', 'yaw']) face[key] = smooth(key, f[key]);
      for (const key of ['w', 'h', 'cx', 'cy', 'eyeY']) face[key] = smooth(key, f[key]) * h;
      for (const key of ['eyeA', 'eyeB', 'forehead', 'chin', 'nose', 'mouth']) {
        face[key] = { x: smooth(`${key}x`, f[key].x) * h, y: smooth(`${key}y`, f[key].y) * h };
      }
      return { face, hands };
    }

    // The wind-up while a pose is being held: energy gathering at your hand.
    charge(env, result) {
      const { candidate, progress, anchor } = result;
      if (!anchor) return;
      const { h, u } = env;
      const color = MCM.power(candidate).color;
      const x = anchor.x * h;
      const y = anchor.y * h;
      const r = Math.max(34 * u, anchor.r * h * 0.95);
      env.sparks({ mode: 2, origin: [x, y, 0, 0], motion: [r * 2.6 / u, 1.6, 0, 0], age: env.time, life: 0.7, count: 46,
        size: 3.4, color, alpha: progress });
      env.paint((g) => {
        MCM.fx.glow(g, x, y, r * (0.7 + progress * 0.9), color, 0.34 * progress);
        const arc = new Path2D();
        arc.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + MCM.TAU * progress);
        MCM.fx.neon(g, arc, 3 * u, color, color, '#ffffff', Math.min(1, progress * 1.6));
        const tip = -Math.PI / 2 + MCM.TAU * progress;
        MCM.fx.star(g, x + Math.cos(tip) * r, y + Math.sin(tip) * r, 14 * u, '#ffffff', progress, env.time * 3);
      }, { glow: 0.8 });
    }

    /** Returns a canvas to send instead of the camera frame, or null to pass it through. */
    async frame(camera, frame) {
      if (camera !== this.primary()) return null;
      const w = frame.displayWidth;
      const h = frame.displayHeight;
      if (this.grabbing) this.feedGrab(frame, w, h);
      if (!this.settings.enabled || this.trackerState !== 'ready' || this.capturing) return null;

      this.frames++;
      const now = performance.now();
      // Go easy on the CPU: full rate only while a power is playing.
      const gap = this.director.state !== 'idle' || this.pendingCast ? 0 : this.settings.gestures ? 45 : 200;
      if (!this.inflight && now - (this.detectedAt || 0) >= gap) {
        this.detectedAt = now;
        this.inflight = this.detect(frame, w, h, now);
      }
      // While vanishing, edges matter: wait for this frame's mask if we can afford to.
      if (this.director.state !== 'idle' && this.latency < 45) await this.inflight;

      if (this.fresh || !this.box || this.boxFor !== w) {
        this.fresh = false;
        const next = this.measure(w, h);
        if (!this.box || this.boxFor !== w) this.box = next;
        else for (const key of Object.keys(next)) this.box[key] += (next[key] - this.box[key]) * 0.5;
        this.boxFor = w;
      }

      const before = this.director.state;
      const mode = !this.settings.gestures || this.capturing || this.pendingCast ? 'busy'
        : before === 'idle' ? 'idle' : before === 'gone' ? 'gone' : 'busy';
      const result = this.recognizer.update(performance.now(), this.latest, w / h, mode);
      this.emit('tracking', { ...result, w, h, latency: this.latency });

      if (result.trigger === 'return') this.comeBack();
      else if (result.trigger) {
        const extra = { dir: result.dir };
        if (result.circle) extra.circle = { x: result.circle.x * h, y: result.circle.y * h, r: result.circle.r * h };
        if (result.anchor) extra.anchor = { x: result.anchor.x * h, y: result.anchor.y * h };
        this.cast(result.trigger, extra);
      }

      const charging = result.candidate && result.candidate !== 'return' && result.progress >= 0.15;
      this.emit('candidate', { id: result.candidate, progress: result.progress });
      const pending = this.pendingCast;
      if (this.director.state === 'idle' && !charging && !pending) return null;

      try {
        const { face, hands } = this.pixels(result, h, performance.now());
        const env = this.environment(frame, w, h, performance.now(), face, hands);

        if (pending && this.latest.mask) {
          this.pendingCast = null;
          if (Math.abs(this.plate.width / this.plate.height - w / h) > 0.02) {
            this.toast('Your camera shape changed. Capture the background again: Alt+Shift+C');
            this.plate = null;
            this.status();
          } else {
            const { gain, diff } = this.compare(frame, w, h);
            this.gain = gain;
            if (diff > 34) this.toast('The room looks different now. Re-capture the background for a cleaner vanish.');
            this.director.cast(pending.id, env, pending.extra);
            this.recognizer.cooldown(performance.now(), 1500);
            this.status();
          }
        } else if (pending && performance.now() - pending.at > 3000) {
          this.pendingCast = null;
          this.toast('I could not get a clear view of you. Try again.');
        }

        if (this.director.state !== 'idle' && this.plate && this.frames % 15 === 0) {
          this.gain += (this.compare(frame, w, h).gain - this.gain) * 0.4;
        }

        const state = this.director.state;
        this.director.render(env);
        if (this.settings.softFlash) env.post.flash = [...env.post.flash.slice(0, 3), env.post.flash[3] * 0.3];
        if (charging && this.director.state === 'idle') this.charge(env, result);
        if (this.director.state !== state) this.status();
        return env.r.end();
      } catch (error) {
        console.warn('[Main Character Mode]', error);
        if (this.director.state !== 'idle') {
          this.director.reset();
          this.toast('That effect hit a graphics problem, so your camera is back.');
          this.status();
        }
        return null;
      }
    }
  }

  function guessHead(box, h) {
    const w = h * 0.22;
    const height = h * 0.3;
    const cx = box.cx;
    const cy = box.y0 + height * 0.62;
    const eyeY = cy - height * 0.1;
    return {
      cx, cy, w, h: height, roll: 0, yaw: 0, eyeY, guessed: true,
      eyeA: { x: cx - w * 0.21, y: eyeY }, eyeB: { x: cx + w * 0.21, y: eyeY },
      forehead: { x: cx, y: cy - height / 2 }, chin: { x: cx, y: cy + height / 2 },
      nose: { x: cx, y: cy + height * 0.08 }, mouth: { x: cx, y: cy + height * 0.24 },
    };
  }

  // Tracker that lives in the extension's isolated world (see content/bridge.js).
  class RemoteTracker {
    constructor() {
      this.pending = new Map();
      this.nextId = 1;
    }

    connect() {
      this.connecting ||= new Promise((resolve, reject) => {
        let tries = 0;
        const attempt = () => {
          if (tries++ > 40) {
            this.connecting = null;
            return reject(new Error('extension not responding. Reload this tab.'));
          }
          const channel = new MessageChannel();
          const timer = setTimeout(attempt, 250);
          channel.port1.onmessage = ({ data }) => {
            if (data.type === 'hello') {
              clearTimeout(timer);
              this.port = channel.port1;
              resolve();
            } else this.receive(data);
          };
          window.postMessage({ mcm: 'connect' }, location.origin, [channel.port2]);
        };
        attempt();
      });
      return this.connecting;
    }

    receive(data) {
      if (data.type === 'ready') this.onReady?.resolve(data.delegate);
      else if (data.type === 'error') {
        this.loading = null;
        this.onReady?.reject(new Error(data.message));
      } else if (data.type === 'result') {
        const call = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) call?.reject(new Error(data.error));
        else call?.resolve(data.result);
      }
    }

    ready() {
      this.loading ||= this.connect().then(
        () => new Promise((resolve, reject) => {
          this.onReady = { resolve, reject };
          this.port.postMessage({ type: 'init' });
        }),
      );
      return this.loading;
    }

    async detect(bitmap, timestamp, wants) {
      await this.ready();
      const id = this.nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new Error('tracker timed out'));
        }, 8000);
        this.pending.set(id, {
          resolve: (v) => (clearTimeout(timer), resolve(v)),
          reject: (e) => (clearTimeout(timer), reject(e)),
        });
        this.port.postMessage({ type: 'detect', id, bitmap, timestamp, wants }, [bitmap]);
      });
    }

    openPractice() {
      this.connect().then(() => this.port.postMessage({ type: 'open-practice' }), () => {});
    }
  }

  Object.assign(MCM, { Studio, RemoteTracker });
})();
