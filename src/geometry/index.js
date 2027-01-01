// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Pure-math 2D geometry kernel (zero DOM, zero dependencies, y-down clockwise-radians).

const EPS = 1e-9;
const mid = (a, b) => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
const pt = (p) => [p[0], p[1]];

// Points & 2D vectors
export const vecAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const vecSub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const vecScale = (v, s) => [v[0] * s, v[1] * s];
export const vecLen = (v) => Math.hypot(v[0], v[1]);
export const vecDot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const vecCross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const vecNorm = (v) => {
  const len = vecLen(v);
  return Number.isFinite(len) && len > 0 ? [v[0] / len, v[1] / len] : [0, 0];
};
export const distSq = (a, b) => (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// 2D affine matrices [a, b, c, d, tx, ty]
export const matIdentity = () => [1, 0, 0, 1, 0, 0];
export const matTranslate = (tx, ty) => [1, 0, 0, 1, tx, ty];
export const matScale = (sx, sy = sx) => [sx, 0, 0, sy, 0, 0];
export const matRotate = (radians) => {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return [c, s, -s, c, 0, 0];
};
export const matMultiply = (a, b) => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
];
export function matInvert(m) {
  const [a, b, c, d, tx, ty] = m;
  const det = a * d - b * c;
  const inverse = [d / det, -b / det, -c / det, a / det, (c * ty - d * tx) / det, (b * tx - a * ty) / det];
  if (!Number.isFinite(det) || !inverse.every(Number.isFinite)) throw new Error('Singular or invalid affine matrix');
  return inverse;
}
export const transformPoint = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
export const transformVector = (m, v) => [m[0] * v[0] + m[2] * v[1], m[1] * v[0] + m[3] * v[1]];
export function transformRectBounds(m, rect) {
  const { x, y, width, height } = rect;
  return ringBounds([[x, y], [x + width, y], [x + width, y + height], [x, y + height]].map((p) => transformPoint(m, p)));
}
export function transformEllipseBounds(cx, cy, rx, ry, rotation = 0, m = null) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  let o = [cx, cy];
  let u = [rx * c, rx * s];
  let v = [-ry * s, ry * c];
  if (m) {
    o = transformPoint(m, o);
    u = transformVector(m, u);
    v = transformVector(m, v);
  }
  const hw = Math.hypot(u[0], v[0]);
  const hh = Math.hypot(u[1], v[1]);
  return { x: o[0] - hw, y: o[1] - hh, width: hw * 2, height: hh * 2 };
}
export function transformRing(m, ring, options = {}) {
  const out = ring.map((p) => transformPoint(m, p));
  if (options.preserveWinding !== false && m[0] * m[3] - m[1] * m[2] < 0) out.reverse();
  return out;
}

// Rings, holes & 2D spatial queries (y-down: positive = outer CW, negative = hole CCW)
export function signedArea(ring) {
  const n = ring.length;
  if (n < 3) return 0;
  let sum = 0;
  const [x, y] = ring[0];
  for (let i = 2; i < n; i++) {
    const a = ring[i - 1], b = ring[i];
    sum += (a[0] - x) * (b[1] - y) - (a[1] - y) * (b[0] - x);
  }
  return sum * 0.5;
}
export function normalizeWinding(ring, role = 'outer') {
  let n = ring.length;
  if (n > 1 && dist(ring[0], ring[n - 1]) === 0) n -= 1;
  const out = ring.slice(0, n).map(pt);
  const area = signedArea(out);
  if ((role === 'outer' && area < 0) || (role === 'hole' && area > 0)) out.reverse();
  return out;
}
export function ringBounds(ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring || []) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (![minX, minY, maxX, maxY].every(Number.isFinite)) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
export const boundsIntersects = (a, b) =>
  a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
export const pointInBounds = (p, b, eps = 0) =>
  p[0] >= b.x - eps && p[0] <= b.x + b.width + eps && p[1] >= b.y - eps && p[1] <= b.y + b.height + eps;
export function circleIntersectsBounds(cx, cy, radius, b) {
  if (!Number.isFinite(radius) || radius < 0) return false;
  const dx = cx - Math.max(b.x, Math.min(cx, b.x + b.width));
  const dy = cy - Math.max(b.y, Math.min(cy, b.y + b.height));
  return Math.hypot(dx, dy) <= radius;
}
export function pointOnSegment(p, a, b, eps = EPS) {
  const [px, py] = p;
  const [ax, ay] = a;
  const [bx, by] = b;
  if (px < Math.min(ax, bx) - eps || px > Math.max(ax, bx) + eps ||
      py < Math.min(ay, by) - eps || py > Math.max(ay, by) + eps) return false;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(p, a) <= eps;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return (ax + t * dx - px) ** 2 + (ay + t * dy - py) ** 2 <= eps * eps;
}
export function pointInRing(p, ring, eps = EPS) {
  const n = ring.length;
  if (n < 3) return 'outside';
  const [px, py] = p;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = ring[j];
    const b = ring[i];
    if (pointOnSegment(p, a, b, eps)) return 'boundary';
    if ((a[1] > py) !== (b[1] > py) && px < a[0] + ((py - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
  }
  return inside ? 'inside' : 'outside';
}
export function pointInRegion(p, region, eps = EPS) {
  const state = pointInRing(p, region.outer, eps);
  if (state !== 'inside') return state;
  for (const hole of region.holes || []) {
    const hs = pointInRing(p, hole, eps);
    if (hs === 'inside') return 'outside';
    if (hs === 'boundary') return 'boundary';
  }
  return 'inside';
}
export function segmentsIntersect(a1, a2, b1, b2, eps = EPS) {
  if (Math.max(a1[0], a2[0]) + eps < Math.min(b1[0], b2[0]) || Math.max(b1[0], b2[0]) + eps < Math.min(a1[0], a2[0]) ||
      Math.max(a1[1], a2[1]) + eps < Math.min(b1[1], b2[1]) || Math.max(b1[1], b2[1]) + eps < Math.min(a1[1], a2[1])) {
    return false;
  }
  if (pointOnSegment(a1, b1, b2, eps) || pointOnSegment(a2, b1, b2, eps) ||
      pointOnSegment(b1, a1, a2, eps) || pointOnSegment(b2, a1, a2, eps)) return true;
  const ad = vecSub(a2, a1);
  const bd = vecSub(b2, b1);
  return ((vecCross(ad, vecSub(b1, a1)) > 0) !== (vecCross(ad, vecSub(b2, a1)) > 0)) &&
    ((vecCross(bd, vecSub(a1, b1)) > 0) !== (vecCross(bd, vecSub(a2, b1)) > 0));
}

// Bezier curves & polylines
export function evalQuadBezier(p0, p1, p2, t) {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}
export function evalCubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
  return [b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0], b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1]];
}
export function cubicTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = 3 * u * u, b = 6 * u * t, c = 3 * t * t;
  return [
    a * (p1[0] - p0[0]) + b * (p2[0] - p1[0]) + c * (p3[0] - p2[0]),
    a * (p1[1] - p0[1]) + b * (p2[1] - p1[1]) + c * (p3[1] - p2[1]),
  ];
}
export function cubicNormal(p0, p1, p2, p3, t) {
  const [x, y] = cubicTangent(p0, p1, p2, p3, t);
  return vecNorm([-y, x]);
}
function subdivision(tolerance, maxDepth) {
  const tol = Number.isFinite(tolerance) ? Math.max(1e-6, tolerance) : 0.25;
  const limit = Number.isFinite(maxDepth) ? Math.max(0, Math.min(16, Math.floor(maxDepth))) : 10;
  return [tol, limit];
}
export function flattenQuadBezier(p0, p1, p2, tolerance = 0.25, maxDepth = 10) {
  const [tol, limit] = subdivision(tolerance, maxDepth);
  const tolSq4 = 4 * tol * tol;
  const out = [pt(p0)];
  const sub = (a, b, c, d) => {
    const dx = b[0] - (a[0] + c[0]) * 0.5;
    const dy = b[1] - (a[1] + c[1]) * 0.5;
    const errSq = dx * dx + dy * dy;
    if (d >= limit || !Number.isFinite(errSq) || errSq <= tolSq4) return out.push(pt(c));
    const ab = mid(a, b), bc = mid(b, c), m = mid(ab, bc);
    sub(a, ab, m, d + 1);
    sub(m, bc, c, d + 1);
  };
  sub(p0, p1, p2, 0);
  return out;
}
export function flattenCubicBezier(p0, p1, p2, p3, tolerance = 0.25, maxDepth = 10) {
  const [tol, limit] = subdivision(tolerance, maxDepth);
  const tolSq16 = 16 * tol * tol;
  const out = [pt(p0)];
  const sub = (a, b, c, d, depth) => {
    const ux = 3 * b[0] - 2 * a[0] - d[0], uy = 3 * b[1] - 2 * a[1] - d[1];
    const vx = 3 * c[0] - 2 * d[0] - a[0], vy = 3 * c[1] - 2 * d[1] - a[1];
    const errSq = Math.max(ux * ux, vx * vx) + Math.max(uy * uy, vy * vy);
    if (depth >= limit || !Number.isFinite(errSq) || errSq <= tolSq16) {
      return out.push(pt(d));
    }
    const ab = mid(a, b), bc = mid(b, c), cd = mid(c, d), abc = mid(ab, bc), bcd = mid(bc, cd), m = mid(abc, bcd);
    sub(a, ab, abc, m, depth + 1);
    sub(m, bcd, cd, d, depth + 1);
  };
  sub(p0, p1, p2, p3, 0);
  return out;
}
export function polylineLength(points, closed = false) {
  if (!points || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return closed ? total + dist(points[points.length - 1], points[0]) : total;
}
export function resamplePolyline(points, options = {}) {
  if (!points || !points.length) return [];
  const closed = Boolean(options.closed);
  const total = polylineLength(points, closed);
  if (total === 0 && points[0].every(Number.isFinite)) return [pt(points[0])];
  const step = Number.isFinite(options.step) && options.step > 0 ? options.step : 4;
  const count = Number.isFinite(options.count) && options.count >= 1
    ? Math.round(options.count)
    : (closed ? Math.max(3, Math.round(total / step)) : Math.max(2, Math.ceil(total / step) + 1));
  if (!total || !Number.isFinite(total) || count > 65536) throw new RangeError('Invalid polyline length or more than 65536 samples');
  const out = new Array(count);
  const denom = closed ? count : Math.max(1, count - 1);
  let seg = 1, start = 0;
  let a = points[0], b = points[1];
  let end = dist(a, b);
  for (let i = 0; i < count; i++) {
    const target = (i / denom) * total;
    while (end < target && seg < points.length) {
      start = end;
      a = b;
      b = points[++seg] || points[0];
      end += dist(a, b);
    }
    const r = end > start ? (target - start) / (end - start) : 0;
    out[i] = r === 1 ? pt(b) : [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
  }
  return out;
}
export function splitPolylineCorners(points, options = {}) {
  if (!points || !points.length) return [];
  const closed = Boolean(options.closed);
  let n = points.length;
  if (closed && n > 1 && dist(points[0], points[n - 1]) === 0) n -= 1;
  if (n < 2) return [[pt(points[0])]];
  const pts = points.slice(0, n).map(pt);
  let corners;
  if (Array.isArray(options.corners)) {
    corners = [...new Set(options.corners.filter((i) => Number.isInteger(i) && i >= 0 && i < n))].sort((a, b) => a - b);
  } else {
    n = 1;
    for (let i = 1; i < pts.length; i++) {
      if (distSq(pts[n - 1], pts[i])) pts[n++] = pts[i];
    }
    pts.length = n;
    if (n === 1) return [pts];
    const limit = Number.isFinite(options.angleThreshold) ? options.angleThreshold : Math.PI / 6;
    corners = [];
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const v1 = vecSub(pts[i], pts[(i - 1 + n) % n]);
      const v2 = vecSub(pts[(i + 1) % n], pts[i]);
      const d = vecLen(v1) * vecLen(v2);
      if (d > 0 && Math.acos(Math.max(-1, Math.min(1, vecDot(v1, v2) / d))) >= limit) corners.push(i);
    }
  }
  if (closed) {
    if (!corners.length) return [pts.concat([pt(pts[0])])];
    return corners.map((start, k) => {
      const end = corners[(k + 1) % corners.length];
      const seg = [pt(pts[start])];
      for (let i = (start + 1) % n; i !== end; i = (i + 1) % n) seg.push(pt(pts[i]));
      seg.push(pt(pts[end]));
      return seg;
    });
  }
  const stops = [0, ...corners.filter((i) => i > 0 && i < n - 1), n - 1];
  return stops.slice(0, -1).map((start, k) => pts.slice(start, stops[k + 1] + 1).map(pt));
}
