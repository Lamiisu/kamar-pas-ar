// Geometri badan: dari titik-titik pose menjadi "kerangka" tempat baju digambar.
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
export const len = (a) => Math.hypot(a.x, a.y);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, t) => add(a, mul(sub(b, a), t));

const SEEN = 0.5;

// One Euro filter: halus saat diam, tetap gesit saat bergerak.
export function makeSmoother({ minCutoff = 1.2, beta = 0.012, dCutoff = 1 } = {}) {
  const state = new Map();
  const alpha = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
  return {
    reset: () => state.clear(),
    point(key, p, t) {
      const last = state.get(key);
      if (!last || t <= last.t || t - last.t > 0.5) {
        state.set(key, { x: p.x, y: p.y, dx: 0, dy: 0, t });
        return { x: p.x, y: p.y };
      }
      const dt = t - last.t;
      const next = { t };
      for (const [axis, d] of [['x', 'dx'], ['y', 'dy']]) {
        const speed = (p[axis] - last[axis]) / dt;
        next[d] = last[d] + alpha(dCutoff, dt) * (speed - last[d]);
        const a = alpha(minCutoff + beta * Math.abs(next[d]), dt);
        next[axis] = last[axis] + a * (p[axis] - last[axis]);
      }
      state.set(key, next);
      return { x: next.x, y: next.y };
    },
  };
}

/**
 * pts: 33 titik pose dalam piksel layar, tiap titik {x, y, v} (v = visibility 0..1).
 * Mengembalikan null kalau kedua bahu tidak terlihat.
 */
export function buildBody(pts) {
  if (!pts || pts[11].v < SEEN || pts[12].v < SEEN) return null;

  // "A" selalu sisi kiri layar, supaya tidak tergantung kamera dicermin atau tidak.
  const flip = pts[11].x > pts[12].x;
  const side = (s, e, w, h) => ({ s: pts[s], e: pts[e], w: pts[w], h: pts[h] });
  const left = side(11, 13, 15, 23);
  const right = side(12, 14, 16, 24);
  const [A, B] = flip ? [right, left] : [left, right];

  const width = len(sub(B.s, A.s));
  if (width < 8) return null;
  const across = norm(sub(B.s, A.s));
  const down = { x: -across.y, y: across.x };
  const midS = lerp(A.s, B.s, 0.5);

  // Di webcam laptop pinggul sering di luar gambar: perkirakan dari lebar bahu.
  const hipsSeen = A.h.v >= SEEN && B.h.v >= SEEN;
  let midH = add(midS, mul(down, width * 1.4));
  let hipAcross = across;
  let hipWidth = width * 0.72;
  if (hipsSeen) {
    midH = lerp(A.h, B.h, 0.5);
    hipAcross = norm(sub(B.h, A.h));
    // pose dari samping bisa membuat pinggul "terbalik"
    if (hipAcross.x * across.x + hipAcross.y * across.y < 0) hipAcross = mul(hipAcross, -1);
    hipWidth = len(sub(B.h, A.h));
  }

  const arm = (p, outward) => {
    const elbow = p.e.v >= SEEN ? p.e : add(p.s, add(mul(down, width * 0.78), mul(across, outward * width * 0.16)));
    const wrist = p.w.v >= SEEN ? p.w : add(elbow, mul(norm(sub(elbow, p.s)), width * 0.68));
    return { shoulder: p.s, elbow, wrist };
  };

  return {
    width,
    length: len(sub(midH, midS)),
    midS,
    midH,
    across,
    hipAcross,
    down,
    hipWidth,
    hipsSeen,
    armA: arm(A, -1),
    armB: arm(B, 1),
  };
}

/**
 * Titik di badan. u: ke samping dalam satuan lebar bahu (0 = tengah, ±0.5 = bahu).
 * v: ke bawah dalam satuan panjang torso (0 = garis bahu, 1 = pinggul).
 */
export function onBody(body, u, v) {
  const t = Math.max(0, Math.min(1, v));
  const center = add(body.midS, mul(sub(body.midH, body.midS), v));
  const across = norm(lerp(body.across, body.hipAcross, t));
  return add(center, mul(across, u * body.width));
}

// kerangka yang sama dalam skala lain (untuk menggambar di lapisan yang lebih kecil)
export function scaleBody(b, k) {
  const arm = (a) => ({ shoulder: mul(a.shoulder, k), elbow: mul(a.elbow, k), wrist: mul(a.wrist, k) });
  return {
    ...b,
    width: b.width * k,
    length: b.length * k,
    hipWidth: b.hipWidth * k,
    midS: mul(b.midS, k),
    midH: mul(b.midH, k),
    armA: arm(b.armA),
    armB: arm(b.armB),
  };
}

// Pose contoh (berdiri tegak) untuk gambar mini di gantungan.
export function dummyPose(cx, top, width) {
  const p = (x, y) => ({ x: cx + x * width, y: top + y * width, v: 1 });
  const pts = Array.from({ length: 33 }, () => ({ x: cx, y: top, v: 0 }));
  pts[11] = p(-0.5, 0); pts[12] = p(0.5, 0);
  pts[13] = p(-0.74, 0.72); pts[14] = p(0.74, 0.72);
  pts[15] = p(-0.86, 1.36); pts[16] = p(0.86, 1.36);
  pts[23] = p(-0.36, 1.4); pts[24] = p(0.36, 1.4);
  return pts;
}
