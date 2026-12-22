// A small WebGL2 compositor. Effects draw in order, back to front, so things can
// pass behind and in front of the person; glowing draws also feed a bloom pass.
(() => {
  const MCM = (globalThis.__MCM ||= {});
  const { clamp } = MCM;

  const colors = new Map();
  function rgb(value) {
    if (Array.isArray(value)) return value;
    let c = colors.get(value);
    if (!c) {
      const n = parseInt(value.slice(1), 16);
      c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
      colors.set(value, c);
    }
    return c;
  }
  const rgba = (value, a) => [...rgb(value), a];

  // Finishing controls, reset to "no change" at the start of every frame.
  const neutral = (w, h) => ({
    bloom: 1, shake: [0, 0], zoom: [w / 2, h / 2, 1], aberration: 0, shocks: [], shockWidth: h * 0.035, lens: [0, 0, 0, 0],
    heat: 0, crt: [1, 1, 0], scan: 0, saturation: 1, contrast: 1, brightness: 1, tint: [1, 1, 1], invert: [0, 0, 0, 0],
    vignette: [0, 0, 0, 0], grain: 0, bars: 0, flash: [1, 1, 1, 0],
  });

  class Renderer {
    constructor() {
      this.canvas = new OffscreenCanvas(2, 2);
      const gl = this.canvas.getContext('webgl2', {
        alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true,
        preserveDrawingBuffer: true, powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('WebGL2 is not available in this browser');
      this.gl = gl;
      this.lost = false;
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
      });
      this.programs = new Map();
      this.textures = new Map();
      this.targets = new Map();
      this.w = this.h = 0;
      this.paintCanvas = new OffscreenCanvas(2, 2);
      this.paintCtx = this.paintCanvas.getContext('2d');
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      this.meshBuffer = gl.createBuffer();
      this.meshArray = gl.createVertexArray();
      this.emptyArray = gl.createVertexArray();
      gl.bindVertexArray(this.meshArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meshBuffer);
      [0, 8, 16].forEach((offset, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 24, offset);
      });
      gl.bindVertexArray(this.emptyArray);
      this.empty = this.texture('empty');
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }

    // ---- plumbing ----

    program(name, vertex, fragment) {
      let p = this.programs.get(name);
      if (p) return p;
      const { gl } = this;
      const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
          throw new Error(`Shader ${name}: ${gl.getShaderInfoLog(shader)}`);
        }
        return shader;
      };
      const handle = gl.createProgram();
      gl.attachShader(handle, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(handle, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(handle);
      if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(`Program ${name}: ${gl.getProgramInfoLog(handle)}`);
      }
      const uniforms = [];
      const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(handle, i);
        const key = info.name.replace(/\[0\]$/, '');
        uniforms.push({ key, type: info.type, size: info.size, location: gl.getUniformLocation(handle, info.name) });
      }
      p = { handle, uniforms };
      this.programs.set(name, p);
      return p;
    }

    use(p, values) {
      const { gl } = this;
      gl.useProgram(p.handle);
      let unit = 0;
      for (const u of p.uniforms) {
        const v = values[u.key] ?? (u.key === 'uRes' ? [this.w, this.h] : u.key === 'uTime' ? this.time : u.key === 'uGain' ? 1 : null);
        if (u.type === gl.SAMPLER_2D) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, v || this.empty);
          gl.uniform1i(u.location, unit++);
        } else if (v === null || v === undefined) {
          // Unset values must not leak from the previous draw.
          const n = { [gl.FLOAT]: 1, [gl.FLOAT_VEC2]: 2, [gl.FLOAT_VEC3]: 3, [gl.FLOAT_VEC4]: 4, [gl.INT]: 1 }[u.type];
          if (u.type === gl.INT) gl.uniform1i(u.location, 0);
          else if (n) gl[`uniform${n}fv`](u.location, new Float32Array(n * u.size));
        } else if (u.type === gl.FLOAT) {
          if (u.size > 1) gl.uniform1fv(u.location, v);
          else gl.uniform1f(u.location, v);
        } else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.location, v);
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.location, v);
        else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.location, v);
        else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.location, false, v);
        else if (u.type === gl.INT) gl.uniform1i(u.location, v);
      }
    }

    texture(name) {
      const { gl } = this;
      let t = this.textures.get(name);
      if (!t) {
        t = gl.createTexture();
        this.textures.set(name, t);
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      } else gl.bindTexture(gl.TEXTURE_2D, t);
      return t;
    }

    upload(name, source, premultiply = false) {
      const { gl } = this;
      gl.activeTexture(gl.TEXTURE0);
      const t = this.texture(name);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      return t;
    }

    // One-channel data such as a segmentation mask.
    uploadMask(name, { data, w, h }) {
      const { gl } = this;
      gl.activeTexture(gl.TEXTURE0);
      const t = this.texture(name);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      return t;
    }

    target(name, w, h) {
      const { gl } = this;
      let t = this.targets.get(name);
      if (t && t.w === w && t.h === h) return t;
      if (t) {
        gl.deleteFramebuffer(t.fbo);
        gl.deleteTexture(t.tex);
      }
      gl.activeTexture(gl.TEXTURE0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      t = { fbo, tex, w, h };
      this.targets.set(name, t);
      return t;
    }

    bind(target, blend = 'over') {
      const { gl } = this;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
      gl.viewport(0, 0, target ? target.w : this.w, target ? target.h : this.h);
      if (blend === 'none') return gl.disable(gl.BLEND);
      gl.enable(gl.BLEND);
      if (blend === 'add') gl.blendFunc(gl.ONE, gl.ONE);
      else if (blend === 'screen') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    full(name, body, values, target, blend) {
      const { VS_FULL, FRAG } = MCM.shaders;
      const p = this.program(name, VS_FULL, FRAG(body));
      this.bind(target, blend);
      this.gl.bindVertexArray(this.emptyArray);
      this.use(p, { uFlip: target ? 1 : -1, ...values });
      this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    }

    // Draw once into the picture and, if it glows, once into the bloom source.
    twice(glow, blend, draw) {
      draw(this.scene, blend, 1);
      if (glow > 0) {
        draw(this.emit, 'add', glow);
        this.glowing = true;
      }
    }

    // ---- frame ----

    begin(frame, w, h, time) {
      if (w !== this.w || h !== this.h) {
        this.w = this.canvas.width = w;
        this.h = this.canvas.height = h;
        this.paintCanvas.width = w;
        this.paintCanvas.height = h;
      }
      const { gl } = this;
      this.time = time % 1000;
      this.frameTex = this.upload('frame', frame);
      this.scene = this.target('scene', w, h);
      this.emit = this.target('emit', Math.ceil(w / 2), Math.ceil(h / 2));
      for (const t of [this.scene, this.emit]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      this.glowing = false;
      this.post = neutral(w, h);
    }

    setMask(mask) {
      if (mask === this.maskSource) return;
      this.maskSource = mask;
      this.maskTex = mask ? this.uploadMask('mask', mask) : null;
      this.maskSize = mask ? [mask.w, mask.h] : [1, 1];
    }

    setPlate(plate) {
      if (plate === this.plateSource) return;
      this.plateSource = plate;
      this.plateTex = plate ? this.upload('plate', plate) : null;
    }

    // Keep a still of the person as they are right now.
    freeze(name) {
      const still = this.target(`still:${name}`, this.w, this.h);
      const mask = this.target(`mask:${name}`, this.w, this.h);
      const blit = { uUv: [0, 0, 1, 1] };
      this.full('blit', MCM.shaders.BLIT, { ...blit, uTex: this.frameTex }, still, 'none');
      this.full('blit', MCM.shaders.BLIT, { ...blit, uTex: this.maskTex }, mask, 'none');
    }

    source(name = 'live') {
      const still = name !== 'live' && this.targets.get(`still:${name}`);
      if (!still) return { src: this.frameTex, mask: this.maskTex };
      return { src: still.tex, mask: this.targets.get(`mask:${name}`).tex };
    }

    // ---- drawing ----

    backdrop(which, alpha = 1, brightness = 1) {
      if (alpha <= 0.002) return;
      let tex = this.frameTex;
      let uv = [0, 0, 1, 1];
      if (which === 'plate' && this.plateTex) {
        tex = this.plateTex;
        const s = Math.max(this.w / this.plateSource.width, this.h / this.plateSource.height);
        const sw = this.w / (this.plateSource.width * s);
        const sh = this.h / (this.plateSource.height * s);
        uv = [(1 - sw) / 2, (1 - sh) / 2, sw, sh];
      } else if (which !== 'live' && which !== 'plate') tex = this.source(which).src;
      this.full('backdrop', MCM.shaders.BACKDROP,
        { uTex: tex, uUv: uv, uAlpha: clamp(alpha), uBright: brightness }, this.scene, 'over');
    }

    person(o = {}) {
      const alpha = o.alpha ?? 1;
      if (alpha <= 0.002) return;
      const { src, mask } = this.source(o.source);
      if (!mask) return;
      const dissolve = o.dissolve || {};
      const warp = o.warp || {};
      const pivot = o.pivot || [this.w / 2, this.h / 2];
      const size = (v) => (Math.abs(v) < 1e-3 ? 1e-3 : v); // negative mirrors
      const sx = size(o.sx ?? o.scale ?? 1);
      const sy = size(o.sy ?? o.scale ?? 1);
      const c = Math.cos(o.rot || 0);
      const s = Math.sin(o.rot || 0);
      // Column-major: output pixel -> source pixel.
      const a = c / sx;
      const b = -s / sy;
      const d = s / sx;
      const e = c / sy;
      const tx = pivot[0] + (o.dx || 0);
      const ty = pivot[1] + (o.dy || 0);
      const inv = [a, b, 0, d, e, 0, pivot[0] - a * tx - d * ty, pivot[1] - b * tx - e * ty, 1];
      const cuts = o.cuts || [];
      const values = {
        uSrc: src, uMask: mask, uMaskTexel: [1 / this.maskSize[0], 1 / this.maskSize[1]], uInv: inv, uAlpha: clamp(alpha),
        uRefine: o.refine === false ? 0 : 1,
        uDissolve: dissolve.amount || 0, uDissolveMode: dissolve.mode || 0, uOrigin: dissolve.origin || [0, 0, 0, 0],
        uEdge: rgb(dissolve.edge || '#ffffff'), uEdgeW: dissolve.width ?? 0.05,
        uTint: o.tint ? rgba(o.tint[0], o.tint[1]) : [0, 0, 0, 0],
        uShadow: o.shadow ? rgba(o.shadow[0], o.shadow[1]) : [0, 0, 0, 0],
        uRim: o.rim ? rgba(o.rim[0], o.rim[1]) : [0, 0, 0, 0], uRimW: o.rim ? o.rim[2] : 0,
        uSplit: o.split || 0, uWarp: warp.mode || 0, uWarpA: warp.a || [0, 0, 0, 0], uWarpB: warp.b || [0, 0, 0, 0],
        uCuts: cuts.length, uCut: cuts.length ? pad(cuts.flatMap((k) => k.line), 9) : null,
        uCutShift: cuts.length ? pad(cuts.map((k) => k.shift), 3) : null,
      };
      const { VS_FULL, FRAG, PERSON } = MCM.shaders;
      const p = this.program('person', VS_FULL, FRAG(PERSON));
      const glow = o.glow ?? (o.rim || dissolve.amount ? 1 : 0);
      this.twice(glow, o.blend || 'over', (target, blend, gain) => {
        this.bind(target, blend);
        this.gl.bindVertexArray(this.emptyArray);
        this.use(p, { uFlip: 1, ...values, uGain: gain, uEmitOnly: target === this.emit ? 1 : 0 });
        this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
      });
    }

    // A named procedural shader from the library.
    effect(name, values = {}, { blend = 'over', glow = 0 } = {}) {
      if (values.uPower !== undefined && values.uPower <= 0.002) return;
      const uniforms = { uMask: this.maskTex, ...values };
      for (const key of Object.keys(uniforms)) if (typeof uniforms[key] === 'string') uniforms[key] = rgb(uniforms[key]);
      this.twice(glow, blend, (target, b, gain) => this.full(`fx:${name}`, MCM.shaders.EFFECTS[name], { ...uniforms, uGain: gain }, target, b));
    }

    // Vector art drawn with the 2D canvas API, placed at this depth.
    paint(draw, { blend = 'over', glow = 0, alpha = 1 } = {}) {
      if (alpha <= 0.002) return;
      const g = this.paintCtx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.filter = 'none';
      g.clearRect(0, 0, this.w, this.h);
      g.save();
      draw(g);
      g.restore();
      const tex = this.upload('paint', this.paintCanvas, true);
      this.twice(glow, blend, (target, b, gain) =>
        this.full('blit', MCM.shaders.BLIT, { uTex: tex, uUv: [0, 0, 1, 1], uGain: gain * clamp(alpha) }, target, b));
    }

    // The person broken into particles.
    dust(o) {
      if (!(o.progress > 0)) return;
      const { src, mask } = this.source(o.source);
      if (!mask) return;
      const { gl } = this;
      const { DUST_VS, DUST_FS } = MCM.shaders;
      const p = this.program('dust', DUST_VS, DUST_FS);
      const cell = (o.cell || 5) * (this.h / 720);
      const box = o.box;
      const cols = Math.max(1, Math.min(260, Math.round((box.x1 - box.x0) / cell)));
      const rows = Math.max(1, Math.min(200, Math.round((box.y1 - box.y0) / cell)));
      const values = {
        uSrc: src, uMask: mask, uBox: [box.x0, box.y0, box.x1, box.y1], uGrid: [cols, rows], uProgress: o.progress,
        uMode: o.mode || 0, uDissolveMode: o.order || 0, uOrigin: o.origin || [this.w / 2, this.h / 2, 0, 0],
        uParam: o.param || [320, 160, 0, 0], uSize: o.size || 1, uColor: rgb(o.color || '#ffffff'), uRound: o.round ?? 0,
      };
      this.twice(o.glow || 0, o.blend || 'over', (target, blend, gain) => {
        this.bind(target, blend);
        gl.bindVertexArray(this.emptyArray);
        this.use(p, { ...values, uGain: gain });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cols * rows);
      });
    }

    sparks(o) {
      const alpha = o.alpha ?? 1;
      if (alpha <= 0.002 || o.age < 0) return;
      const { gl } = this;
      const { SPARK_VS, SPARK_FS } = MCM.shaders;
      const p = this.program('sparks', SPARK_VS, SPARK_FS);
      const count = o.count || 120;
      const values = {
        uOrigin: o.origin, uMotion: o.motion || [300, 200, 0, 0], uColor: rgba(o.color || '#ffffff', clamp(alpha)),
        uAge: o.age, uLife: o.life || 1, uSize: o.size || 4, uSeed: o.seed || 0, uStretch: o.stretch ?? 1,
        uMode: o.mode || 0, uCount: count,
      };
      this.twice(o.glow ?? 1, o.blend || 'add', (target, blend, gain) => {
        this.bind(target, blend);
        gl.bindVertexArray(this.emptyArray);
        this.use(p, { ...values, uGain: gain });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      });
    }

    // vertices: [x, y, sourceX, sourceY, shade, alpha] per corner, three per triangle.
    mesh(vertices, o = {}) {
      if (!vertices.length) return;
      const { src, mask } = this.source(o.source);
      const { gl } = this;
      const { MESH_VS, MESH_FS } = MCM.shaders;
      const p = this.program('mesh', MESH_VS, MESH_FS);
      const data = vertices instanceof Float32Array ? vertices : new Float32Array(vertices);
      gl.bindVertexArray(this.meshArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meshBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      this.twice(o.glow || 0, o.blend || 'over', (target, blend, gain) => {
        this.bind(target, blend);
        gl.bindVertexArray(this.meshArray);
        this.use(p, {
          uSrc: o.texture || src, uMask: mask, uMasked: o.masked ? 1 : 0, uAlpha: o.alpha ?? 1, uGain: gain,
          uTint: rgb(o.tint || '#ffffff'), uTintAmt: o.tintAmount || 0,
        });
        gl.drawArrays(gl.TRIANGLES, 0, data.length / 6);
      });
    }

    // Bloom and finishing, then onto the output canvas.
    end() {
      const post = this.post;
      const { BLUR, BLIT, POST } = MCM.shaders;
      const q = [this.target('qa', Math.ceil(this.w / 4), Math.ceil(this.h / 4)), this.target('qb', Math.ceil(this.w / 4), Math.ceil(this.h / 4))];
      const e = [this.target('ea', Math.ceil(this.w / 8), Math.ceil(this.h / 8)), this.target('eb', Math.ceil(this.w / 8), Math.ceil(this.h / 8))];
      const bloom = this.glowing && post.bloom > 0;
      if (bloom) {
        let from = this.emit;
        for (const [a, b] of [q, e]) {
          this.full('blit', BLIT, { uTex: from.tex, uUv: [0, 0, 1, 1] }, a, 'none');
          this.full('blur', BLUR, { uTex: a.tex, uDir: [1 / a.w, 0] }, b, 'none');
          this.full('blur', BLUR, { uTex: b.tex, uDir: [0, 1 / a.h] }, a, 'none');
          from = a;
        }
      }
      const shocks = new Float32Array(16);
      post.shocks.slice(0, 4).forEach((s, i) => shocks.set(s, i * 4));
      this.full('post', POST, {
        uScene: this.scene.tex, uBloomA: q[0].tex, uBloomB: e[0].tex, uBloom: bloom ? post.bloom : 0,
        uShake: post.shake, uZoom: post.zoom, uAberr: post.aberration, uShock: shocks, uShockW: post.shockWidth,
        uLens: post.lens, uHeat: post.heat, uCrt: post.crt, uScan: post.scan,
        uGrade: [post.saturation, post.contrast, post.brightness], uTintMul: post.tint, uInvert: post.invert,
        uVignette: post.vignette, uGrain: post.grain, uBars: post.bars, uFlash: post.flash,
      }, null, 'none');
      return this.canvas;
    }
  }

  const pad = (list, n) => {
    const out = new Float32Array(n);
    out.set(list.slice(0, n));
    return out;
  };

  Object.assign(MCM, { Renderer, rgb });
})();
