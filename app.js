import { buildBody, dummyPose, makeSmoother } from './body.js';
import { GARMENTS, drawGarment, photosReady } from './garments.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const ctx = stage.getContext('2d');
const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
const smoother = makeSmoother();

let garment = GARMENTS[0];
let showDots = false;
let facing = 'user';
let source = null;      // video atau foto
let landmarks = null;   // hasil deteksi terakhir (0..1)
let detector = null;
let runningMode = 'VIDEO';
let lastVideoTime = -1;
let frame = 0;
let drawnKey = '';
let session = 0;        // membatalkan pekerjaan lama saat sumber diganti

const say = (text) => { $('status').textContent = text; };

/* ---------- deteksi badan ---------- */

let loading = null;
function loadDetector() {
  loading ??= (async () => {
    const { PoseLandmarker, FilesetResolver } = await import(`${CDN}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const make = (delegate) => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
    detector = await make('GPU').catch(() => make('CPU'));
    return detector;
  })().catch((err) => { loading = null; throw err; });
  return loading;
}

async function setMode(mode) {
  if (runningMode === mode) return;
  await detector.setOptions({ runningMode: mode });
  runningMode = mode;
}

/* ---------- sumber gambar ---------- */

async function startCamera() {
  stopSource();
  const mine = session;
  if (!navigator.mediaDevices?.getUserMedia) {
    say('Kamera diblokir: buka lewat http://localhost atau alamat https (lihat README).');
    return;
  }
  try {
    say('Meminta izin kamera…');
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    if (mine !== session) { stream.getTracks().forEach((t) => t.stop()); return; }
    video.srcObject = stream;
    await video.play();
    say('Memuat pendeteksi badan (butuh internet, sekali saja)…');
    await loadDetector();
    await setMode('VIDEO');
    if (mine !== session) return;
    source = video;
    began('camera');
  } catch (err) {
    if (mine !== session) return;
    stopSource();
    const reason = {
      NotAllowedError: 'Izin kamera ditolak. Izinkan lewat ikon di bilah alamat.',
      NotFoundError: 'Kamera tidak ditemukan.',
      NotReadableError: 'Kamera sedang dipakai aplikasi lain.',
    }[err.name];
    say(reason ?? `Gagal memulai: ${err.message}`);
  }
}

async function usePhoto(blob) {
  stopSource();
  const mine = session;
  try {
    const img = await createImageBitmap(blob);
    say('Memuat pendeteksi badan…');
    await loadDetector();
    await setMode('IMAGE');
    if (mine !== session) return;
    landmarks = detector.detect(img).landmarks[0] ?? null;
    source = img;
    began('photo');
    if (!landmarks) say('Badan tidak terdeteksi di foto ini. Coba foto yang bahunya jelas.');
  } catch (err) {
    say(`Foto tidak bisa dibuka: ${err.message}`);
  }
}

function began(kind) {
  $('start').hidden = true;
  $('btnShot').disabled = false;
  $('btnStop').disabled = false;
  $('btnFlip').disabled = kind !== 'camera';
  say(kind === 'camera' ? 'Mundur sampai bahu dan pinggang terlihat.' : 'Mode foto.');
  cancelAnimationFrame(frame);
  loop();
}

function stopSource() {
  session++;
  cancelAnimationFrame(frame);
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  source = null;
  landmarks = null;
  lastVideoTime = -1;
  smoother.reset();
  drawnKey = '';
  ctx.clearRect(0, 0, stage.width, stage.height);
  $('start').hidden = false;
  $('btnShot').disabled = true;
  $('btnStop').disabled = true;
  $('btnFlip').disabled = true;
}

/* ---------- gambar ---------- */

function loop() {
  if (!source) return;
  const fresh = source === video && video.readyState >= 2 && video.currentTime !== lastVideoTime;
  if (fresh) {
    lastVideoTime = video.currentTime;
    landmarks = detector.detectForVideo(video, performance.now()).landmarks[0] ?? null;
  }
  // kamera: gambar ulang hanya kalau ada bingkai baru, atau tampilan berubah
  const key = `${stage.clientWidth}x${stage.clientHeight} ${garment.id} ${showDots} ${$('fit').value}`;
  if (source !== video || fresh || key !== drawnKey) {
    drawnKey = key;
    render();
  }
  frame = requestAnimationFrame(loop);
}

function render() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(stage.clientWidth * dpr);
  const H = Math.round(stage.clientHeight * dpr);
  if (stage.width !== W || stage.height !== H) { stage.width = W; stage.height = H; smoother.reset(); }

  const isCamera = source === video;
  const sw = isCamera ? video.videoWidth : source.width;
  const sh = isCamera ? video.videoHeight : source.height;
  if (!sw) return;

  // kamera dibuat mengisi layar kalau bentuknya mirip; selain itu ditampilkan utuh
  const cover = Math.max(W / sw, H / sh);
  const contain = Math.min(W / sw, H / sh);
  const scale = isCamera && cover / contain < 1.35 ? cover : contain;
  const ox = (W - sw * scale) / 2;
  const oy = (H - sh * scale) / 2;
  const mirror = isCamera && facing === 'user';

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, ox, oy, sw * scale, sh * scale);
  ctx.restore();

  if (!landmarks) {
    if (isCamera) say('Belum ada badan terlihat.');
    return;
  }

  const now = performance.now() / 1000;
  const pts = landmarks.map((p, i) => {
    let x = ox + p.x * sw * scale;
    const y = oy + p.y * sh * scale;
    if (mirror) x = W - x;
    const q = isCamera ? smoother.point(i, { x, y }, now) : { x, y };
    return { ...q, v: p.visibility ?? 1 };
  });

  const body = buildBody(pts);
  if (body) drawGarment(ctx, body, garment, Number($('fit').value));
  if (isCamera) say(body ? `Mengenakan ${garment.name}.` : 'Kedua bahu belum terlihat.');
  if (showDots) drawDots(pts, dpr);
}

function drawDots(pts, dpr) {
  ctx.strokeStyle = ctx.fillStyle = '#7dffb0';
  ctx.lineWidth = 2 * dpr;
  for (const [a, b] of BONES) {
    if (pts[a].v < 0.5 || pts[b].v < 0.5) continue;
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y);
    ctx.lineTo(pts[b].x, pts[b].y);
    ctx.stroke();
  }
  for (const i of new Set(BONES.flat())) {
    if (pts[i].v < 0.5) continue;
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 5 * dpr, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------- gantungan baju ---------- */

function buildRail() {
  GARMENTS.forEach((g, i) => {
    const tag = document.createElement('button');
    tag.className = 'tag';
    tag.setAttribute('role', 'radio');
    tag.setAttribute('aria-checked', String(g === garment));
    tag.title = `Tombol ${(i + 1) % 10}`;
    const thumb = document.createElement('canvas');
    thumb.width = 208;
    thumb.height = 160;
    const paint = () => drawGarment(thumb.getContext('2d'), buildBody(dummyPose(104, 30, 70)), g);
    if (g.photo) photosReady.then(paint);
    else paint();
    const name = document.createElement('b');
    name.textContent = g.name;
    const note = document.createElement('small');
    note.textContent = g.note;
    tag.append(thumb, name, note);
    tag.onclick = () => pick(i);
    $('rail').append(tag);
  });
}

function pick(i) {
  garment = GARMENTS[i];
  [...$('rail').children].forEach((el, k) => el.setAttribute('aria-checked', String(k === i)));
}

/* ---------- tombol ---------- */

$('btnCamera').onclick = startCamera;
$('btnStop').onclick = () => { stopSource(); say('Pilih sumber gambar untuk mulai.'); };
$('btnFlip').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; startCamera(); };
$('btnDots').onclick = (e) => {
  showDots = !showDots;
  e.currentTarget.setAttribute('aria-pressed', String(showDots));
};
$('file').onchange = (e) => {
  const [f] = e.target.files;
  if (f) usePhoto(f);
  e.target.value = '';
};
$('btnShot').onclick = () => {
  stage.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kamar-pas-${garment.id}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
};
addEventListener('keydown', (e) => {
  const i = /^\d$/.test(e.key) ? (Number(e.key) + 9) % 10 : -1;
  if (GARMENTS[i]) pick(i);
});

buildRail();
