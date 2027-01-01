// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Zero-dependency tapered anime/manga G-pen ink stroke generator (Catmull-Rom + arc-length taper).

import { dist, vecNorm, vecSub } from 'fizzjs/geometry';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function sampleSpline(points, stepsPerSeg = 10) {
  if (!Array.isArray(points) || points.length < 2) return [];
  if ((points.length - 1) * stepsPerSeg > 65536) throw new RangeError('Too many ink samples');
  const pts = points.map((pt) => [pt[0], pt[1], pt[2] !== undefined ? pt[2] : 1]);
  const out = [];
  const count = pts.length;
  for (let i = 0; i < count - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(count - 1, i + 2)];
    const steps = i === count - 2 ? stepsPerSeg : stepsPerSeg - 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / stepsPerSeg;
      out.push([
        catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        catmullRom(p0[1], p1[1], p2[1], p3[1], t),
        Math.max(0.02, p1[2] + (p2[2] - p1[2]) * t),
      ]);
    }
  }
  return out;
}

function smoothstep(edge0, edge1, value) {
  if (edge1 <= edge0) return value >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generate a closed polygon [[x, y], ...] representing a variable-width tapered ink stroke.
 */
export function buildInkPolygon(points, options = {}) {
  const size = Number.isFinite(options.size) ? options.size : 4;
  const taperStart = Number.isFinite(options.taperStart) ? options.taperStart : 0.25;
  const taperEnd = Number.isFinite(options.taperEnd) ? options.taperEnd : 0.25;
  const minTip = Number.isFinite(options.minTip) ? options.minTip : 0.04;
  const stepsPerSeg = Number.isFinite(options.stepsPerSeg) ? Math.max(2, Math.round(options.stepsPerSeg)) : 10;
  const samples = sampleSpline(points, stepsPerSeg);
  if (samples.length < 2) return [];

  const dists = [0];
  for (let i = 1; i < samples.length; i++) {
    dists.push(dists[i - 1] + dist(samples[i - 1], samples[i]));
  }
  const totalLen = Math.max(1e-4, dists[dists.length - 1]);

  const left = [];
  const right = [];
  const halfBase = Math.max(0.05, size) * 0.5;

  for (let i = 0; i < samples.length; i++) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const [tx, ty] = vecNorm(vecSub(next, prev));
    const nx = -ty;
    const ny = tx;

    const u = dists[i] / totalLen;
    let taper = 1;
    if (taperStart > 0 && u < taperStart) {
      taper *= minTip + (1 - minTip) * smoothstep(0, taperStart, u);
    }
    if (taperEnd > 0 && u > 1 - taperEnd) {
      taper *= minTip + (1 - minTip) * smoothstep(0, taperEnd, 1 - u);
    }
    const radius = halfBase * samples[i][2] * taper;
    left.push([samples[i][0] + nx * radius, samples[i][1] + ny * radius]);
    right.push([samples[i][0] - nx * radius, samples[i][1] - ny * radius]);
  }

  return left.concat(right.reverse());
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Convert a closed polygon point array into an SVG path `d` string.
 */
export function polygonToSvgPath(polygon) {
  if (!polygon || polygon.length < 3) return '';
  let d = `M ${round2(polygon[0][0])} ${round2(polygon[0][1])}`;
  for (let i = 1; i < polygon.length; i++) {
    d += ` L ${round2(polygon[i][0])} ${round2(polygon[i][1])}`;
  }
  return d + ' Z';
}

/**
 * Trace a closed polygon onto a Canvas 2D context.
 */
export function traceInkPolygon(ctx, polygon) {
  if (!polygon || polygon.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(polygon[0][0], polygon[0][1]);
  for (let i = 1; i < polygon.length; i++) {
    ctx.lineTo(polygon[i][0], polygon[i][1]);
  }
  ctx.closePath();
}
