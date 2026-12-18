// Baju digambar langsung di canvas: potongan, tekstur kain, lipatan, lalu jahitan.
import { add, sub, mul, len, norm, lerp, onBody, scaleBody } from './body.js';
import { fabric, soft } from './fabric.js';
import { drawPhoto, photosReady, hasPhoto } from './photo.js';

export { photosReady };

const DARK = '12,6,4';
const LIGHT = '255,250,235';
const NAVY = '#1f2d51';

export const GARMENTS = [
  { id: 'hitam', name: 'Kaos Hitam', note: 'foto, lengan pendek', photo: true },
  { id: 'putih', name: 'Kaos Putih', note: 'foto, lengan pendek', photo: true },
  { id: 'merah', name: 'Kaos Merah', note: 'foto, lengan pendek', photo: true },
  { id: 'hijau', name: 'Hijau Panjang', note: 'foto, lengan panjang', photo: true },
  { id: 'cokelat', name: 'Cokelat Panjang', note: 'foto, lengan panjang', photo: true },
  {
    id: 'garis', name: 'Kaos Garis', note: 'katun, lengan pendek',
    cloth: 'cotton', grain: 1.1, seam: '#c4bba3', thread: 'rgba(120,108,80,.75)',
    sleeve: 'short', neck: 'round', hem: 1.07, flare: 0, shine: 0.1,
    stripes: true,
  },
  {
    id: 'batik', name: 'Batik Kawung', note: 'kemeja berkerah',
    cloth: 'kawung', grain: 0.42, seam: '#2a150a', thread: 'rgba(230,190,120,.7)',
    sleeve: 'short', neck: 'collar', hem: 1.13, flare: 0.02, shine: 0.14,
    details: shirtDetails,
  },
  {
    id: 'kebaya', name: 'Kebaya Marun', note: 'brokat, tepi emas',
    cloth: 'lace', grain: 0.5, seam: '#5a0f22', thread: 'rgba(245,205,125,.8)',
    sleeve: 'long', neck: 'vee', hem: 1.22, flare: 0.1, shine: 0.16, sheer: 0.86,
    slim: 0.82, details: kebayaDetails,
  },
  {
    id: 'hoodie', name: 'Hoodie Kunyit', note: 'tebal, saku depan',
    cloth: 'fleece', grain: 0.9, seam: '#96660a', thread: 'rgba(120,80,5,.8)',
    sleeve: 'long', neck: 'hood', hem: 1.1, flare: 0.02, shine: 0.1, slim: 1.2, roomy: 0.04,
    details: hoodieDetails,
  },
  {
    id: 'denim', name: 'Jaket Denim', note: 'jahitan oranye',
    cloth: 'denim', grain: 0.75, seam: '#22405f', thread: '#dd923d',
    sleeve: 'long', neck: 'collar', hem: 1.0, flare: 0, shine: 0.12, slim: 1.1, roomy: 0.02,
    details: denimDetails,
  },
];

// foto kaos tidak ikut di repo: sembunyikan pilihannya kalau berkasnya belum diunduh
if (typeof Image !== 'undefined') {
  await photosReady;
  for (let k = GARMENTS.length - 1; k >= 0; k--) if (GARMENTS[k].photo && !hasPhoto(GARMENTS[k].id)) GARMENTS.splice(k, 1);
}

// lebar bahu terbesar yang digambar apa adanya; lebih dari ini digambar kecil lalu diperbesar
const DETAIL = 210;
const layer = typeof document === 'undefined' ? null : document.createElement('canvas');

export function drawGarment(ctx, body, g, fit = 1) {
  const sized = { ...body, width: body.width * fit };
  const k = Math.min(1, DETAIL / sized.width);
  if (k === 1) { paintGarment(ctx, sized, g); return; }
  const w = Math.ceil(ctx.canvas.width * k);
  const h = Math.ceil(ctx.canvas.height * k);
  if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
  const own = layer.getContext('2d');
  own.clearRect(0, 0, w, h);
  paintGarment(own, scaleBody(sized, k), g);
  ctx.drawImage(layer, 0, 0, w / k, h / k);
}

function paintGarment(ctx, b, g) {
  if (g.photo) {
    drawPhoto(ctx, b, g.id, crossesTorso);
    return;
  }
  if (g.neck === 'hood') drawHood(ctx, b, g);
  const arms = [[b.armA, 1], [b.armB, -1]];
  // lengan yang menyilang badan digambar di atas; sisanya di bawah supaya sambungan bahu rapi
  const front = arms.filter(([arm]) => crossesTorso(b, arm));
  arms.filter((a) => !front.includes(a)).forEach(([arm, s]) => drawSleeve(ctx, b, g, arm, s));
  drawTorso(ctx, b, g);
  front.forEach(([arm, s]) => drawSleeve(ctx, b, g, arm, s));
  drawNeckline(ctx, b, g);
  g.details?.(ctx, b, g);
}

function crossesTorso(b, arm) {
  return [arm.elbow, arm.wrist].some((p) => {
    const d = sub(p, b.midS);
    const u = (d.x * b.across.x + d.y * b.across.y) / b.width;
    const v = (d.x * b.down.x + d.y * b.down.y) / b.length;
    return Math.abs(u) < 0.48 && v > -0.2 && v < 1.1;
  });
}

/* ---------- alat gambar ---------- */

const angleOf = (v) => Math.atan2(v.y, v.x);

// jalur dari titik-titik badan: [u,v] = garis lurus, [cu,cv,u,v] = lengkung
function trace(b, steps, close = false) {
  const path = new Path2D();
  steps.forEach((s, i) => {
    const p = onBody(b, s.at(-2), s.at(-1));
    if (!i) path.moveTo(p.x, p.y);
    else if (s.length === 2) path.lineTo(p.x, p.y);
    else {
      const c = onBody(b, s[0], s[1]);
      path.quadraticCurveTo(c.x, c.y, p.x, p.y);
    }
  });
  if (close) path.closePath();
  return path;
}

function line(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, width);
  ctx.stroke(path);
}

// jahitan: alur gelap tipis, sorot di sebelahnya, lalu benang putus-putus
function stitch(ctx, W, path, thread, groove = true) {
  ctx.save();
  ctx.lineCap = 'round';
  if (groove) line(ctx, path, 'rgba(0,0,0,.3)', W * 0.014);
  ctx.setLineDash([W * 0.022, W * 0.016]);
  line(ctx, path, thread, W * 0.006);
  ctx.restore();
}

// bayangan dalam di tepi potongan supaya tidak terlihat seperti stiker
function rim(ctx, path, W, strength = 1) {
  ctx.lineJoin = 'round';
  for (const [w, a] of [[0.2, 0.07], [0.11, 0.09], [0.045, 0.14]]) line(ctx, path, `rgba(0,0,0,${a * strength})`, W * w);
}

// lipatan: pasangan gelap dan terang yang bersebelahan
function fold(ctx, W, p, angle, length, width, strength = 1) {
  const n = { x: -Math.sin(angle), y: Math.cos(angle) };
  soft(ctx, p, angle, length * W, width * W, DARK, 0.34 * strength);
  soft(ctx, add(p, mul(n, width * W * 0.95)), angle, length * W * 0.85, width * W * 0.8, LIGHT, 0.17 * strength);
}

// bayangan jatuh: beberapa garis tipis transparan, jauh lebih ringan daripada shadowBlur
function castShadow(ctx, path, W, color) {
  ctx.save();
  ctx.translate(0, W * 0.02);
  ctx.lineJoin = 'round';
  for (const [w, a] of [[0.075, 0.035], [0.042, 0.05], [0.018, 0.08]]) line(ctx, path, `rgba(0,0,0,${a})`, W * w);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fill(path);
}

/* ---------- badan ---------- */

const hemHalf = (b, g) => Math.max(0.5, (b.hipWidth / b.width) * 0.5 + 0.24) + g.flare;

function torsoPath(b, g) {
  const h = hemHalf(b, g);
  const hem = g.hem;
  const r = g.roomy ?? 0;
  const tuck = g.sleeve === 'short' ? 0.055 : 0; // bahu lebih ramping supaya lengan pendek kelihatan
  const neck = g.neck === 'vee'
    ? [[-0.19, -0.14], [-0.1, 0.12, 0, 0.42], [0.1, 0.12, 0.19, -0.14]]
    : [[-0.2, -0.13], [0, g.neck === 'collar' ? 0.02 : 0.13, 0.2, -0.13]];
  return trace(b, [
    ...neck,
    [0.45, -0.11, 0.6 + r - tuck, -0.05],      // garis bahu yang melandai
    [0.7 + r - tuck * 1.6, -0.01, 0.68 + r - tuck * 2, 0.1],
    [0.56 + r - tuck, 0.2, 0.57 + r - tuck / 2, 0.32], // ketiak
    [0.48 + r, 0.62, h - 0.03 + r, 0.8],       // pinggang
    [h + 0.02 + r, 0.93, h + r, hem],
    // tepi bawah sedikit bergelombang
    [h * 0.55, hem + 0.045, h * 0.18, hem + 0.02],
    [-h * 0.15, hem - 0.008, -h * 0.5, hem + 0.035],
    [-h * 0.78, hem + 0.05, -h - r, hem],
    [-h - 0.02 - r, 0.93, -h + 0.03 - r, 0.8],
    [-0.48 - r, 0.62, -0.57 - r + tuck / 2, 0.32],
    [-0.56 - r + tuck, 0.2, -0.68 - r + tuck * 2, 0.1],
    [-0.7 - r + tuck * 1.6, -0.01, -0.6 - r + tuck, -0.05],
    [-0.45, -0.11, neck[0][0], neck[0][1]],
  ], true);
}

// garis-garis yang melengkung mengikuti bulat badan
function paintStripes(ctx, b, g) {
  const step = 0.115;
  for (let v = 0.14; v < g.hem + 0.1; v += step) {
    const band = trace(b, [
      [-0.8, v - 0.012],
      [0, v + 0.05, 0.8, v - 0.012],
      [0.8, v + 0.036],
      [0, v + 0.098, -0.8, v + 0.036],
    ], true);
    ctx.fillStyle = NAVY;
    ctx.fill(band);
  }
}

function drawFolds(ctx, b, g) {
  const W = b.width;
  const P = (u, v) => onBody(b, u, v);
  const a = angleOf(b.across);
  const thick = g.roomy ? 1.5 : 1;
  // sisi badan menjauh dari cahaya, dada menonjol
  for (const s of [-1, 1]) {
    soft(ctx, P(s * 0.62, 0.62), a + Math.PI / 2, b.length * 0.75, W * 0.24, DARK, 0.42);
    soft(ctx, P(s * 0.22, 0.2), a, W * 0.24, W * 0.19, LIGHT, g.shine);
    // tarikan dari ketiak ke dada dan pinggang
    fold(ctx, W, P(s * 0.44, 0.33), a - s * 0.55, 0.2 * thick, 0.032 * thick, 0.85);
    fold(ctx, W, P(s * 0.41, 0.45), a - s * 0.3, 0.17 * thick, 0.026 * thick, 0.6);
    // kerutan pinggang
    fold(ctx, W, P(s * 0.34, 0.74), a + s * 0.22, 0.2 * thick, 0.03 * thick, 0.75);
    fold(ctx, W, P(s * 0.4, 0.86), a + s * 0.08, 0.16 * thick, 0.026 * thick, 0.55);
    soft(ctx, P(s * 0.5, -0.02), a + s * 0.25, W * 0.2, W * 0.06, LIGHT, g.shine * 1.4);
  }
  fold(ctx, W, P(-0.08, 0.83), a - 0.12, 0.3, 0.024, 0.5);
  soft(ctx, P(0, 0.36), a + Math.PI / 2, b.length * 0.28, W * 0.09, DARK, 0.16);  // lembah tengah dada
  soft(ctx, P(0, -0.03), a, W * 0.3, W * 0.12, DARK, 0.28);                       // bayangan dagu
  soft(ctx, P(0.05, g.hem), a, W * 0.7, W * 0.1, DARK, 0.2);
}

function drawTorso(ctx, b, g) {
  const W = b.width;
  const path = torsoPath(b, g);
  const axis = norm(sub(b.midH, b.midS));
  ctx.save();
  ctx.globalAlpha = g.sheer ?? 1;
  const paint = fabric(ctx, g.cloth, b.midS, b.across, axis, W * g.grain);
  castShadow(ctx, path, W, paint);
  ctx.globalAlpha = 1;
  ctx.clip(path);
  if (g.stripes) paintStripes(ctx, b, g);
  drawFolds(ctx, b, g);
  rim(ctx, path, W);
  ctx.restore();
  // jahitan sambungan lengan dan kelim bawah
  for (const s of [-1, 1]) {
    stitch(ctx, W, trace(b, [[s * 0.52, -0.07], [s * 0.45, 0.14, s * 0.56, 0.33]]), g.thread);
  }
  if (g.neck !== 'hood') {
    const h = hemHalf(b, g);
    const hem = g.hem - 0.035;
    for (const drop of [0, -0.022]) {
      stitch(ctx, W, trace(b, [
        [h, hem + drop],
        [h * 0.55, hem + drop + 0.045, h * 0.18, hem + drop + 0.02],
        [-h * 0.15, hem + drop - 0.008, -h * 0.5, hem + drop + 0.035],
        [-h * 0.78, hem + drop + 0.05, -h, hem + drop],
      ]), g.thread, false);
    }
  }
}

/* ---------- lengan ---------- */

// garis tengah lengan dengan tikungan siku yang membulat
function armLine(start, elbow, wrist) {
  const a = lerp(start, elbow, 0.72);
  const c = lerp(elbow, wrist, 0.28);
  const points = [start, lerp(start, a, 0.33), lerp(start, a, 0.67), a];
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    points.push(lerp(lerp(a, elbow, t), lerp(elbow, c, t), t));
  }
  points.push(c, lerp(c, wrist, 0.33), lerp(c, wrist, 0.67), lerp(c, wrist, 0.94));
  return points;
}

function sleeveShape(b, g, arm, inward) {
  const W = b.width;
  const slim = g.slim ?? 1;
  const start = add(arm.shoulder, add(mul(b.across, inward * W * 0.07), mul(b.down, W * 0.09)));
  const long = g.sleeve === 'long';
  const center = long
    ? armLine(start, arm.elbow, arm.wrist)
    : [0, 0.18, 0.36, 0.54, 0.72].map((t) => lerp(start, arm.elbow, t));
  const total = center.reduce((sum, p, i) => sum + (i ? len(sub(p, center[i - 1])) : 0), 0) || 1;

  let walked = 0;
  const spine = center.map((p, i) => {
    if (i) walked += len(sub(p, center[i - 1]));
    const t = walked / total;
    const dir = norm(sub(center[Math.min(i + 1, center.length - 1)], center[Math.max(i - 1, 0)]));
    let half;
    if (long) {
      half = t < 0.5 ? 0.21 - t * 0.13 : 0.145 - (t - 0.5) * 0.11;
      if (g.neck === 'vee' && t > 0.5) half -= (t - 0.5) * 0.04;
      if (g.neck === 'hood' && t > 0.72) half += Math.sin((t - 0.72) * 11) * 0.02; // kain menumpuk di manset
      if (t < 0.08) half *= slim > 1 ? 1 : 0.98;
    } else {
      half = 0.235 - t * 0.07;
    }
    return { p, dir, n: { x: -dir.y, y: dir.x }, half: half * W * slim, t };
  });
  return { spine, start };
}

// titik pada lengan: t = posisi memanjang (0..1), k = melintang (-1..1)
function onSleeve(spine, t, k) {
  let i = spine.findIndex((s) => s.t >= t);
  if (i < 0) i = spine.length - 1;
  const a = spine[Math.max(i - 1, 0)];
  const c = spine[i];
  const f = c.t === a.t ? 1 : (t - a.t) / (c.t - a.t);
  const half = a.half + (c.half - a.half) * f;
  return add(lerp(a.p, c.p, f), mul(c.n, half * k));
}

function across(spine, t, bow = 0.04) {
  const path = new Path2D();
  const points = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => onSleeve(spine, t + bow * (1 - k * k), k));
  path.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((p) => path.lineTo(p.x, p.y));
  return path;
}

function band(spine, from, to) {
  const path = new Path2D();
  const ks = [-1, -0.5, 0, 0.5, 1];
  const points = [
    ...ks.map((k) => onSleeve(spine, from + 0.02 * (1 - k * k), k)),
    ...[...ks].reverse().map((k) => onSleeve(spine, to + 0.02 * (1 - k * k), k)),
  ];
  path.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((p) => path.lineTo(p.x, p.y));
  path.closePath();
  return path;
}

function drawSleeve(ctx, b, g, arm, inward) {
  const W = b.width;
  const { spine, start } = sleeveShape(b, g, arm, inward);
  const left = spine.map((s) => add(s.p, mul(s.n, s.half)));
  const right = spine.map((s) => sub(s.p, mul(s.n, s.half)));
  const path = new Path2D();
  path.moveTo(left[0].x, left[0].y);
  left.slice(1).forEach((p) => path.lineTo(p.x, p.y));
  [...right].reverse().forEach((p) => path.lineTo(p.x, p.y));
  const top = sub(start, mul(spine[0].dir, spine[0].half * 1.1));
  path.quadraticCurveTo(top.x, top.y, left[0].x, left[0].y);
  path.closePath();

  const axis = spine[0].dir;
  ctx.save();
  ctx.globalAlpha = g.sheer ? g.sheer - 0.08 : 1;
  const paint = fabric(ctx, g.cloth, start, { x: axis.y, y: -axis.x }, axis, W * g.grain);
  castShadow(ctx, path, W, paint);
  ctx.globalAlpha = 1;
  ctx.clip(path);

  if (g.stripes) {
    ctx.fillStyle = NAVY;
    for (let t = 0.2; t < 1; t += 0.3) ctx.fill(band(spine, t, t + 0.13));
  }

  // bulat seperti tabung: tepi gelap, punggung lengan kena cahaya
  rim(ctx, path, W, 1.15);
  const along = (t) => spine[Math.min(spine.length - 1, Math.round(t * (spine.length - 1)))];
  for (const t of [0.18, 0.5, 0.82]) {
    const s = along(t);
    soft(ctx, add(s.p, mul(s.n, -s.half * 0.2 * inward)), angleOf(s.dir), W * 0.26, s.half * 0.5, LIGHT, g.shine);
  }
  // lipatan miring: ketiak, siku, dan dekat pergelangan
  const creases = g.sleeve === 'long'
    ? [[0.16, 0.6, 0.7], [0.4, -0.3, 0.7], [0.49, 0.45, 1], [0.56, -0.5, 0.9], [0.76, 0.35, 0.6]]
    : [[0.28, 0.7, 0.7], [0.55, -0.45, 0.55]];
  for (const [t, tilt, power] of creases) {
    const p = onSleeve(spine, t, tilt * 0.5);
    const s = spine.find((q) => q.t >= t) ?? spine.at(-1);
    fold(ctx, W, p, angleOf(s.n) + tilt * 0.6, (s.half / W) * 0.95, 0.022, power);
  }
  ctx.restore();

  drawCuff(ctx, b, g, spine);
}

function drawCuff(ctx, b, g, spine) {
  const W = b.width;
  if (g.sleeve === 'short') {
    for (const t of [0.9, 0.95]) stitch(ctx, W, across(spine, t, 0.02), g.thread, false);
    line(ctx, across(spine, 0.995, 0.02), 'rgba(0,0,0,.28)', W * 0.016);
    return;
  }
  if (g.neck === 'hood') {
    const cuff = band(spine, 0.9, 1);
    ctx.save();
    ctx.fillStyle = fabric(ctx, 'rib', spine.at(-1).p, spine.at(-1).n, spine.at(-1).dir, W * 0.5);
    ctx.fill(cuff);
    ctx.clip(cuff);
    rim(ctx, cuff, W, 1);
    ctx.restore();
  } else if (g.neck === 'vee') {
    line(ctx, across(spine, 0.965, 0.015), '#e3b857', W * 0.05);
    line(ctx, across(spine, 0.965, 0.015), '#8f6a22', W * 0.008);
    for (const k of [-0.7, -0.23, 0.23, 0.7]) disc(ctx, onSleeve(spine, 1, k), W * 0.022, '#e3b857');
  } else {
    const cuff = band(spine, 0.9, 1);
    line(ctx, cuff, 'rgba(0,0,0,.35)', W * 0.012);
    stitch(ctx, W, across(spine, 0.918, 0.02), g.thread, false);
    stitch(ctx, W, across(spine, 0.975, 0.02), g.thread, false);
    button(ctx, onSleeve(spine, 0.95, 0.45), W * 0.022, '#c9a46c', '#6a4f2a');
  }
}

/* ---------- kerah dan kancing ---------- */

function disc(ctx, p, r, color) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function button(ctx, p, r, face, edge) {
  disc(ctx, { x: p.x + r * 0.25, y: p.y + r * 0.35 }, r * 1.08, 'rgba(0,0,0,.35)');
  disc(ctx, p, r, edge);
  disc(ctx, p, r * 0.78, face);
  disc(ctx, { x: p.x - r * 0.22, y: p.y - r * 0.26 }, r * 0.3, 'rgba(255,255,255,.45)');
  for (const d of [-0.24, 0.24]) disc(ctx, { x: p.x + r * d, y: p.y + r * 0.06 }, r * 0.12, edge);
}

function drawNeckline(ctx, b, g) {
  const W = b.width;
  if (g.neck === 'round') {
    // pita rib leher
    const ribbon = trace(b, [
      [-0.2, -0.13], [0, 0.13, 0.2, -0.13], [0.245, -0.105], [0, 0.215, -0.245, -0.105],
    ], true);
    castShadow(ctx, ribbon, W * 0.5, '#1e2c4e');
    ctx.save();
    ctx.clip(ribbon);
    ctx.setLineDash([W * 0.006, W * 0.012]);
    line(ctx, trace(b, [[-0.222, -0.117], [0, 0.173, 0.222, -0.117]]), 'rgba(255,255,255,.3)', W * 0.05);
    ctx.restore();
    stitch(ctx, W, trace(b, [[-0.265, -0.095], [0, 0.245, 0.265, -0.095]]), g.thread, false);
  } else if (g.neck === 'collar') {
    for (const s of [-1, 1]) {
      const flap = trace(b, [
        [0, 0.035],
        [s * 0.12, -0.015, s * 0.185, -0.17],
        [s * 0.25, -0.15, s * 0.3, -0.085],
        [s * 0.3, 0.02, s * 0.27, 0.13],
        [s * 0.16, 0.085, 0, 0.035],
      ], true);
      castShadow(ctx, flap, W * 0.6, fabric(ctx, g.cloth, onBody(b, s * 0.2, 0), b.across, b.down, W * g.grain));
      ctx.save();
      ctx.clip(flap);
      ctx.fillStyle = 'rgba(20,8,2,.16)';
      ctx.fill(flap);
      soft(ctx, onBody(b, s * 0.17, -0.07), angleOf(b.across), W * 0.16, W * 0.08, LIGHT, 0.24);
      rim(ctx, flap, W * 0.5, 1.2);
      ctx.restore();
      line(ctx, flap, 'rgba(0,0,0,.38)', W * 0.01);
      stitch(ctx, W, trace(b, [[s * 0.19, -0.13], [s * 0.27, -0.06, s * 0.245, 0.095], [s * 0.14, 0.055, s * 0.025, 0.03]]), g.thread, false);
    }
  }
}

/* ---------- detail ---------- */

// lapisan depan tempat kancing
function placket(ctx, b, g, from) {
  const W = b.width;
  const strip = trace(b, [[-0.055, from], [0.055, from], [0.055, g.hem + 0.012], [-0.055, g.hem + 0.012]], true);
  castShadow(ctx, strip, W * 0.4, fabric(ctx, g.cloth, onBody(b, 0.013, 0.03), b.across, b.down, W * g.grain));
  for (const u of [-0.038, 0.038]) stitch(ctx, W, trace(b, [[u, from], [u, g.hem]]), g.thread, false);
}

function pocket(ctx, b, g, points) {
  const W = b.width;
  const shape = trace(b, points, true);
  ctx.save();
  castShadow(ctx, shape, W * 0.45, fabric(ctx, g.cloth, onBody(b, points[0].at(-2), points[0].at(-1)), b.across, b.down, W * g.grain));
  ctx.clip(shape);
  rim(ctx, shape, W * 0.45, 0.8);
  ctx.restore();
  stitch(ctx, W, shape, g.thread);
}

function shirtDetails(ctx, b, g) {
  const W = b.width;
  pocket(ctx, b, g, [[0.17, 0.27], [0.4, 0.26], [0.39, 0.45], [0.285, 0.5], [0.18, 0.46]]);
  placket(ctx, b, g, 0.035);
  for (let v = 0.14; v < 1; v += 0.19) button(ctx, onBody(b, 0, v), W * 0.027, '#e9d4a4', '#7a5a2c');
}

function kebayaDetails(ctx, b, g) {
  const W = b.width;
  const h = hemHalf(b, g);
  // bordir emas di sepanjang bukaan depan
  for (const s of [-1, 1]) {
    const edge = trace(b, [[s * 0.19, -0.14], [s * 0.1, 0.12, 0, 0.42]]);
    line(ctx, edge, 'rgba(0,0,0,.3)', W * 0.096);
    line(ctx, edge, '#d8ab4a', W * 0.074);
    line(ctx, edge, '#8f6a22', W * 0.01);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.setLineDash([0.1, W * 0.034]);
    line(ctx, edge, '#fff1bd', W * 0.022);
    ctx.restore();
  }
  const front = trace(b, [[0, 0.42], [0.012, 0.8, 0, g.hem + 0.012]]);
  line(ctx, front, 'rgba(0,0,0,.35)', W * 0.052);
  line(ctx, front, '#d8ab4a', W * 0.034);
  stitch(ctx, W, front, '#fff1bd', false);
  // tepi bawah bergerigi
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const u = h - 2 * h * t;
    const v = g.hem + Math.sin(Math.PI * t * 3) * 0.012 + 0.012;
    disc(ctx, onBody(b, u, v), W * 0.031, '#c99a39');
    disc(ctx, onBody(b, u, v - 0.006), W * 0.016, '#f4d68a');
    disc(ctx, onBody(b, u, v - 0.006), W * 0.006, '#861c37');
  }
  for (const v of [0.47, 0.6]) {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const c = onBody(b, 0, v);
      disc(ctx, { x: c.x + Math.cos(a) * W * 0.034, y: c.y + Math.sin(a) * W * 0.034 }, W * 0.016, '#e8bd5c');
    }
    button(ctx, onBody(b, 0, v), W * 0.026, '#fff3cf', '#a97f2b');
  }
}

function drawHood(ctx, b, g) {
  const W = b.width;
  const hood = trace(b, [
    [-0.33, -0.07],
    [-0.4, -0.22, -0.2, -0.19],
    [0, -0.08, 0.2, -0.19],
    [0.4, -0.22, 0.33, -0.07],
    [0, 0.03, -0.33, -0.07],
  ], true);
  ctx.save();
  castShadow(ctx, hood, W, fabric(ctx, g.cloth, b.midS, b.across, b.down, W * g.grain));
  ctx.clip(hood);
  rim(ctx, hood, W, 1.3);
  soft(ctx, onBody(b, 0, -0.1), angleOf(b.across), W * 0.24, W * 0.09, DARK, 0.6);
  ctx.restore();
}

function hoodieDetails(ctx, b, g) {
  const W = b.width;
  const h = hemHalf(b, g);
  // bibir kerudung mengelilingi leher
  const lip = trace(b, [[-0.25, -0.13], [-0.2, 0.1, 0, 0.13], [0.2, 0.1, 0.25, -0.13]]);
  line(ctx, lip, 'rgba(0,0,0,.35)', W * 0.13);
  line(ctx, lip, '#d99a17', W * 0.1);
  line(ctx, lip, 'rgba(255,240,200,.3)', W * 0.03);
  stitch(ctx, W, lip, g.thread, false);

  // saku kanguru
  const front = [[-0.21, 0.63], [0.21, 0.63], [0.3, 0.72, 0.36, 0.91], [-0.36, 0.91], [-0.3, 0.72, -0.21, 0.63]];
  pocket(ctx, b, g, front);
  for (const s of [-1, 1]) fold(ctx, W, onBody(b, s * 0.24, 0.79), angleOf(b.down) + s * 0.45, 0.16, 0.026, 0.9);

  const waist = trace(b, [[-h - 0.03, 0.97], [0, 1.0, h + 0.03, 0.97], [h, g.hem + 0.012], [0, g.hem + 0.05, -h, g.hem + 0.012]], true);
  ctx.save();
  ctx.fillStyle = fabric(ctx, 'rib', b.midS, b.across, b.down, W * 0.55);
  ctx.fill(waist);
  ctx.clip(waist);
  rim(ctx, waist, W * 0.7);
  ctx.restore();

  for (const s of [-1, 1]) {
    const eye = onBody(b, s * 0.085, 0.095);
    const tip = onBody(b, s * 0.105, 0.42 + s * 0.02);
    const cord = trace(b, [[s * 0.085, 0.095], [s * 0.14, 0.24, s * 0.105, 0.42 + s * 0.02]]);
    ctx.save();
    ctx.lineCap = 'round';
    line(ctx, cord, 'rgba(0,0,0,.28)', W * 0.036);
    line(ctx, cord, '#f4ecd8', W * 0.022);
    ctx.restore();
    disc(ctx, eye, W * 0.022, '#8b8578');
    disc(ctx, eye, W * 0.01, '#3a3020');
    disc(ctx, tip, W * 0.02, '#b9b2a0');
  }
}

function denimDetails(ctx, b, g) {
  const W = b.width;
  const a = angleOf(b.across);
  // warna pudar bekas pakai
  for (const s of [-1, 1]) soft(ctx, onBody(b, s * 0.27, 0.56), a + Math.PI / 2, b.length * 0.25, W * 0.14, '190,215,240', 0.24);
  for (const s of [-1, 1]) {
    stitch(ctx, W, trace(b, [[s * 0.57, 0.17], [s * 0.3, 0.24, s * 0.06, 0.23]]), g.thread);
    stitch(ctx, W, trace(b, [[s * 0.57, 0.19], [s * 0.3, 0.26, s * 0.06, 0.25]]), g.thread, false);
    for (const u of [0.15, 0.33]) stitch(ctx, W, trace(b, [[s * u, 0.44], [s * (u - 0.035), 0.88]]), g.thread);
    pocket(ctx, b, g, [[s * 0.12, 0.3], [s * 0.4, 0.29], [s * 0.39, 0.45], [s * 0.26, 0.49], [s * 0.13, 0.46]]);
    pocket(ctx, b, g, [[s * 0.115, 0.285], [s * 0.405, 0.275], [s * 0.4, 0.34], [s * 0.26, 0.375], [s * 0.115, 0.35]]);
    button(ctx, onBody(b, s * 0.26, 0.342), W * 0.022, '#c9a46c', '#6a4f2a');
  }
  const h = hemHalf(b, g);
  for (const v of [0.9, 0.99]) stitch(ctx, W, trace(b, [[-h, v - 0.01], [0, v + 0.025, h, v - 0.01]]), g.thread);
  placket(ctx, b, g, 0.035);
  for (let v = 0.13; v < 0.95; v += 0.19) button(ctx, onBody(b, 0, v), W * 0.03, '#c9a46c', '#6a4f2a');
}
