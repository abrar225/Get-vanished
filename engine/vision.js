// MediaPipe hand, face and person trackers, loaded from files inside the
// extension. Runs in the content script's isolated world (Meet) or directly in
// the practice page, so a web page's security policy never gets in the way.
(() => {
  const MCM = (globalThis.__MCM ||= {});

  const fetcher = (url) => async (path) => {
    const response = await fetch(url(path));
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return new Uint8Array(await response.arrayBuffer());
  };

  async function loadAssets(url) {
    const get = fetcher(url);
    const [wasm, hands, face, segmenter] = await Promise.all([
      get('vendor/vision_wasm_internal.wasm'),
      get('models/hand_landmarker.task'),
      get('models/face_landmarker.task'),
      get('models/selfie_segmenter.tflite'),
    ]);
    return { wasm, hands, face, segmenter };
  }

  const points = (list) => list.map((p) => ({ x: p.x, y: p.y, z: p.z }));

  // Hand the wasm bytes straight to the loader: no script injection, no fetch.
  async function create(Task, wasm, model, delegate, options) {
    globalThis.ModuleFactory = globalThis.__MCM_ModuleFactory;
    globalThis.Module = { wasmBinary: wasm.buffer };
    return Task.createFromOptions(
      { wasmLoaderPath: '', wasmBinaryPath: 'vision_wasm_internal.wasm' },
      { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', ...options },
    );
  }

  const SEGMENT_OPTIONS = { outputConfidenceMasks: true, outputCategoryMask: false };

  async function build(assets, delegate) {
    const lib = globalThis.__MCM_VISION;
    const made = [];
    const add = async (Task, model, options) => {
      const task = await create(Task, assets.wasm, model, delegate, options);
      made.push(task);
      return task;
    };
    try {
      const hands = await add(lib.HandLandmarker, assets.hands, { numHands: 2 });
      const face = await add(lib.FaceLandmarker, assets.face, { numFaces: 1 });
      const segmenter = await add(lib.ImageSegmenter, assets.segmenter, SEGMENT_OPTIONS);
      return { hands, face, segmenter };
    } catch (error) {
      made.forEach((t) => t.close());
      throw error;
    }
  }

  // Copy a MediaPipe float mask into bytes. `invert` turns "background" into "person".
  function bytes(mask, invert = false) {
    const values = mask.getAsFloat32Array();
    const data = new Uint8Array(mask.width * mask.height);
    if (invert) for (let i = 0; i < data.length; i++) data[i] = (1 - values[i]) * 255;
    else for (let i = 0; i < data.length; i++) data[i] = values[i] * 255;
    return { data, w: mask.width, h: mask.height };
  }

  class Vision {
    constructor() {
      this.ts = 0;
    }

    async init(assets) {
      this.assets = assets;
      let failure;
      for (const delegate of ['GPU', 'CPU']) {
        try {
          this.tasks = await build(assets, delegate);
          this.delegate = delegate;
          // A broken GPU often only shows up on the first real run.
          const blank = new OffscreenCanvas(64, 64);
          blank.getContext('2d').fillRect(0, 0, 64, 64);
          this.detect(blank, 1, { hands: true, face: true, mask: true });
          return;
        } catch (error) {
          failure = error;
          this.close();
        }
      }
      throw failure;
    }

    close() {
      Object.values(this.tasks || {}).forEach((t) => t.close());
      this.tasks = null;
    }

    detect(image, timestamp, wants) {
      const { hands, face, segmenter } = this.tasks;
      this.ts = Math.max(this.ts + 1, timestamp);
      const out = {};
      if (wants.hands) {
        const r = hands.detectForVideo(image, this.ts);
        out.hands = r.landmarks.map((l, i) => ({ landmarks: points(l), world: points(r.worldLandmarks[i]) }));
      }
      if (wants.face) {
        const r = face.detectForVideo(image, this.ts);
        out.face = r.faceLandmarks[0] ? points(r.faceLandmarks[0]) : null;
      }
      if (wants.mask) {
        segmenter.segmentForVideo(image, this.ts, (r) => {
          out.mask = bytes(r.confidenceMasks[r.confidenceMasks.length - 1]);
        });
      }
      return out;
    }
  }

  // Tracker that runs in this same JavaScript world.
  class LocalTracker {
    constructor(url) {
      this.url = url;
    }

    ready() {
      this.loading ||= (async () => {
        const vision = new Vision();
        await vision.init(await loadAssets(this.url));
        this.vision = vision;
        return vision.delegate;
      })().catch((error) => {
        this.loading = null;
        throw error;
      });
      return this.loading;
    }

    async detect(image, timestamp, wants) {
      try {
        await this.ready();
        return this.vision.detect(image, timestamp, wants);
      } finally {
        image.close?.();
      }
    }
  }

  Object.assign(MCM, { Vision, LocalTracker });
})();
