// Foto baju asli (Pixabay, lihat assets/SUMBER.md) yang ditekuk mengikuti badan.
// Foto dipotong jadi jaring segitiga; tiap segitiga dipindah ke posisi badan.
import { add, sub, mul, len, norm, lerp, onBody } from './body.js';

/*
 * Titik-titik pada foto, dalam piksel:
 *  neck    : sudut leher kiri, tepi kerah depan (tengah), sudut leher kanan
 *  rows    : [x kiri, y kiri, x kanan, y kanan] badan: bahu, ketiak, pinggang, ujung bawah
 *  sleeves : per baris [x luar, y luar, x dalam, y dalam], dari ketiak ke ujung lengan
 */
const LONG = {
  neck: [[311, 267], [437, 320], [556, 265]],
  rows: [[196, 318, 682, 335], [224, 530, 650, 530], [229, 800, 636, 800], [219, 1048, 642, 1048]],
  sleeves: [
    [[135, 480, 224, 500], [118, 700, 232, 700], [112, 880, 214, 880], [112, 1072, 196, 1070]],
    [[728, 480, 646, 520], [739, 700, 638, 700], [740, 880, 640, 880], [738, 1072, 646, 1064]],
  ],
};

export const PHOTOS = {
  hitam: {
    file: 'blank-1886001_1280.png',
    neck: [[506, 145], [627, 237], [749, 145]],
    rows: [[341, 203, 906, 192], [365, 533, 917, 540], [357, 800, 927, 800], [352, 1162, 932, 1162]],
    sleeves: [
      [[222, 345, 313, 578], [108, 491, 261, 622]],
      [[1036, 345, 966, 580], [1167, 500, 1020, 622]],
    ],
  },
  putih: {
    file: 'blank-1886013_1280.png',
    neck: [[517, 97], [622, 212], [729, 97]],
    rows: [[271, 231, 977, 210], [344, 540, 916, 542], [340, 850, 916, 850], [338, 1155, 918, 1159]],
    sleeves: [
      [[170, 320, 290, 565], [84, 412, 240, 575]],
      [[1086, 300, 985, 560], [1182, 383, 1060, 575]],
    ],
  },
  merah: {
    file: 'blank-1886008_1280.png',
    neck: [[533, 97], [636, 176], [735, 99]],
    rows: [[283, 210, 970, 220], [368, 504, 899, 515], [352, 850, 885, 850], [338, 1128, 888, 1145]],
    sleeves: [
      [[192, 325, 300, 550], [134, 470, 326, 561]],
      [[1035, 350, 945, 562], [1107, 508, 937, 578]],
    ],
  },
  hijau: { file: 'isolated-t-shirt-1852114_1280.png', ...LONG },
  cokelat: { file: 'isolated-t-shirt-1852115_1280.png', ...LONG },
};

const images = new Map();
export const photosReady = typeof Image === 'undefined' ? Promise.resolve() : Promise.all(
  Object.values(PHOTOS).map((p) => {
    const img = new Image();
    img.src = new URL(`./assets/${p.file}`, import.meta.url).href;
    images.set(p.file, img);
    return img.decode().catch(() => console.warn(`Foto tidak ada: assets/${p.file}`));
  }),
);

export const hasPhoto = (id) => !!images.get(PHOTOS[id].file)?.naturalWidth;

const at = (x, y) => ({ x, y });

// satu segitiga: petakan titik sumber s ke titik tujuan d
function triangle(ctx, img, s, d) {
  const [a, b, c] = s;
  const den = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  if (Math.abs(den) < 1) return;
  const solve = (k) => {
    const p = d[1][k] - d[0][k];
    const q = d[2][k] - d[0][k];
    const mx = (p * (c.y - a.y) - q * (b.y - a.y)) / den;
    const my = (q * (b.x - a.x) - p * (c.x - a.x)) / den;
    return [mx, my, d[0][k] - mx * a.x - my * a.y];
  };
  const [m11, m21, dx] = solve('x');
  const [m12, m22, dy] = solve('y');

  // sedikit diperbesar supaya sambungan antar segitiga tidak tampak sebagai garis
  const mid = mul(add(add(d[0], d[1]), d[2]), 1 / 3);
  ctx.save();
  ctx.beginPath();
  d.forEach((p, i) => {
    const out = add(p, mul(norm(sub(p, mid)), 2));
    if (i) ctx.lineTo(out.x, out.y);
    else ctx.moveTo(out.x, out.y);
  });
  ctx.closePath();
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, dx, dy);
  const x0 = Math.max(0, Math.min(a.x, b.x, c.x) - 4);
  const y0 = Math.max(0, Math.min(a.y, b.y, c.y) - 4);
  const w = Math.min(img.width, Math.max(a.x, b.x, c.x) + 4) - x0;
  const h = Math.min(img.height, Math.max(a.y, b.y, c.y) + 4) - y0;
  ctx.drawImage(img, x0, y0, w, h, x0, y0, w, h);
  ctx.restore();
}

// jaring antara baris-baris titik yang jumlahnya sama
function mesh(ctx, img, source, target) {
  for (let r = 0; r + 1 < source.length; r++) {
    for (let c = 0; c + 1 < source[r].length; c++) {
      for (const tri of [[[r, c], [r, c + 1], [r + 1, c]], [[r, c + 1], [r + 1, c + 1], [r + 1, c]]]) {
        triangle(ctx, img, tri.map(([i, j]) => source[i][j]), tri.map(([i, j]) => target[i][j]));
      }
    }
  }
}

// posisi kolom dari kiri (0) ke kanan (1); sengaja sedikit supaya sambungan tidak kelihatan
const COLUMNS = [0, 0.33, 0.5, 0.67, 1];
const TOP = -0.14;     // tinggi sudut leher di badan
const ARMPIT = 0.31;

// buang bagian dalam kerah belakang, mengikuti lengkung kerah depan
function cutNeck(ctx, b, bottom) {
  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const point = (u, v) => onBody(b, u, v);
  [point(-0.2, TOP - 0.3), point(-0.2, TOP)].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  for (let i = 1; i < 16; i++) {
    const a = Math.PI * (1 - i / 16);
    const p = point(0.2 * Math.cos(a), TOP + (bottom - TOP) * Math.sin(a));
    ctx.lineTo(p.x, p.y);
  }
  for (const p of [point(0.2, TOP), point(0.2, TOP - 0.3)]) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.clip('evenodd');
}

function torso(ctx, img, p, b) {
  const [nl, nm, nr] = p.neck.map(([x, y]) => at(x, y));
  const [sxl, syl, sxr, syr] = p.rows[0];
  const source = [
    [at(sxl, syl), nl, at(nm.x, (nl.y + nr.y) / 2), nr, at(sxr, syr)],
    ...p.rows.slice(1).map(([lx, ly, rx, ry]) => COLUMNS.map((f) => lerp(at(lx, ly), at(rx, ry), f))),
  ];
  const hem = Math.max(0.52, (b.hipWidth / b.width) * 0.5 + 0.24);
  const target = [
    [[-0.6, -0.04], [-0.2, TOP], [0, TOP], [0.2, TOP], [0.6, -0.04]].map(([u, v]) => onBody(b, u, v)),
    ...[[0.57, ARMPIT], [0.52, 0.7], [hem, 1.1]].map(([half, v]) => COLUMNS.map((f) => onBody(b, (f * 2 - 1) * half, v))),
  ];
  // kedalaman kerah di badan sebanding dengan kedalamannya di foto
  const cornerY = (nl.y + nr.y) / 2;
  const chest = (p.rows[1][1] + p.rows[1][3]) / 2;
  const bottom = TOP + ((nm.y - cornerY) / (chest - cornerY)) * (ARMPIT - TOP);
  ctx.save();
  cutNeck(ctx, b, bottom);
  mesh(ctx, img, source, target);
  ctx.restore();
}

// titik sepanjang garis (patah-patah) pada bagian t dari panjangnya
function along(points, t) {
  const sizes = points.slice(1).map((p, i) => len(sub(p, points[i])));
  let left = t * sizes.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < sizes.length - 1 && left > sizes[i]) left -= sizes[i++];
  return {
    p: lerp(points[i], points[i + 1], sizes[i] ? left / sizes[i] : 0),
    dir: norm(sub(points[i + 1], points[i])),
  };
}

function sleeve(ctx, img, p, b, side) {
  const arm = side ? b.armB : b.armA;
  const sign = side ? 1 : -1;
  const long = p.sleeves[side].length > 2;
  const start = add(arm.shoulder, add(mul(b.across, -sign * b.width * 0.07), mul(b.down, b.width * 0.09)));
  const path = long ? [start, arm.elbow, lerp(arm.elbow, arm.wrist, 0.95)] : [start, lerp(start, arm.elbow, 0.7)];

  // baris pertama = garis sambungan dengan badan
  const [sx, sy] = [p.rows[0][side * 2], p.rows[0][side * 2 + 1]];
  const [ax, ay] = [p.rows[1][side * 2], p.rows[1][side * 2 + 1]];
  const source = [[at(sx, sy), at((sx + ax) / 2, (sy + ay) / 2), at(ax, ay)]];
  const shoulder = onBody(b, sign * 0.6, -0.04);
  const armpit = onBody(b, sign * 0.57, 0.31);
  const target = [[shoulder, lerp(shoulder, armpit, 0.5), armpit]];

  const rows = p.sleeves[side];
  rows.forEach(([ox, oy, ix, iy], i) => {
    const t = (i + 1) / rows.length;
    source.push([at(ox, oy), at((ox + ix) / 2, (oy + iy) / 2), at(ix, iy)]);
    const { p: center, dir } = along(path, long ? t : 0.15 + t * 0.85);
    const half = b.width * (long ? 0.18 - t * 0.09 : 0.2 - t * 0.06);
    // arah "luar" lengan: lengan kiri layar = +n, lengan kanan = -n
    const n = mul({ x: -dir.y, y: dir.x }, side ? -1 : 1);
    target.push([add(center, mul(n, half)), center, sub(center, mul(n, half))]);
  });
  mesh(ctx, img, source, target);
}

/** front: fungsi yang menentukan lengan mana yang menyilang di depan badan. */
export function drawPhoto(ctx, b, id, front) {
  const p = PHOTOS[id];
  const img = images.get(p.file);
  if (!img?.complete || !img.naturalWidth) return;
  const inFront = [front(b, b.armA), front(b, b.armB)];
  for (const side of [0, 1]) if (!inFront[side]) sleeve(ctx, img, p, b, side);
  torso(ctx, img, p, b);
  for (const side of [0, 1]) if (inFront[side]) sleeve(ctx, img, p, b, side);
}
