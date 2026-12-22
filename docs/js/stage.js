// A small theatre that plays the extension's real effects on a drawn stand-in:
// wind-up, vanish, empty room, come back. No camera and no video files.
(() => {
  const MCM = globalThis.__MCM;
  const W = 1280;
  const H = 720;
  const WINDUP = 900;
  const GONE = 1200;

  class Theatre {
    constructor(canvas, { onPower, onEnd } = {}) {
      canvas.width = W;
      canvas.height = H;
      this.g = canvas.getContext('2d');
      this.canvas = canvas;
      this.onPower = onPower;
      this.onEnd = onEnd;
      this.room = scene.room();
      this.studio = new MCM.Studio({ ready: () => Promise.resolve() });
      this.studio.plate = this.room;
      this.studio.settings.shake = true;
      this.studio.settings.softFlash = true;
      this.visible = false;
      this.paused = false;
      this.id = null;
      this.clock = 0;
      new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        this.run();
      }, { threshold: 0.08 }).observe(canvas);
      document.addEventListener('visibilitychange', () => this.run());
      this.g.drawImage(scene.composite(this.room, scene.person('none')), 0, 0);
    }

    play(id) {
      const power = MCM.power(id);
      if (!power) return;
      try {
        const handSet = scene.HANDSET[id] || 'none';
        const layer = scene.person(handSet);
        const live = scene.composite(this.room, layer);
        const studio = this.studio;
        studio.latest = { hands: [], face: null, mask: scene.maskOf(layer) };
        studio.box = studio.measure(W, H);
        const hands = scene.hands(handSet);
        this.envAt = (now) => studio.environment(live, W, H, now, scene.face(), hands);
        const env = this.envAt(50000);
        const extra = id === 'portal' ? { circle: { x: 940, y: 300, r: 90 } } : { dir: 1 };
        this.data = MCM.effects[id].start(env, extra);
        env.r.end();
        const h = hands[0];
        this.anchor = h ? { x: h.center.x / H, y: h.center.y / H, r: h.palm / H } : null;
        this.id = id;
        this.power = power;
        this.clock = 0;
        this.onPower?.(power);
        this.draw(); // first frame at once, even if the loop is paused
        this.run();
      } catch (error) {
        this.fail(error);
      }
    }

    pause(value) {
      this.paused = value;
      this.run();
    }

    fail(error) {
      console.warn('[theatre]', error);
      this.id = null;
      this.canvas.dispatchEvent(new CustomEvent('unsupported', { bubbles: true }));
    }

    run() {
      const go = this.id && this.visible && !this.paused && !document.hidden;
      if (go && !this.raf) {
        this.last = performance.now();
        const tick = (now) => {
          this.clock += Math.min(60, now - this.last);
          this.last = now;
          this.raf = requestAnimationFrame(tick);
          try {
            this.draw();
          } catch (error) {
            this.fail(error);
            this.run();
          }
        };
        this.raf = requestAnimationFrame(tick);
      } else if (!go && this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
    }

    draw() {
      const { id, power, clock } = this;
      const fx = MCM.effects[id];
      const env = this.envAt(50000 + clock);
      const cast = clock - WINDUP;
      const after = cast - power.duration;
      const back = after - GONE;
      if (cast < 0) {
        env.live();
        if (this.anchor) this.studio.charge(env, { candidate: id, progress: Math.min(1, clock / (WINDUP * 0.85)), anchor: this.anchor });
      } else if (after < 0) {
        fx.render(env, this.data, cast / power.duration);
      } else if (back < 0) {
        env.plate();
        fx.gone?.(env, this.data, after / 1000);
      } else if (back < power.back) {
        fx.render(env, this.data, 1 - MCM.smooth(back / power.back));
      } else {
        env.live();
      }
      env.post.flash = [...env.post.flash.slice(0, 3), env.post.flash[3] * 0.3];
      this.g.drawImage(env.r.end(), 0, 0);
      this.onProgress?.(Math.min(1, clock / (WINDUP + power.duration + GONE + power.back)));
      if (back >= power.back + 500) {
        this.clock = 0;
        this.onEnd?.(power);
      }
    }
  }

  globalThis.Theatre = Theatre;
})();
