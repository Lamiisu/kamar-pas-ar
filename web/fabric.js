// Tekstur kain: petak kecil yang digambar sekali, lalu diulang menutupi baju.
const TAU = Math.PI * 2;
const SIZE = 256;

// angka acak yang tetap, supaya serat kain tidak "berkedip" antar pemuatan
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function tile(paint) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  paint(c.getContext('2d'), random(7));
  return c;
}

function fill(x, color) {
  x.fillStyle = color;
  x.fillRect(0, 0, SIZE, SIZE);
}

// bintik halus terang-gelap: serat benang
function grain(x, rnd, count, alpha, w = 2, h = 2) {
  for (let i = 0; i < count; i++) {
    x.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${alpha * rnd()})` : `rgba(0,0,0,${alpha * rnd()})`;
    x.fillRect(rnd() * SIZE, rnd() * SIZE, w, h);
  }
}

// rajutan: barisan "V" kecil
function knit(x, alpha) {
  x.lineWidth = 1.4;
  for (let cx = 4; cx < SIZE; cx += 8) {
    x.strokeStyle = `rgba(0,0,0,${alpha})`;
    x.beginPath();
    for (let cy = 0; cy < SIZE; cy += 8) {
      x.moveTo(cx - 2.6, cy);
      x.lineTo(cx, cy + 5);
      x.lineTo(cx + 2.6, cy);
    }
    x.stroke();
    x.fillStyle = `rgba(255,255,255,${alpha * 0.6})`;
    x.fillRect(cx + 3.4, 0, 1, SIZE);
  }
}

// gambar motif berikut salinannya di seberang tepi, supaya sambungan petak tidak kelihatan
function wrapped(x, cx, cy, draw) {
  for (const dx of [-SIZE, 0, SIZE]) {
    for (const dy of [-SIZE, 0, SIZE]) {
      x.save();
      x.translate(cx + dx, cy + dy);
      draw();
      x.restore();
    }
  }
}

function oval(x, px, py, rx, ry, angle, color) {
  x.beginPath();
  x.ellipse(px, py, rx, ry, angle, 0, TAU);
  x.fillStyle = color;
  x.fill();
}

function pip(x, px, py, r, color) {
  oval(x, px, py, r, r, 0, color);
}

export const TILES = {
  cotton: () => tile((x, rnd) => {
    fill(x, '#e9e2cf');
    knit(x, 0.07);
    grain(x, rnd, 2600, 0.14);
  }),

  // kawung: empat lonjong bertemu di satu titik, dengan isen-isen di dalamnya
  kawung: () => tile((x, rnd) => {
    fill(x, '#3b1f0f');
    grain(x, rnd, 1400, 0.22);
    const s = SIZE / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        wrapped(x, i * s + s / 2, j * s + s / 2, () => {
          for (let k = 0; k < 4; k++) {
            x.save();
            x.rotate(TAU / 8 + (k * TAU) / 4);
            oval(x, s * 0.36, 0, s * 0.33, s * 0.19, 0, '#b9772f');
            oval(x, s * 0.36, 0, s * 0.285, s * 0.15, 0, '#ead6a6');
            oval(x, s * 0.36, 0, s * 0.23, s * 0.105, 0, '#8a4f1f');
            oval(x, s * 0.31, 0, s * 0.075, s * 0.028, 0, '#f3e4bd');
            oval(x, s * 0.47, 0, s * 0.045, s * 0.026, 0, '#f3e4bd');
            x.restore();
          }
          for (let k = 0; k < 4; k++) {
            const a = (k * TAU) / 4;
            pip(x, Math.cos(a) * s * 0.11, Math.sin(a) * s * 0.11, 3, '#ead6a6');
            pip(x, Math.cos(a) * s * 0.48, Math.sin(a) * s * 0.48, 4, '#c8893a');
          }
          pip(x, 0, 0, 5, '#ead6a6');
        });
      }
    }
    grain(x, rnd, 1600, 0.12);
  }),

  // brokat: jaring halus, bunga timbul, sulur
  lace: () => tile((x, rnd) => {
    fill(x, '#861c37');
    x.strokeStyle = 'rgba(255,190,190,.16)';
    x.lineWidth = 1;
    x.beginPath();
    for (let i = -SIZE; i < SIZE * 2; i += 16) {
      x.moveTo(i, 0);
      x.lineTo(i + SIZE, SIZE);
      x.moveTo(i, SIZE);
      x.lineTo(i + SIZE, 0);
    }
    x.stroke();
    const flower = (r, alpha) => {
      for (let k = 0; k < 6; k++) {
        x.save();
        x.rotate((k * TAU) / 6);
        oval(x, r * 0.62, 0, r * 0.46, r * 0.27, 0, `rgba(178,48,74,${alpha})`);
        x.strokeStyle = `rgba(240,196,110,${alpha})`;
        x.lineWidth = 2;
        x.beginPath();
        x.ellipse(r * 0.62, 0, r * 0.46, r * 0.27, 0, 0, TAU);
        x.stroke();
        x.restore();
      }
      pip(x, 0, 0, r * 0.2, '#f1cd7c');
    };
    const sprig = () => {
      x.strokeStyle = 'rgba(232,184,96,.6)';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-34, 22);
      x.quadraticCurveTo(0, -8, 36, 4);
      x.stroke();
      for (const [px, py, a] of [[-18, 6, -0.9], [2, 4, 0.8], [20, -4, -0.7]]) oval(x, px, py, 11, 4, a, 'rgba(232,184,96,.55)');
    };
    wrapped(x, 62, 58, () => flower(36, 0.95));
    wrapped(x, 190, 186, () => flower(36, 0.95));
    wrapped(x, 188, 62, () => { sprig(); });
    wrapped(x, 66, 188, () => { x.rotate(Math.PI); sprig(); });
    for (let i = 0; i < 90; i++) pip(x, rnd() * SIZE, rnd() * SIZE, 1.3, 'rgba(255,224,160,.6)');
  }),

  fleece: () => tile((x, rnd) => {
    fill(x, '#d99a17');
    grain(x, rnd, 5200, 0.22);
    grain(x, rnd, 900, 0.3, 1, 4);
    knit(x, 0.04);
  }),

  rib: () => tile((x, rnd) => {
    fill(x, '#c58a11');
    for (let i = 0; i < SIZE; i += 16) {
      x.fillStyle = 'rgba(0,0,0,.24)';
      x.fillRect(i, 0, 6, SIZE);
      x.fillStyle = 'rgba(255,255,255,.14)';
      x.fillRect(i + 9, 0, 4, SIZE);
    }
    grain(x, rnd, 2000, 0.2);
  }),

  denim: () => tile((x, rnd) => {
    fill(x, '#3c628b');
    x.lineWidth = 2;
    for (let i = -SIZE; i < SIZE; i += 8) {
      x.strokeStyle = 'rgba(205,225,245,.2)';
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + SIZE, SIZE);
      x.stroke();
      x.strokeStyle = 'rgba(10,25,50,.25)';
      x.beginPath();
      x.moveTo(i + 4, 0);
      x.lineTo(i + 4 + SIZE, SIZE);
      x.stroke();
    }
    grain(x, rnd, 4200, 0.3, 1.5, 3);
    grain(x, rnd, 260, 0.34, 1, 16);
  }),
};

const tiles = new Map();
const patterns = new WeakMap();

/**
 * Isi kain yang menempel di badan. size: lebar satu petak dalam piksel layar.
 * across/down: arah serat, origin: titik tempel petak.
 */
export function fabric(ctx, name, origin, across, down, size) {
  if (!tiles.has(name)) tiles.set(name, TILES[name]());
  let own = patterns.get(ctx);
  if (!own) patterns.set(ctx, (own = new Map()));
  if (!own.has(name)) own.set(name, ctx.createPattern(tiles.get(name), 'repeat'));
  const pattern = own.get(name);
  const k = size / SIZE;
  pattern.setTransform(new DOMMatrix([across.x * k, across.y * k, down.x * k, down.y * k, origin.x, origin.y]));
  return pattern;
}

const blots = new Map();

// satu bercak lembut per warna, digambar sekali lalu diputar dan diregangkan
function blot(rgb) {
  if (!blots.has(rgb)) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(0.55, `rgba(${rgb},.5)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    blots.set(rgb, c);
  }
  return blots.get(rgb);
}

/** Noda lembut lonjong, dipakai untuk lipatan, bayangan, dan pantulan cahaya. */
export function soft(ctx, p, angle, rx, ry, rgb, alpha) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.drawImage(blot(rgb), -rx, -ry, rx * 2, ry * 2);
  ctx.restore();
}
