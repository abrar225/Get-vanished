// Which power is playing, and where on its timeline we are.
//   idle -> casting -> gone -> returning -> idle
// An effect is { start(env, extra), render(env, data, t), gone?(env, data, seconds) }.
// render() must be a function of t so that "come back" can play it in reverse.
(() => {
  const MCM = (globalThis.__MCM ||= {});

  class Director {
    constructor() {
      this.reset();
    }

    reset() {
      this.state = 'idle';
      this.id = null;
      this.data = null;
      this.t = 0;
      this.t0 = 0;
    }

    cast(id, env, extra = {}) {
      if (this.state !== 'idle' || !MCM.effects[id]) return false;
      this.id = id;
      this.data = MCM.effects[id].start(env, extra);
      this.state = 'casting';
      this.t0 = env.now;
      this.t = 0;
      return true;
    }

    comeBack(now) {
      if (this.state !== 'gone' && this.state !== 'casting') return false;
      this.fromT = this.state === 'gone' ? 1 : this.t;
      this.state = 'returning';
      this.t0 = now;
      return true;
    }

    render(env) {
      if (this.state === 'idle') {
        env.live();
        return;
      }
      const power = MCM.power(this.id);
      const fx = MCM.effects[this.id];
      if (this.state === 'casting') {
        this.t = MCM.clamp((env.now - this.t0) / power.duration);
        fx.render(env, this.data, this.t);
        if (this.t >= 1) {
          this.state = 'gone';
          this.t0 = env.now;
        }
      } else if (this.state === 'gone') {
        env.plate();
        fx.gone?.(env, this.data, (env.now - this.t0) / 1000);
      } else {
        const r = MCM.clamp((env.now - this.t0) / (power.back * Math.max(0.3, this.fromT)));
        this.t = this.fromT * (1 - MCM.smooth(r));
        fx.render(env, this.data, this.t);
        if (r >= 1) this.reset();
      }
    }
  }

  MCM.Director = Director;
})();
