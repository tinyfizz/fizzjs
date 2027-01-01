// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  vecAdd,
  vecSub,
  vecScale,
  vecLen,
  vecDot,
  vecCross,
  vecNorm,
  distSq,
  dist,
  matIdentity,
  matMultiply,
  matTranslate,
  matRotate,
  matScale,
  matInvert,
  transformPoint,
  transformVector,
  transformRectBounds,
  transformEllipseBounds,
  transformRing,
  signedArea,
  normalizeWinding,
  ringBounds,
  boundsIntersects,
  pointInBounds,
  circleIntersectsBounds,
  pointOnSegment,
  pointInRing,
  pointInRegion,
  segmentsIntersect,
  evalQuadBezier,
  evalCubicBezier,
  cubicTangent,
  cubicNormal,
  flattenQuadBezier,
  flattenCubicBezier,
  polylineLength,
  resamplePolyline,
  splitPolylineCorners,
} from 'fizzjs/geometry';

const approx = (actual, expected, eps = 1e-6) => {
  assert.ok(Math.abs(actual - expected) <= eps, `Expected ${actual} ≈ ${expected} (±${eps})`);
};

test('points and 2D vector primitives are pure and numerically accurate', () => {
  const a = [3, 4];
  const b = [-1, 2];
  assert.deepEqual(vecAdd(a, b), [2, 6]);
  assert.deepEqual(vecSub(a, b), [4, 2]);
  assert.deepEqual(vecScale(a, 2), [6, 8]);
  assert.equal(vecLen(a), 5);
  assert.equal(vecDot(a, b), 5);
  assert.equal(vecCross(a, b), 10);
  const norm = vecNorm(a);
  approx(norm[0], 0.6);
  approx(norm[1], 0.8);
  assert.deepEqual(vecNorm([0, 0]), [0, 0]);
  assert.equal(distSq(a, b), 20);
  approx(dist(a, b), Math.sqrt(20));
  assert.deepEqual(a, [3, 4]);
  assert.deepEqual(b, [-1, 2]);
});

test('2D affine matrices follow y-down clockwise convention, invert cleanly, and reject singular matrices', () => {
  assert.deepEqual(matIdentity(), [1, 0, 0, 1, 0, 0]);
  // In y-down, +90 deg clockwise maps (1, 0) -> (0, 1).
  const rot90 = matRotate(Math.PI / 2);
  const rotated = transformPoint(rot90, [10, 0]);
  approx(rotated[0], 0);
  approx(rotated[1], 10);

  const composed = matMultiply(matTranslate(20, -5), matMultiply(matRotate(0.7), matScale(2, 3)));
  const inv = matInvert(composed);
  const prod = matMultiply(composed, inv);
  const id = matIdentity();
  for (let i = 0; i < 6; i++) approx(prod[i], id[i], 1e-9);

  const pt = [7.5, -3.25];
  const roundTrip = transformPoint(inv, transformPoint(composed, pt));
  approx(roundTrip[0], pt[0]);
  approx(roundTrip[1], pt[1]);

  // Displacement vectors ignore translation.
  const translated = matTranslate(100, 200);
  assert.deepEqual(transformPoint(translated, [3, 4]), [103, 204]);
  assert.deepEqual(transformVector(translated, [3, 4]), [3, 4]);

  // Singular / non-finite matrices must throw.
  for (const singular of [
    [0, 0, 0, 0, 0, 0],
    [1, 2, 2, 4, 5, 6],
    [0, 0, 0, 1, 10, 20],
    [NaN, 0, 0, 1, 0, 0],
    [Infinity, 0, 0, 1, 0, 0],
  ]) {
    assert.throws(() => matInvert(singular), /Singular/);
  }
});

test('transformRectBounds and transformEllipseBounds compute exact rotated AABBs', () => {
  const rect = { x: -10, y: -5, width: 20, height: 10 };
  const rot45 = transformRectBounds(matRotate(Math.PI / 4), rect);
  const expectedSpan = (20 + 10) / Math.SQRT2;
  approx(rot45.width, expectedSpan);
  approx(rot45.height, expectedSpan);
  approx(rot45.x, -expectedSpan / 2);
  approx(rot45.y, -expectedSpan / 2);

  // 90-degree rotated non-circular ellipse swaps rx and ry.
  const e90 = transformEllipseBounds(50, 60, 36, 10, Math.PI / 2);
  approx(e90.x, 40);
  approx(e90.y, 24);
  approx(e90.width, 20);
  approx(e90.height, 72);

  // Arbitrary rotation + affine shear/scale verified against dense parametric sampling.
  const angle = 0.63;
  const rx = 42;
  const ry = 11;
  const cx = 18;
  const cy = -9;
  const matrix = [1.3, 0.25, -0.4, 0.9, 15, -7];
  const bounds = transformEllipseBounds(cx, cy, rx, ry, angle, matrix);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = 0; i < 3600; i++) {
    const t = (i / 3600) * Math.PI * 2;
    const lx = Math.cos(t) * rx;
    const ly = Math.sin(t) * ry;
    const [wx, wy] = transformPoint(matrix, [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos]);
    if (wx < minX) minX = wx;
    if (wy < minY) minY = wy;
    if (wx > maxX) maxX = wx;
    if (wy > maxY) maxY = wy;
  }
  approx(bounds.x, minX, 1e-3);
  approx(bounds.y, minY, 1e-3);
  approx(bounds.x + bounds.width, maxX, 1e-3);
  approx(bounds.y + bounds.height, maxY, 1e-3);
});

test('rings, winding normalization, mirror preservation, and exact hole containment', () => {
  // Canonical Session 02 hole fixture in y-down coordinates.
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const hole = [[2, 2], [2, 8], [8, 8], [8, 2]];
  assert.equal(signedArea(outer), 100);
  assert.equal(signedArea(hole), -36);
  assert.equal(signedArea(outer) + signedArea(hole), 64);

  // Winding normalization strips trailing closing duplicate and restores role without mutating input.
  const ccwWithDup = [[0, 0], [0, 10], [10, 10], [10, 0], [0, 0]];
  const normalizedOuter = normalizeWinding(ccwWithDup, 'outer');
  assert.equal(normalizedOuter.length, 4);
  assert.equal(signedArea(normalizedOuter), 100);
  assert.equal(ccwWithDup.length, 5);

  const cwHole = [[2, 2], [8, 2], [8, 8], [2, 8]];
  const normalizedHole = normalizeWinding(cwHole, 'hole');
  assert.equal(signedArea(normalizedHole), -36);

  // Mirror transform restores original winding sign by default.
  const mirror = matMultiply(matTranslate(20, 0), matScale(-1, 1));
  const mirroredOuter = transformRing(mirror, outer);
  const mirroredHole = transformRing(mirror, hole);
  assert.equal(signedArea(mirroredOuter), 100);
  assert.equal(signedArea(mirroredHole), -36);
  const rawMirrored = transformRing(mirror, outer, { preserveWinding: false });
  assert.equal(signedArea(rawMirrored), -100);

  // Containment states: inside / boundary / outside.
  const region = { outer, holes: [hole] };
  assert.equal(pointInRegion([1, 1], region), 'inside');
  assert.equal(pointInRegion([2, 4], region), 'boundary');
  assert.equal(pointInRegion([5, 5], region), 'outside');
  assert.equal(pointInRegion([10, 3], region), 'boundary');
  assert.equal(pointInRegion([11, 3], region), 'outside');
  assert.equal(pointInRegion([0, 0], region), 'boundary');
  assert.equal(pointInRegion([2, 2], region), 'boundary');

  // Mirrored region preserves containment on mirrored queries.
  const mirroredRegion = { outer: mirroredOuter, holes: [mirroredHole] };
  assert.equal(pointInRegion([19, 1], mirroredRegion), 'inside');
  assert.equal(pointInRegion([18, 4], mirroredRegion), 'boundary');
  assert.equal(pointInRegion([15, 5], mirroredRegion), 'outside');

  // Degenerate rings return outside and empty bounds.
  assert.equal(pointInRing([0, 0], [[0, 0], [1, 1]]), 'outside');
  assert.deepEqual(ringBounds([]), { x: 0, y: 0, width: 0, height: 0 });
  assert.deepEqual(ringBounds(outer), { x: 0, y: 0, width: 10, height: 10 });
});

test('AABB, circle-bounds, segment-point and segment intersection queries cover edge cases', () => {
  const b1 = { x: 0, y: 0, width: 10, height: 10 };
  const b2 = { x: 10, y: 5, width: 5, height: 5 };
  const b3 = { x: 11, y: 0, width: 5, height: 5 };
  assert.equal(boundsIntersects(b1, b2), true);
  assert.equal(boundsIntersects(b1, b3), false);
  assert.equal(pointInBounds([10, 10], b1), true);
  assert.equal(pointInBounds([10.5, 10], b1), false);
  assert.equal(pointInBounds([10.5, 10], b1, 0.5), true);
  assert.equal(circleIntersectsBounds(13, 5, 3, b1), true);
  assert.equal(circleIntersectsBounds(13.1, 5, 3, b1), false);

  assert.equal(pointOnSegment([5, 5], [0, 0], [10, 10]), true);
  assert.equal(pointOnSegment([11, 11], [0, 0], [10, 10]), false);
  assert.equal(pointOnSegment([2, 2], [2, 2], [2, 2]), true);

  // Proper crossing, disjoint, T-junction, endpoint touch, collinear overlap, collinear disjoint.
  assert.equal(segmentsIntersect([0, 0], [10, 10], [0, 10], [10, 0]), true);
  assert.equal(segmentsIntersect([0, 0], [4, 4], [5, 0], [10, 5]), false);
  assert.equal(segmentsIntersect([0, 5], [10, 5], [5, 5], [5, 12]), true);
  assert.equal(segmentsIntersect([0, 0], [5, 0], [5, 0], [10, 0]), true);
  assert.equal(segmentsIntersect([0, 0], [6, 0], [4, 0], [10, 0]), true);
  assert.equal(segmentsIntersect([0, 0], [3, 0], [4, 0], [10, 0]), false);
});

test('Bezier evaluation, tangent/normal, adaptive flattening, resampling, and corner splitting', () => {
  const q0 = [0, 0];
  const q1 = [50, 100];
  const q2 = [100, 0];
  assert.deepEqual(evalQuadBezier(q0, q1, q2, 0), q0);
  assert.deepEqual(evalQuadBezier(q0, q1, q2, 1), q2);
  assert.deepEqual(evalQuadBezier(q0, q1, q2, 0.5), [50, 50]);

  const c0 = [0, 0];
  const c1 = [20, 80];
  const c2 = [80, 80];
  const c3 = [100, 0];
  assert.deepEqual(evalCubicBezier(c0, c1, c2, c3, 0), c0);
  assert.deepEqual(evalCubicBezier(c0, c1, c2, c3, 1), c3);
  assert.deepEqual(evalCubicBezier(c0, c1, c2, c3, 0.5), [50, 60]);
  assert.deepEqual(cubicTangent(c0, c1, c2, c3, 0), [60, 240]);
  const midNormal = cubicNormal(c0, c1, c2, c3, 0.5);
  approx(midNormal[0], 0);
  approx(midNormal[1], 1);
  assert.deepEqual(cubicNormal([5, 5], [5, 5], [5, 5], [5, 5], 0.5), [0, 0]);

  // Adaptive flattening keeps deviation strictly within tolerance.
  const tol = 0.25;
  const flatQuad = flattenQuadBezier(q0, q1, q2, tol);
  assert.deepEqual(flatQuad[0], q0);
  assert.deepEqual(flatQuad.at(-1), q2);
  assert.ok(flatQuad.length >= 5);

  const flatCubic = flattenCubicBezier(c0, c1, c2, c3, tol);
  assert.deepEqual(flatCubic[0], c0);
  assert.deepEqual(flatCubic.at(-1), c3);
  const pointToPolylineDist = (pt, poly) => {
    let best = Infinity;
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1];
      const b = poly[i];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / l2)) : 0;
      const d = Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
      if (d < best) best = d;
    }
    return best;
  };
  for (let i = 0; i <= 200; i++) {
    const pt = evalCubicBezier(c0, c1, c2, c3, i / 200);
    assert.ok(pointToPolylineDist(pt, flatCubic) <= tol + 1e-6);
  }

  // Polyline length and resampling (skips zero-length edges; closed omits duplicate endpoint).
  const square = [[10, 10], [50, 10], [50, 50], [10, 50]];
  assert.equal(polylineLength(square, false), 120);
  assert.equal(polylineLength(square, true), 160);
  const resampledOpen = resamplePolyline([[0, 0], [0, 0], [10, 0], [10, 10]], { count: 5 });
  assert.equal(resampledOpen.length, 5);
  assert.deepEqual(resampledOpen[0], [0, 0]);
  assert.deepEqual(resampledOpen[2], [10, 0]);
  assert.deepEqual(resampledOpen[4], [10, 10]);
  const resampledClosed = resamplePolyline(square, { count: 8, closed: true });
  assert.equal(resampledClosed.length, 8);
  assert.deepEqual(resampledClosed[0], [10, 10]);
  assert.ok(dist(resampledClosed[0], resampledClosed[7]) > 15);

  // Corner-preserving polyline split (closed square splits into 4 exact edges).
  const closedSplits = splitPolylineCorners(square, { closed: true });
  assert.equal(closedSplits.length, 4);
  assert.deepEqual(closedSplits[0], [[10, 10], [50, 10]]);
  assert.deepEqual(closedSplits[3], [[10, 50], [10, 10]]);

  // Open L-shape splits at the single 90-degree interior corner.
  const openSplits = splitPolylineCorners([[0, 0], [20, 0], [40, 0], [40, 30]], { closed: false });
  assert.equal(openSplits.length, 2);
  assert.deepEqual(openSplits[0], [[0, 0], [20, 0], [40, 0]]);
  assert.deepEqual(openSplits[1], [[40, 0], [40, 30]]);

  // Explicit corner indices override angle threshold.
  const explicitSplits = splitPolylineCorners(square, { closed: true, corners: [0, 2] });
  assert.equal(explicitSplits.length, 2);
  assert.deepEqual(explicitSplits[0], [[10, 10], [50, 10], [50, 50]]);
  assert.deepEqual(explicitSplits[1], [[50, 50], [10, 50], [10, 10]]);
});

test('pointInRegion handles 100k queries deterministically and fast', () => {
  const region = {
    outer: [[0, 0], [100, 0], [100, 100], [0, 100]],
    holes: [[[25, 25], [25, 75], [75, 75], [75, 25]]],
  };
  let insideCount = 0;
  let boundaryCount = 0;
  const start = performance.now();
  for (let i = 0; i < 100000; i++) {
    const x = (i * 37) % 120 - 10;
    const y = (i * 53) % 120 - 10;
    const state = pointInRegion([x, y], region);
    if (state === 'inside') insideCount++;
    else if (state === 'boundary') boundaryCount++;
  }
  const elapsedMs = performance.now() - start;
  assert.ok(insideCount > 0 && boundaryCount > 0);
  assert.ok(elapsedMs < 2000, `100k pointInRegion queries took too long: ${elapsedMs.toFixed(1)}ms`);
});

test('non-finite and negative-radius edge cases stay safe without unbounded recursion', () => {
  assert.deepEqual(vecNorm([Infinity, 0]), [0, 0]);
  assert.deepEqual(vecNorm([NaN, 1]), [0, 0]);
  assert.deepEqual(ringBounds([[NaN, NaN]]), { x: 0, y: 0, width: 0, height: 0 });
  const box = { x: 0, y: 0, width: 10, height: 10 };
  assert.equal(circleIntersectsBounds(5, 5, -5, box), false);
  assert.equal(circleIntersectsBounds(5, 5, NaN, box), false);
  assert.equal(circleIntersectsBounds(5, 5, 0, box), true);

  const qNaN = flattenQuadBezier([0, 0], [50, 100], [100, 0], NaN, NaN);
  assert.ok(qNaN.length >= 2 && qNaN.length <= 1025);
  const qInf = flattenQuadBezier([0, 0], [50, 100], [100, 0], 0.25, Infinity);
  assert.ok(qInf.length >= 2 && qInf.length <= 1025);
  const cNaN = flattenCubicBezier([0, 0], [20, 80], [80, 80], [100, 0], NaN, Infinity);
  assert.ok(cNaN.length >= 2 && cNaN.length <= 1025);
  const cBadPt = flattenCubicBezier([0, 0], [NaN, 80], [80, 80], [100, 0], 0.25, 10);
  assert.equal(cBadPt.length, 2);
});

test('resampling rejects runaway allocation and non-finite data before sampling', () => {
  const line = Object.freeze([Object.freeze([0, 0]), Object.freeze([1, 0])]);
  for (const options of [{ count: 65537 }, { count: 1e9 }, { step: 1e-9 }, { step: Number.MIN_VALUE }]) {
    assert.throws(() => resamplePolyline(line, options), RangeError);
  }
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.throws(() => resamplePolyline([[0, 0], [value, 0]], { count: 2 }), RangeError);
    assert.throws(() => matInvert(matTranslate(value, 1)), /invalid/);
  }
  assert.deepEqual(resamplePolyline([], {}), []);
  assert.deepEqual(resamplePolyline(line, { count: 1 }), [[0, 0]]);
  assert.deepEqual(resamplePolyline([[0, 0], [0, 0], [1e-15, 0]], { count: 3 }), [[0, 0], [5e-16, 0], [1e-15, 0]]);
  assert.deepEqual(resamplePolyline([[1e20, 0], [1, 0]], { count: 2 })[1], [1, 0]);
});

test('small invertible scales, translated rings and repeated corners retain geometry', () => {
  approx(matInvert(matScale(1e-8))[0] / 1e8, 1);
  assert.equal(normalizeWinding([[0, 0], [1e-12, 0], [0, 1e-12]]).length, 3);
  const box = { x: 0, y: 0, width: 1, height: 1 };
  assert.equal(circleIntersectsBounds(1e200, 0, 1e199, box), false);
  assert.equal(circleIntersectsBounds(1, 1, Infinity, box), false);
  const origin = 1e10;
  const ring = transformRing(matTranslate(origin, origin), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  assert.equal(signedArea(ring), 1);
  assert.deepEqual(splitPolylineCorners([[0, 0], [1, 0], [1, 0], [1, 1]]),
    [[[0, 0], [1, 0]], [[1, 0], [1, 1]]]);
  assert.deepEqual(splitPolylineCorners([[1, 1], [1, 1]]), [[[1, 1]]]);
});
