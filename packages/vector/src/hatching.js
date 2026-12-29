// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Pure-math scanline polygon hatching (parallel & cross-hatch, supporting concave polygons & holes)
// and deterministic offscreen manga screentone generation (zero DOM, zero ctx.clip()).

import { parseSvgPath, flattenParsedPath } from './path-parser.js';

function rotatePoint(x, y, cosA, sinA) {
  return [x * cosA - y * sinA, x * sinA + y * cosA];
}

function normalizeRings(polygons) {
  if (!Array.isArray(polygons) || polygons.length === 0) return [];
  // Accept either a single ring [[x,y], ...] or array of rings [[[x,y], ...], ...]
  if (Array.isArray(polygons[0]) && typeof polygons[0][0] === 'number') {
    return [polygons];
  }
  return polygons.filter((ring) => Array.isArray(ring) && ring.length >= 3);
}

/**
 * Compute clipped parallel scanline hatching segments inside one or more polygon rings
 * (supports concave shapes and holes via even-odd scanline intersections).
 *
 * Returns an array of segments `[[[x1, y1], [x2, y2]], ...]`.
 */
export function hachureFill(polygons, options = {}) {
  const rings = normalizeRings(polygons);
  if (rings.length === 0) return [];
  const angleDeg = Number.isFinite(options.angle) ? options.angle : -45;
  const gap = Math.max(1.2, Number.isFinite(options.gap) ? options.gap : 5);
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(-rad);
  const sinA = Math.sin(-rad);
  const invCos = Math.cos(rad);
  const invSin = Math.sin(rad);

  const rotatedRings = [];
  let minY = Infinity;
  let maxY = -Infinity;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const rotated = [];
    for (let i = 0; i < ring.length; i++) {
      const pt = rotatePoint(ring[i][0], ring[i][1], cosA, sinA);
      rotated.push(pt);
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
    rotatedRings.push(rotated);
  }

  if (!Number.isFinite(minY) || maxY - minY < 1e-3) return [];

  const segments = [];
  const maxLines = 400;
  const span = maxY - minY;
  const step = Math.max(gap, span / maxLines);

  for (let y = minY + step * 0.5; y < maxY; y += step) {
    const xs = [];
    for (let r = 0; r < rotatedRings.length; r++) {
      const ring = rotatedRings[r];
      const count = ring.length;
      for (let i = 0; i < count; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % count];
        const y1 = a[1];
        const y2 = b[1];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          const t = (y - y1) / (y2 - y1);
          xs.push(a[0] + t * (b[0] - a[0]));
        }
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1] - xs[i] < 0.8) continue;
      const p1 = rotatePoint(xs[i], y, invCos, invSin);
      const p2 = rotatePoint(xs[i + 1], y, invCos, invSin);
      segments.push([p1, p2]);
    }
  }

  return segments;
}

/**
 * Convert a Layer 1 shape (`path` or `ellipse`) into polygon rings for scanline hatching.
 */
export function shapeToRings(shape, steps = 16) {
  if (!shape) return [];
  if (shape.type === 'ellipse') {
    const ring = [];
    const rot = shape.rotation || 0;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    for (let i = 0; i < steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const lx = Math.cos(ang) * shape.rx;
      const ly = Math.sin(ang) * shape.ry;
      ring.push([shape.cx + lx * cosR - ly * sinR, shape.cy + lx * sinR + ly * cosR]);
    }
    return [ring];
  }
  return flattenParsedPath(parseSvgPath(shape.d), 8);
}

/**
 * Compute manga hatching segments (single or cross-hatch) inside any Layer 1 shape.
 */
export function computeShapeHatchSegments(shape, options = {}) {
  const rings = shapeToRings(shape);
  if (rings.length === 0) return [];
  const angle = Number.isFinite(options.angle) ? options.angle : -45;
  const gap = Number.isFinite(options.gap) ? options.gap : 4.5;
  const primary = hachureFill(rings, { angle, gap });
  if (!options.crossHatch) return primary;
  const crossAngle = Number.isFinite(options.crossAngle) ? options.crossAngle : angle + 75;
  const crossGap = Number.isFinite(options.crossGap) ? options.crossGap : gap * 1.2;
  return primary.concat(hachureFill(rings, { angle: crossAngle, gap: crossGap }));
}

/**
 * Compute deterministic manga screentone dot/line centers clipped to a shape bounding box.
 * Actual shape clipping happens via contract-safe `mask` (offscreen destination-in) or SVG `<clipPath>`.
 */
export function buildScreentoneDots(bounds, options = {}) {
  const spacing = Math.max(2.5, Number.isFinite(options.spacing) ? options.spacing : 5.5);
  const radius = Math.max(0.4, Number.isFinite(options.dotRadius) ? options.dotRadius : spacing * 0.28);
  const angleDeg = Number.isFinite(options.angle) ? options.angle : 45;
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const cx = bounds.x + bounds.width * 0.5;
  const cy = bounds.y + bounds.height * 0.5;
  const diag = Math.hypot(bounds.width, bounds.height) * 0.55;
  const maxSteps = Math.min(48, Math.ceil(diag / spacing));
  const dots = [];

  for (let row = -maxSteps; row <= maxSteps; row++) {
    for (let col = -maxSteps; col <= maxSteps; col++) {
      const lx = col * spacing;
      const ly = row * spacing;
      const wx = cx + lx * cosA - ly * sinA;
      const wy = cy + lx * sinA + ly * cosA;
      if (wx < bounds.x - radius || wx > bounds.x + bounds.width + radius ||
          wy < bounds.y - radius || wy > bounds.y + bounds.height + radius) {
        continue;
      }
      // Optional vertical density gradient (classic manga tone fade!)
      let dotR = radius;
      if (options.fade === 'top-to-bottom' || options.fade === 'bottom-to-top') {
        const u = Math.max(0, Math.min(1, (wy - bounds.y) / Math.max(1, bounds.height)));
        const factor = options.fade === 'top-to-bottom' ? (1 - u) : u;
        dotR = radius * Math.sqrt(Math.max(0, factor));
      }
      if (dotR >= 0.35) dots.push([wx, wy, dotR]);
    }
  }
  return dots;
}
