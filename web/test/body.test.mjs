import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBody, dummyPose, onBody, makeSmoother } from '../body.js';

const near = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

test('bahu tegak: lebar, tengah, dan titik badan', () => {
  const b = buildBody(dummyPose(200, 100, 100));
  near(b.width, 100);
  near(b.midS.x, 200);
  near(b.length, 140);
  near(onBody(b, 0.5, 0).x, 250);
  near(onBody(b, 0, 1).y, 240);
});

test('kamera dicermin (bahu tertukar) tetap menghadap ke bawah', () => {
  const pts = dummyPose(200, 100, 100).map((p) => ({ ...p, x: 400 - p.x }));
  const b = buildBody(pts);
  near(b.down.y, 1);
  assert.ok(b.armA.wrist.x < b.armB.wrist.x);
});

test('pinggul dan siku di luar gambar diperkirakan', () => {
  const pts = dummyPose(200, 100, 100);
  for (const i of [13, 14, 15, 16, 23, 24]) pts[i] = { x: 0, y: 0, v: 0 };
  const b = buildBody(pts);
  assert.equal(b.hipsSeen, false);
  near(b.midH.y, 240);
  assert.ok(b.armA.elbow.y > 150 && b.armA.elbow.x < 150);
  assert.ok(b.armB.elbow.x > 250);
});

test('tanpa bahu tidak ada badan', () => {
  const pts = dummyPose(200, 100, 100);
  pts[11].v = 0.1;
  assert.equal(buildBody(pts), null);
  assert.equal(buildBody(null), null);
});

test('penghalus meredam getaran dan reset setelah jeda lama', () => {
  const s = makeSmoother();
  s.point(1, { x: 100, y: 100 }, 0);
  const p = s.point(1, { x: 104, y: 100 }, 1 / 30);
  assert.ok(p.x > 100 && p.x < 102);
  near(s.point(1, { x: 500, y: 100 }, 5).x, 500);
});
