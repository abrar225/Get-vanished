// Turns hand + face landmarks into gestures. Pure logic: no DOM, so it is unit-testable.
//
// Coordinates: "units" are frame heights. x = landmark.x * (width / height), y = landmark.y.
(() => {
  const MCM = (globalThis.__MCM ||= {});

  const FINGERS = { index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
  const GRACE_MS = 240; // tolerate brief tracking dropouts while holding a pose
  const RELEASE_MS = 450; // pose must be dropped this long before it can fire again
  const HISTORY_MS = 2200;
  const DRIFT = 0.06; // a held pose whose hands wander further than this starts its hold again

  const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
  const len = (v) => Math.hypot(v[0], v[1], v[2]);
  const d3 = (a, b) => len(sub(a, b));
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cos = (u, v) => (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (len(u) * len(v) || 1e-9);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  // One Euro filter: steady when still, quick when moving.
  class OneEuro {
    constructor(minCutoff = 1.7, beta = 9) {
      this.minCutoff = minCutoff;
      this.beta = beta;
      this.x = null;
    }

    static alpha(cutoff, dt) {
      return 1 / (1 + 1 / (MCM.TAU * cutoff * dt));
    }

    next(value, now) {
      if (this.x === null || now - this.t > 400) {
        this.x = value;
        this.dx = 0;
        this.t = now;
        return value;
      }
      const dt = Math.max(1, now - this.t) / 1000;
      this.t = now;
      this.dx += ((value - this.x) / dt - this.dx) * OneEuro.alpha(1, dt);
      this.x += (value - this.x) * OneEuro.alpha(this.minCutoff + this.beta * Math.abs(this.dx), dt);
      return this.x;
    }
  }

  // hand: { landmarks: 21 normalised points, world?: 21 metric points }
  function handInfo(hand, aspect) {
    const pts = hand.landmarks.map((p) => ({ x: p.x * aspect, y: p.y, z: (p.z || 0) * aspect }));
    const s = hand.world && hand.world.length === 21 ? hand.world : pts; // shape is judged in 3D
    const palm3 = d3(s[0], s[9]) || 1e-6;
    const palm = Math.max(d2(pts[0], pts[9]), d2(pts[5], pts[17]), 1e-6);
    // Depth is the weakest part of the estimate: fingertips that visibly touch often read as apart in 3D.
    // So take whichever view is closer (0.2 of a palm on screen counts like 0.36 in 3D).
    const touch = (i) => Math.min(d3(s[4], s[i]) / palm3, (d2(pts[4], pts[i]) / palm) * 1.8);
    const bend = (i, j, k, l) => (Math.acos(MCM.clamp(cos(sub(s[j], s[i]), sub(s[l], s[k])), -1, 1)) * 180) / Math.PI;
    const ext = {};
    for (const [name, [m, p, , t]] of Object.entries(FINGERS)) {
      const straight = cos(sub(s[p], s[m]), sub(s[t], s[p])) > 0.57; // < ~55 degrees of bend
      const reaching = d3(s[0], s[t]) > d3(s[0], s[p]) * 1.08;
      ext[name] = straight && reaching;
    }
    // Out to the side: straight, and the tip clearly further from the little finger than its last joint.
    ext.thumb = bend(2, 3, 3, 4) < 50 && d3(s[4], s[17]) > d3(s[3], s[17]) * 1.08;
    const spread = (Math.acos(MCM.clamp(cos(sub(s[8], s[5]), sub(s[12], s[9])), -1, 1)) * 180) / Math.PI;
    const up = ext.index + ext.middle + ext.ring + ext.pinky;
    const pinchIndex = touch(8);

    // A pinch keeps the index finger reaching out to the thumb; in a fist it is curled back to the palm.
    const pinching = pinchIndex < 0.36 && d3(s[0], s[8]) / palm3 > 1.1 && !ext.middle && !ext.ring && !ext.pinky;

    let pose = 'other';
    const thumbUp = pts[4].y < pts[2].y - palm * 0.35 && pts[4].y < pts[5].y - palm * 0.2;
    const thumbDown = pts[4].y > pts[2].y + palm * 0.3 && pts[4].y > pts[5].y + palm * 0.25;
    if (pinchIndex < 0.38 && ext.middle && ext.ring && ext.pinky) pose = 'ok';
    else if (pinching) pose = 'pinch';
    else if (up === 0) pose = ext.thumb && thumbUp ? 'thumbsup' : ext.thumb && thumbDown ? 'thumbsdown' : 'fist';
    else if (up === 4) pose = 'open';
    else if (up === 3 && ext.index && ext.middle && ext.ring) pose = 'three';
    else if (up === 2 && ext.index && ext.middle) pose = ext.thumb ? 'three' : spread > 11 ? 'v' : 'two';
    else if (up === 2 && ext.index && ext.pinky) pose = 'horns';
    else if (up === 1 && ext.index) pose = 'point';

    const center = [0, 5, 9, 13, 17].reduce((c, i) => ({ x: c.x + pts[i].x / 5, y: c.y + pts[i].y / 5 }), { x: 0, y: 0 });
    return {
      pts,
      ext,
      up,
      pose,
      palm,
      center,
      spread,
      pinchIndex,
      pinching,
      // Thumb and index meeting out in front, whatever the other fingers do (a slingshot band, an OK sign).
      band: pinchIndex < 0.36 && d3(s[0], s[8]) / palm3 > 1.1,
      // Direction the fingers point: 0 = straight up, +/-90 = sideways.
      angle: (Math.atan2(pts[9].x - pts[0].x, pts[0].y - pts[9].y) * 180) / Math.PI,
      pinch: d3(s[4], s[12]) / palm3, // thumb tip to middle tip (for the snap)
      snapTouch: touch(12),
      midReach: d3(s[0], s[12]) / palm3, // middle tip to wrist
    };
  }

  function faceInfo(lm, aspect) {
    if (!lm || lm.length < 455) return null;
    const p = (i) => ({ x: lm[i].x * aspect, y: lm[i].y });
    // "A" is on the left of the unmirrored image, "B" on the right.
    const eyeA = mid(p(33), p(133));
    const eyeB = mid(p(362), p(263));
    const sideA = p(234);
    const sideB = p(454);
    const forehead = p(10);
    const chin = p(152);
    const nose = p(1);
    const w = d2(sideA, sideB);
    const h = d2(forehead, chin);
    const cx = (sideA.x + sideB.x) / 2;
    const cy = (forehead.y + chin.y) / 2;
    return {
      cx,
      cy,
      w,
      h,
      eyeA,
      eyeB,
      eyeY: (eyeA.y + eyeB.y) / 2,
      forehead,
      chin,
      nose,
      mouth: mid(p(13), p(14)),
      roll: Math.atan2(eyeB.y - eyeA.y, eyeB.x - eyeA.x),
      yaw: (nose.x - cx) / (w || 1),
    };
  }

  // Anchors remember where each hand was, so that drifting hands can be told from held ones.
  const around = (h) => ({ x: h.center.x, y: h.center.y, r: h.palm, at: [h.center] });
  const between = (a, b) => ({ ...mid(a.center, b.center), r: (a.palm + b.palm) / 2, at: [a.center, b.center] });
  const drifted = (from, to) => !!from?.at && !!to.at && from.at.length === to.at.length &&
    from.at.some((p, i) => d2(p, to.at[i]) > DRIFT);
  const still = (h) => (h.speed || 0) < 0.35;
  const upright = (h) => Math.abs(h.angle) < 38;
  // Held up on purpose, not lying on the desk or the keyboard at the bottom of the picture.
  const raised = (h) => upright(h) && h.center.y < 0.88;
  // Index and middle up. Spread (V) or together reads differently from one person to the next, so both count.
  const twoFingers = (h) => h.pose === 'v' || h.pose === 'two';

  // The "time out" sign: one flat hand lying on top of one standing hand.
  function timeOut(flat, post) {
    return flat.up >= 3 && post.up >= 3 && Math.abs(flat.angle) > 55 && Math.abs(flat.angle) < 125 &&
      Math.abs(post.angle) < 35 && d2(post.pts[12], flat.center) < flat.palm * 1.15 && post.center.y > flat.center.y;
  }

  // Poses that can simply be held, per segment. Returns { id, anchor } or null.
  const STATIC = {
    heroes(hands, face, a, b) {
      if (a) {
        // Telepath: an index finger on each temple.
        const pointing = (h) => h.ext.index && !h.ext.ring && !h.ext.pinky;
        if (face && pointing(a) && pointing(b)) {
          const reach = face.w * 0.55;
          const ta = { x: face.cx - face.w / 2, y: face.eyeY };
          const tb = { x: face.cx + face.w / 2, y: face.eyeY };
          if (d2(a.pts[8], ta) < reach && d2(b.pts[8], tb) < reach) {
            return { id: 'telepath', anchor: { x: face.cx, y: face.eyeY, r: face.w * 0.6 } };
          }
        }
        if (a.pose === 'fist' && b.pose === 'fist') return { id: 'claws', anchor: between(a, b) };
        // Gold rings: two open palms, apart, clear of the face and not waving about.
        const clear = (h) => !face || Math.abs(h.center.x - face.cx) > face.w * 0.6 || h.center.y > face.chin.y;
        if (a.pose === 'open' && b.pose === 'open' && raised(a) && raised(b) && clear(a) && clear(b) && still(a) && still(b) &&
            Math.abs(a.center.x - b.center.x) > (a.palm + b.palm) * 0.6) {
          return { id: 'rings', anchor: between(a, b) };
        }
      }
      if (!face) return null;
      for (const h of hands) {
        if (h.pose === 'open' && Math.abs(h.center.x - face.cx) < face.w * 0.45 &&
            Math.abs(h.center.y - face.cy) < face.h * 0.45 && (h.speed || 0) < 0.9) {
          return { id: 'mask', anchor: around(h) };
        }
        if (twoFingers(h)) {
          const v = mid(h.pts[6], h.pts[10]);
          if (Math.abs(v.y - face.eyeY) < face.h * 0.3 && Math.abs(v.x - face.cx) < face.w * 0.8) {
            return { id: 'optic', anchor: around(h) };
          }
        }
        if (h.pose === 'fist' && !hands.some((o) => o !== h && o.pose === 'fist')) {
          const beside = Math.abs(h.center.x - face.cx) > face.w * 0.6;
          if ((h.center.y < face.eyeY && beside) || h.center.y < face.forehead.y) {
            return { id: 'bifrost', anchor: around(h) };
          }
        }
      }
      return null;
    },

    anime(hands, face, a, b) {
      const chin = face ? face.chin.y : 0.55;
      if (a) {
        const apart = d2(a.center, b.center);
        const palm = (a.palm + b.palm) / 2;
        if (timeOut(a, b) || timeOut(b, a)) return { id: 'freeze', anchor: between(a, b) };
        const seal = (h) => twoFingers(h) || h.pose === 'point';
        if (seal(a) && seal(b) && apart < palm * 3.2) return { id: 'kaleido', anchor: between(a, b) };
        // Lotus: wrists close, hands open, fingers upright or fanned outwards like petals.
        // (Palms pressed flat together mostly reach the tracker as one hand, so that cannot be asked for.)
        const petals = a.up >= 3 && b.up >= 3 && a.angle > -65 && a.angle < 25 && b.angle < 65 && b.angle > -25;
        if (petals && d2(a.pts[0], b.pts[0]) < palm * 2.4 && apart < palm * 3.8 && still(a) && still(b) &&
            a.center.y < 0.88 && b.center.y < 0.88 && (a.center.y + b.center.y) / 2 > chin - palm * 0.4) {
          return { id: 'lotus', anchor: between(a, b) };
        }
        if (a.pose === 'open' && b.pose === 'open' && raised(a) && raised(b) && b.center.x - a.center.x > 0.95 && still(a) && still(b)) {
          return { id: 'storm', anchor: between(a, b) };
        }
        if (a.pose === 'fist' && b.pose === 'fist' && a.center.y > chin - a.palm * 0.3 && b.center.y > chin - b.palm * 0.3) {
          return { id: 'phoenix', anchor: between(a, b) };
        }
      }
      // Snow Globe: a round OK sign (a little globe) held at the chest.
      const globes = hands.filter((h) => h.pose === 'ok');
      if (globes.length === 1) {
        const h = globes[0];
        if (Math.abs(h.angle) < 60 && still(h) && h.center.y > chin - (face ? face.h * 0.2 : 0)) {
          return { id: 'globe', anchor: around(h) };
        }
      }
      return null;
    },

    exits(hands, face) {
      for (const h of hands) {
        if (!still(h)) continue;
        if (h.pose === 'thumbsdown') return { id: 'tv', anchor: around(h) };
        if (h.pose === 'horns') return { id: 'code', anchor: around(h) };
        if (h.pose === 'ok') return { id: 'blackhole', anchor: around(h) };
        if (h.pose === 'three') return { id: 'confetti', anchor: around(h) };
        if (h.pose === 'point' && upright(h) && h.pts[8].y < (face ? face.forehead.y : 0.2)) {
          return { id: 'beamup', anchor: { x: h.pts[8].x, y: h.pts[8].y, r: h.palm * 0.6, at: [h.center] } };
        }
      }
      return null;
    },
  };

  function staticGesture(hands, face, segment = 'heroes') {
    const [a, b] = hands.length >= 2 ? [...hands].sort((x, y) => x.center.x - y.center.x).slice(0, 2) : [];
    return STATIC[segment](hands, face, a, b);
  }

  // Looks for a full loop at the end of a fingertip trail [{t,x,y}].
  function findCircle(trail) {
    let best = 0;
    for (let start = trail.length - 10; start >= 0; start--) {
      const seg = trail.slice(start);
      let cx = 0;
      let cy = 0;
      for (const p of seg) {
        cx += p.x / seg.length;
        cy += p.y / seg.length;
      }
      let total = 0;
      let absolute = 0;
      let prev = Math.atan2(seg[0].y - cy, seg[0].x - cx);
      const radii = [Math.hypot(seg[0].x - cx, seg[0].y - cy)];
      for (let i = 1; i < seg.length; i++) {
        const a = Math.atan2(seg[i].y - cy, seg[i].x - cx);
        let step = a - prev;
        if (step > Math.PI) step -= MCM.TAU;
        if (step < -Math.PI) step += MCM.TAU;
        total += step;
        absolute += Math.abs(step);
        prev = a;
        radii.push(Math.hypot(seg[i].x - cx, seg[i].y - cy));
      }
      const r = radii.reduce((s, v) => s + v, 0) / radii.length;
      const sd = Math.sqrt(radii.reduce((s, v) => s + (v - r) ** 2, 0) / radii.length);
      const round = r > 0.05 && sd / r < 0.38 && Math.abs(total) > absolute * 0.8;
      if (!round) continue;
      best = Math.max(best, Math.abs(total) / MCM.TAU);
      if (Math.abs(total) >= MCM.TAU * 0.93) return { cx, cy, r, progress: 1 };
    }
    return { progress: Math.min(best, 0.99) };
  }

  // How many times a side-to-side movement has turned around.
  function reversals(samples, swing) {
    let turns = 0;
    let dir = 0;
    let extreme = samples[0];
    for (const x of samples) {
      if (dir === 0) {
        if (Math.abs(x - extreme) > swing) {
          dir = Math.sign(x - extreme);
          extreme = x;
        }
      } else if ((x - extreme) * dir > 0) extreme = x;
      else if (Math.abs(x - extreme) > swing) {
        turns++;
        dir = -dir;
        extreme = x;
      }
    }
    return turns;
  }

  // Sample of a track's history at least `ago` milliseconds old.
  const past = (history, now, ago) => {
    for (let i = history.length - 1; i >= 0; i--) if (now - history[i].t >= ago) return history[i];
    return null;
  };

  // Movement gestures. Each returns { id, progress, anchor } (progress 1 fires).
  const MOTION = {
    heroes(rec, now, hands) {
      const snapHand = rec.snapped(now, hands);
      if (snapHand) return { id: 'snap', progress: 1, anchor: { x: snapHand.pts[4].x, y: snapHand.pts[4].y, r: snapHand.palm } };

      const pointers = hands.filter((h) => h.pose === 'point');
      const pointer = pointers.length === 1 ? pointers[0] : null;
      if (pointer) {
        rec.trail.push({ t: now, x: pointer.pts[8].x, y: pointer.pts[8].y });
        rec.trailSeen = now;
      } else if (now - rec.trailSeen > 450) rec.trail = []; // a fast circle blurs for a moment
      while (rec.trail.length && now - rec.trail[0].t > 3000) rec.trail.shift();
      if (rec.trail.length > 10) {
        const c = findCircle(rec.trail);
        if (c.cx !== undefined) return { id: 'portal', progress: 1, circle: { x: c.cx, y: c.cy, r: c.r } };
        if (c.progress > 0.3 && pointer) {
          return { id: 'portal', progress: c.progress, anchor: { x: pointer.pts[8].x, y: pointer.pts[8].y, r: pointer.palm * 0.5 } };
        }
      }
      return null;
    },

    anime(rec, now, hands) {
      // Slingshot: both hands pinch, then pull apart.
      const pinching = hands.filter((h) => h.band);
      if (pinching.length === 2) {
        const gap = d2(pinching[0].pts[8], pinching[1].pts[8]);
        if (!rec.stretch || now - rec.stretch.seen > 450) rec.stretch = { from: gap };
        rec.stretch.from = Math.min(rec.stretch.from, gap);
        rec.stretch.seen = now;
        const progress = MCM.clamp((gap - rec.stretch.from) / 0.28);
        return { id: 'slingshot', progress: Math.max(0.2, progress), anchor: between(pinching[0], pinching[1]) };
      }

      // The other moves are one-handed. A second hand resting in view must not switch them off.
      let charging = null;
      for (const h of hands) {
        const t = h.track;
        const fist = h.up === 0;
        const recent = (ms) => t.history.filter((s) => now - s.t <= ms);

        // Fourth Wall: a fist that rushes toward the lens grows quickly.
        if (fist && h.palm > 0.1) {
          const from = recent(600).find((s) => s.up === 0 && h.palm > s.palm * 1.25);
          if (from && now - from.t > 90 && d2(h.center, from) < 0.35) return { id: 'breaker', progress: 1, anchor: around(h) };
        }

        // Comet Ribbon: two fingers up, then a fast slash sideways. The hand may blur on the way,
        // so only the start of the movement has to look like two fingers.
        const moves = recent(520);
        const from = moves.find((s) => twoFingers(s) && Math.abs(h.center.x - s.x) > 0.34 &&
          Math.abs(h.center.x - s.x) > Math.abs(h.center.y - s.y) * 1.8);
        if (from) return { id: 'comet', progress: 1, anchor: around(h), dir: Math.sign(h.center.x - from.x) };

        // Lantern Spirits: make a fist, then throw the hand open. (Two fists belong to Phoenix Rise.)
        if (hands.some((o) => o !== h && o.up === 0 && o.center.y < 0.85)) continue;
        if (fist) {
          if (!t.fistSince || now - t.fistLast > 300) t.fistSince = now;
          t.fistLast = now;
          if (now - t.fistSince > 160) {
            charging = { id: 'lantern', progress: MCM.clamp((now - t.fistSince) / 450) * 0.9, anchor: around(h) };
          }
        } else if (h.up >= 3 && t.fistSince && now - t.fistLast < 600 && t.fistLast - t.fistSince >= 330) {
          t.fistSince = 0;
          return { id: 'lantern', progress: 1, anchor: around(h) };
        } else if (now - t.fistLast > 600) t.fistSince = 0;
      }
      return charging;
    },

    exits(rec, now, hands) {
      // Paper Plane: wave goodbye with an open hand. The fingertips are followed, because a
      // wave from the wrist hardly moves the middle of the hand.
      for (const h of hands) {
        if (h.up < 3) continue;
        const xs = h.track.history.filter((s) => now - s.t < 2000 && s.up >= 3).map((s) => s.tip);
        if (xs.length < 6) continue;
        const turns = reversals(xs, Math.max(0.04, h.palm * 0.35));
        if (turns >= 3) return { id: 'plane', progress: 1, anchor: around(h) };
        if (turns >= 1) return { id: 'plane', progress: turns / 3, anchor: around(h) };
      }
      return null;
    },
  };

  class Recognizer {
    constructor() {
      this.segment = 'heroes';
      this.reset();
    }

    reset() {
      this.cand = null;
      this.origin = null;
      this.since = 0;
      this.lastSeen = 0;
      this.hits = 0; // frames during the hold that showed the pose, out of `frames`
      this.frames = 0;
      this.anchor = null;
      this.latched = null; // the pose that just fired; it must be let go before it fires again
      this.latchedAt = 0;
      this.cooldownUntil = 0;
      this.trail = [];
      this.trailSeen = 0;
      this.stretch = null;
      this.tracks = [];
      this.face = null;
      this.faceAt = 0;
    }

    setSegment(segment) {
      if (segment === this.segment || !STATIC[segment]) return;
      this.segment = segment;
      this.cand = this.latched = this.stretch = null;
      this.trail = [];
    }

    cooldown(now, ms) {
      this.cooldownUntil = now + ms;
      this.cand = null;
      this.trail = [];
      this.stretch = null;
      for (const t of this.tracks) {
        t.armStart = t.armedAt = t.fistSince = 0;
        t.history = [];
      }
    }

    // Match each hand to its previous self so it has speed, history and smoothing.
    follow(now, hands) {
      const free = this.tracks.filter((t) => now - t.at < 500);
      const next = [];
      // Closest pairs first, then let a lone hand that jumped far pick up its old self.
      const found = new Map();
      for (const reach of [0.45, 1.25]) {
        for (const h of hands) {
          if (found.has(h)) continue;
          let best = -1;
          let bestD = reach;
          free.forEach((t, i) => {
            const d = d2(t.center, h.center);
            if (d < bestD && (reach < 0.5 || now - t.at < 450)) {
              bestD = d;
              best = i;
            }
          });
          if (best >= 0) found.set(h, free.splice(best, 1)[0]);
        }
      }
      for (const h of hands) {
        const track = found.has(h) ? found.get(h)
          : { speed: 0, armStart: 0, armedAt: 0, fistSince: 0, fistLast: 0, history: [], poses: [], filters: [] };
        // The same tracker result is shown to us for several video frames: measure speed
        // between new positions (or call the hand at rest once it has not moved for a while).
        if (track.center === undefined) track.moved = now;
        else {
          const d = d2(track.center, h.center);
          if (d > 0 || now - track.moved > 200) {
            const v = d / (Math.max(1, now - track.moved) / 1000);
            track.speed = track.speed * 0.55 + v * 0.45;
            track.moved = now;
          }
        }
        track.at = now;
        track.center = h.center;

        // A single odd frame should not change the pose.
        track.poses.push(h.pose);
        if (track.poses.length > 3) track.poses.shift();
        if (track.poses.length === 3 && track.poses[0] === track.poses[1]) h.pose = track.poses[0];

        track.history.push({ t: now, x: h.center.x, y: h.center.y, tip: h.pts[12].x, palm: h.palm, pose: h.pose, up: h.up });
        while (track.history.length && now - track.history[0].t > HISTORY_MS) track.history.shift();

        // Smoothed points for anything that gets drawn.
        h.smooth = h.pts.map((p, i) => {
          const f = (track.filters[i] ||= [new OneEuro(), new OneEuro()]);
          return { x: f[0].next(p.x, now), y: f[1].next(p.y, now) };
        });

        h.speed = track.speed;
        h.track = track;
        next.push(track);
      }
      this.tracks = next.concat(free);
    }

    snapped(now, hands) {
      for (const h of hands) {
        const t = h.track;
        if (h.snapTouch < 0.36 && h.midReach > 1) {
          if (!t.armStart) t.armReach = h.midReach;
          t.armStart ||= now;
          t.armReach = Math.max(t.armReach, h.midReach);
          if (now - t.armStart >= 100) t.armedAt = now;
        } else {
          // A real snap slams the middle finger down toward the palm right after the pinch.
          if (t.armedAt && now - t.armedAt < 450 && h.midReach < t.armReach - 0.15 && h.pinch > 0.45) {
            t.armStart = t.armedAt = 0;
            return h;
          }
          if (h.snapTouch > 0.5) t.armStart = 0;
        }
      }
      return null;
    }

    /**
     * @param mode 'idle' (the segment's powers), 'gone' (only thumbs-up to return) or 'busy'
     * @returns { trigger, candidate, progress, anchor, circle, dir, hands, face }
     */
    update(now, frame, aspect, mode = 'idle') {
      const hands = (frame.hands || []).map((h) => handInfo(h, aspect));
      let face = faceInfo(frame.face, aspect);
      // A hand over your face hides it from the tracker, so remember it briefly.
      if (face) {
        this.face = face;
        this.faceAt = now;
      } else if (now - this.faceAt < 2000) face = this.face;
      this.follow(now, hands);

      const out = { trigger: null, candidate: null, progress: 0, anchor: null, circle: null, dir: 1, hands, face };
      if (mode === 'busy') return out;
      const ready = now >= this.cooldownUntil;

      let found = null;
      if (mode === 'gone') {
        const h = hands.find((x) => x.pose === 'thumbsup');
        if (h) found = { id: 'return', anchor: around(h) };
      } else {
        const moved = ready ? MOTION[this.segment](this, now, hands) : null;
        if (moved) {
          if (moved.progress >= 1) {
            out.trigger = moved.id;
            out.anchor = moved.anchor || null;
            out.circle = moved.circle || null;
            out.dir = moved.dir || 1;
            this.cooldown(now, 1500);
            return out;
          }
          out.candidate = moved.id;
          out.progress = moved.progress;
          out.anchor = moved.anchor;
        }
        found = staticGesture(hands, face, this.segment);
      }

      if (found && found.id === this.cand) {
        this.lastSeen = now;
        this.anchor = found.anchor;
        this.hits++;
        if (drifted(this.origin, found.anchor)) {
          this.origin = found.anchor;
          this.since = now;
          this.hits = 1;
          this.frames = 0;
        }
      } else if (found && (!this.cand || now - this.lastSeen > GRACE_MS)) {
        this.cand = found.id;
        this.since = now;
        this.lastSeen = now;
        this.anchor = this.origin = found.anchor;
        this.hits = 1;
        this.frames = 0;
      } else if (this.cand && now - this.lastSeen > GRACE_MS) {
        this.cand = null;
      }
      this.frames++;
      if (this.latched) {
        if (found?.id === this.latched) this.latchedAt = now;
        else if (now - this.latchedAt > RELEASE_MS) this.latched = null;
      }

      if (this.cand && this.cand !== this.latched && ready) {
        const hold = this.cand === 'return' ? 700 : MCM.power(this.cand).hold;
        out.candidate = this.cand;
        out.progress = MCM.clamp((now - this.since) / hold);
        out.anchor = this.anchor;
        // A pose that only flickers past now and then (talking hands) must not add up to a hold.
        if (out.progress >= 1 && this.hits >= this.frames * 0.6) {
          out.trigger = this.latched = this.cand;
          this.latchedAt = now;
          this.cooldown(now, 1200);
        }
      }
      return out;
    }
  }

  Object.assign(MCM, { Recognizer, OneEuro, handInfo, faceInfo, staticGesture, findCircle, reversals });
})();
