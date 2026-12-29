// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// @tinyfizz/fizzjs-vector/organic — Layer 1.5 Universal Organic Primitives & 2-Bone IK.
// Shared geometric engine for anime characters, manga limbs, cel-shaded animals, and plants.

import { createRng } from 'fizzjs/core';
import { celShape, inkStroke } from './index.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

function clamp(value, minVal, maxVal) {
  return value < minVal ? minVal : value > maxVal ? maxVal : value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToHsl(hex) {
  let raw = String(hex || '#888888').replace('#', '');
  if (raw.length === 3) raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let hue = 0;
  let sat = 0;
  const lum = (max + min) * 0.5;
  if (max !== min) {
    const delta = max - min;
    sat = lum > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
  }
  return [hue, sat * 100, lum * 100];
}

function hslToHex(hue, sat, lum) {
  const h = ((hue % 360) + 360) % 360;
  const s = clamp(sat, 0, 100) / 100;
  const l = clamp(lum, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c * 0.5;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (ch) => Math.round((ch + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Derive a cel-shaded hue-shifted color family from a base hex color:
 * shadows shift cooler toward blue/violet, highlights shift warmer, and colored lineart stays harmonious.
 */
export function deriveHueShiftedRamp(baseHex, options = {}) {
  const [h, s, l] = hexToHsl(baseHex);
  const shadowShift = Number.isFinite(options.shadowHueShift) ? options.shadowHueShift : 14;
  const hiShift = Number.isFinite(options.highlightHueShift) ? options.highlightHueShift : -10;
  return {
    base: baseHex,
    mid: hslToHex(h + shadowShift * 0.4, s + 4, l - 7),
    shadow: hslToHex(h + shadowShift, s + 8, l - 16),
    shadow2: hslToHex(h + shadowShift * 1.5, s + 12, l - 27),
    highlight: hslToHex(h + hiShift, Math.max(8, s - 6), Math.min(98, l + 22)),
    line: hslToHex(h + shadowShift * 1.1, Math.min(55, s + 4), Math.max(12, l * 0.34)),
  };
}

/**
 * Exact analytic 2-bone inverse kinematics solver (guarantees constant bone lengths).
 * `bendDirection` (`1` or `-1`) chooses which side the middle joint bends toward.
 */
export function solveTwoBoneIK(root, target, upperLen, lowerLen, options = {}) {
  const bendDir = options.bendDirection === -1 ? -1 : 1;
  const l1 = Math.max(1, Number(upperLen) || 1);
  const l2 = Math.max(1, Number(lowerLen) || 1);
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.abs(l1 - l2) + 0.01;
  const maxDist = l1 + l2 - 0.01;
  const dist = clamp(rawDist, minDist, maxDist);
  const clamped = rawDist < minDist || rawDist > maxDist;

  const baseAngle = rawDist > 1e-6 ? Math.atan2(dy, dx) : 0;
  const cosAngle1 = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const angle1 = baseAngle + bendDir * Math.acos(cosAngle1);

  const mid = [root[0] + Math.cos(angle1) * l1, root[1] + Math.sin(angle1) * l1];
  const end = [root[0] + Math.cos(baseAngle) * dist, root[1] + Math.sin(baseAngle) * dist];

  return {
    start: [root[0], root[1]],
    mid,
    end,
    clamped,
  };
}

/**
 * Evaluate a cosine-interpolated anatomical or organic width profile along `t` in `[0, 1]`.
 */
export function evalWidthProfile(stops, t) {
  if (!Array.isArray(stops) || stops.length === 0) return 1;
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, v0] = stops[i];
    const [t1, v1] = stops[i + 1];
    if (t <= t1) {
      const u = (t - t0) / Math.max(1e-6, t1 - t0);
      const smooth = 0.5 - 0.5 * Math.cos(u * Math.PI);
      return v0 + (v1 - v0) * smooth;
    }
  }
  return stops[stops.length - 1][1];
}

export function pointsToSmoothPath(points, close = false) {
  if (!Array.isArray(points) || points.length < 2) return '';
  let d = `M ${round2(points[0][0])} ${round2(points[0][1])}`;
  if (points.length === 2) {
    d += ` L ${round2(points[1][0])} ${round2(points[1][1])}`;
    return close ? d + ' Z' : d;
  }
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) * 0.5;
    const my = (points[i][1] + points[i + 1][1]) * 0.5;
    d += ` Q ${round2(points[i][0])} ${round2(points[i][1])} ${round2(mx)} ${round2(my)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${round2(last[0])} ${round2(last[1])}`;
  return close ? d + ' Z' : d;
}

/**
 * Generalized 2-segment organic spine envelope (powers anime limbs, animal legs/tails, trunks, and vines).
 * Supports asymmetric outer/inner muscle profiles, circular joint caps, open-root blending,
 * cylindrical volume shading, warm SSS terminator glow, joint blush, and inner bend creases.
 */
export function spineEnvelope(options = {}) {
  const start = options.start || [0, 0];
  const mid = options.mid || [0, 50];
  const end = options.end || [0, 100];
  const baseRadius = Math.max(1, Number(options.baseRadius) || 18);
  const profile = options.profile || {
    upperOuter: [[0, 1], [1, 0.72]],
    upperInner: [[0, 1], [1, 0.58]],
    lowerOuter: [[0, 0.70], [1, 0.36]],
    lowerInner: [[0, 0.58], [1, 0.34]],
  };
  const fatUpper = options.fatMaskUpper || [[0, 0.8], [0.4, 1.0], [1, 0.25]];
  const fatLower = options.fatMaskLower || [[0, 0.2], [0.35, 0.75], [0.85, 0.12], [1, 0.04]];
  const weight = clamp(Number(options.weight) || 0, -1, 1);
  const openStart = options.openStart !== false;
  const openEnd = Boolean(options.openEnd);
  const shadowSide = options.shadowSide === 1 ? 1 : -1;
  const depthShade = clamp(Number(options.depthShade) || 0, 0, 0.6);
  const jointBlush = Number.isFinite(options.jointBlush) ? options.jointBlush : 0.3;
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.5;
  const fillColor = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const shadow2Color = options.shadow2Color || '$skinShadow2';
  const blushColor = options.blushColor || '$blush';
  const lineColor = options.lineColor || '$skinLine';
  const showCrease = options.showCrease !== false;

  const u1x = mid[0] - start[0];
  const u1y = mid[1] - start[1];
  const len1 = Math.hypot(u1x, u1y) || 1;
  const d1x = u1x / len1;
  const d1y = u1y / len1;

  const u2x = end[0] - mid[0];
  const u2y = end[1] - mid[1];
  const len2 = Math.hypot(u2x, u2y) || 1;
  const d2x = u2x / len2;
  const d2y = u2y / len2;

  const cross = d1x * d2y - d1y * d2x;
  const bendSign = options.bendSign ?? (cross >= 0 ? -1 : 1);
  const n1x = -d1y * bendSign;
  const n1y = d1x * bendSign;
  const n2x = -d2y * bendSign;
  const n2y = d2x * bendSign;

  let bnx = n1x + n2x;
  let bny = n1y + n2y;
  const bLen = Math.hypot(bnx, bny) || 1;
  bnx /= bLen;
  bny /= bLen;

  const dot = clamp(d1x * d2x + d1y * d2y, -1, 1);
  const bendSharp = Math.max(0, (1 - dot) * 0.5);

  const outerRail = [];
  const innerRail = [];
  const spinePts = [];

  const weightScale = (mask, t) => 1 + weight * 0.38 * evalWidthProfile(mask, t);

  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = lerp(start[0], mid[0], t * (1 - 0.10 * bendSharp));
    const py = lerp(start[1], mid[1], t * (1 - 0.10 * bendSharp));
    const ws = weightScale(fatUpper, t);
    const rOut = baseRadius * evalWidthProfile(profile.upperOuter, t) * ws;
    const rIn = baseRadius * evalWidthProfile(profile.upperInner, t) * ws;
    const blend = Math.pow(t, 4) * 0.45;
    const nx = n1x * (1 - blend) + bnx * blend;
    const ny = n1y * (1 - blend) + bny * blend;
    const nl = Math.hypot(nx, ny) || 1;
    outerRail.push([px + (nx / nl) * rOut, py + (ny / nl) * rOut]);
    if (i < steps || bendSharp < 0.25) {
      innerRail.push([px - (nx / nl) * rIn, py - (ny / nl) * rIn]);
    }
    spinePts.push([px, py, (rOut + rIn) * 0.5, nx / nl, ny / nl]);
  }

  // True circular joint cap arc around `mid` (smooth knee/elbow at any bend angle)
  const capRadius = baseRadius * (Number.isFinite(options.jointCapScale) ? options.jointCapScale : 0.74) *
    (1 + weight * 0.12);
  const a1 = Math.atan2(n1y, n1x);
  const a2 = Math.atan2(n2y, n2x);
  const aMid = Math.atan2(bny, bnx);
  const normAngle = (ang) => Math.atan2(Math.sin(ang), Math.cos(ang));
  const dA1 = normAngle(aMid - a1);
  const dA2 = normAngle(a2 - aMid);
  for (let k = 0; k <= 5; k++) {
    const f = k / 5;
    const ang = f <= 0.5 ? a1 + dA1 * (f * 2) : aMid + dA2 * ((f - 0.5) * 2);
    outerRail.push([mid[0] + Math.cos(ang) * capRadius, mid[1] + Math.sin(ang) * capRadius]);
  }
  const capApex = [mid[0] + bnx * capRadius, mid[1] + bny * capRadius];

  const creaseR = baseRadius * 0.48 * (1 - 0.20 * bendSharp) * (1 + weight * 0.1);
  const creasePt = [mid[0] - bnx * creaseR, mid[1] - bny * creaseR];
  innerRail.push(creasePt);
  spinePts.push([mid[0], mid[1], capRadius, bnx, bny]);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 0.10 * bendSharp + t * (1 - 0.10 * bendSharp);
    const px = lerp(mid[0], end[0], u);
    const py = lerp(mid[1], end[1], u);
    const ws = weightScale(fatLower, t);
    const rOut = baseRadius * evalWidthProfile(profile.lowerOuter, t) * ws;
    const rIn = baseRadius * evalWidthProfile(profile.lowerInner, t) * ws;
    const blend = Math.pow(1 - t, 4) * 0.45;
    const nx = n2x * (1 - blend) + bnx * blend;
    const ny = n2y * (1 - blend) + bny * blend;
    const nl = Math.hypot(nx, ny) || 1;
    outerRail.push([px + (nx / nl) * rOut, py + (ny / nl) * rOut]);
    if (i > 0 || bendSharp < 0.25) {
      innerRail.push([px - (nx / nl) * rIn, py - (ny / nl) * rIn]);
    }
    spinePts.push([px, py, (rOut + rIn) * 0.5, nx / nl, ny / nl]);
  }

  const closedPoly = outerRail.concat([...innerRail].reverse());
  const fillD = pointsToSmoothPath(closedPoly, true);
  const outerEdgeD = pointsToSmoothPath(outerRail, false);
  const innerEdgeD = pointsToSmoothPath(innerRail, false);

  const shadowOuter = [];
  const shadowInner = [];
  const sssPts = [];
  const hiPts = [];
  for (let i = 0; i < spinePts.length; i++) {
    const [px, py, rad, nx, ny] = spinePts[i];
    shadowOuter.push([px + nx * shadowSide * (rad * 1.55), py + ny * shadowSide * (rad * 1.55)]);
    shadowInner.push([px + nx * shadowSide * (rad * 0.24), py + ny * shadowSide * (rad * 0.24)]);
    sssPts.push([px + nx * shadowSide * (rad * 0.12), py + ny * shadowSide * (rad * 0.12), 0.75]);
    const litT = i / Math.max(1, spinePts.length - 1);
    hiPts.push([px - nx * shadowSide * (rad * 0.36), py - ny * shadowSide * (rad * 0.36), 0.35 + 0.65 * Math.sin(litT * Math.PI)]);
  }
  const shadowD = pointsToSmoothPath(shadowOuter.concat([...shadowInner].reverse()), true);

  const innerLayers = [];
  if (depthShade > 0) {
    innerLayers.push({ type: 'path', d: fillD, fill: shadowColor, alpha: depthShade });
  }
  if (blushColor && options.sssGlow !== false) {
    innerLayers.push(inkStroke({
      points: sssPts,
      size: baseRadius * 0.52,
      taperStart: 0.1,
      taperEnd: 0.1,
      fill: blushColor,
      alpha: 0.16,
    }));
  }
  innerLayers.push({ type: 'path', d: shadowD, fill: shadowColor, alpha: 0.56 + depthShade * 0.3 });

  if (bendSharp > 0.2 && shadow2Color) {
    innerLayers.push({
      type: 'ellipse',
      cx: round2(creasePt[0] + bnx * 4),
      cy: round2(creasePt[1] + bny * 4),
      rx: round2(baseRadius * 0.5),
      ry: round2(baseRadius * 0.34),
      fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, shadow2Color, 0.54], [1, shadow2Color, 0]] },
    });
  }

  if (jointBlush > 0 && blushColor) {
    const blushCx = lerp(mid[0], capApex[0], 0.55);
    const blushCy = lerp(mid[1], capApex[1], 0.55);
    innerLayers.push({
      type: 'ellipse',
      cx: round2(blushCx),
      cy: round2(blushCy),
      rx: round2(baseRadius * 0.64),
      ry: round2(baseRadius * 0.50),
      fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, blushColor, jointBlush], [0.65, blushColor, jointBlush * 0.3], [1, blushColor, 0]] },
    });
    innerLayers.push({
      type: 'ellipse',
      cx: round2(lerp(mid[0], capApex[0], 0.72)),
      cy: round2(lerp(mid[1], capApex[1], 0.72)),
      rx: round2(baseRadius * 0.22),
      ry: round2(baseRadius * 0.12),
      rotation: Math.atan2(d1y + d2y, d1x + d2x),
      fill: '#ffffff',
      alpha: 0.52 * (1 - depthShade),
    });
  }

  if (depthShade < 0.25 && options.specular !== false) {
    innerLayers.push(inkStroke({
      points: hiPts,
      size: baseRadius * 0.32,
      taperStart: 0.2,
      taperEnd: 0.2,
      fill: '#ffffff',
      alpha: 0.24 * (1 - depthShade),
    }));
  }

  if (options.band) {
    const bt = options.band.t ?? 0.45;
    const bx = lerp(start[0], mid[0], bt);
    const by = lerp(start[1], mid[1], bt);
    const bw = (options.band.width ?? 11) * 0.5;
    const rBand = baseRadius * 1.25;
    const p1 = [bx - d1x * bw + n1x * rBand, by - d1y * bw + n1y * rBand];
    const p2 = [bx + d1x * bw + n1x * rBand, by + d1y * bw + n1y * rBand];
    const p3 = [bx + d1x * bw - n1x * rBand, by + d1y * bw - n1y * rBand];
    const p4 = [bx - d1x * bw - n1x * rBand, by - d1y * bw - n1y * rBand];
    const midL = [bx - d1x * (bw * 0.75), by - d1y * (bw * 0.75)];
    const midR = [bx + d1x * (bw * 0.75), by + d1y * (bw * 0.75)];
    innerLayers.push({
      type: 'path',
      d: `M ${round2(p1[0])} ${round2(p1[1])} Q ${round2(midL[0])} ${round2(midL[1])} ${round2(p4[0])} ${round2(p4[1])} ` +
         `L ${round2(p3[0])} ${round2(p3[1])} Q ${round2(midR[0])} ${round2(midR[1])} ${round2(p2[0])} ${round2(p2[1])} Z`,
      fill: options.band.fill || '$suit',
      stroke: { color: options.band.line || '$suitLine', width: 1.3 },
    });
  }

  if (Array.isArray(options.children)) {
    for (let i = 0; i < options.children.length; i++) innerLayers.push(options.children[i]);
  }

  const accents = [];
  if (outlineWidth > 0) {
    if (!openStart && !openEnd) {
      accents.push({ type: 'path', d: fillD, fill: null, stroke: { color: lineColor, width: outlineWidth } });
    } else {
      accents.push({ type: 'path', d: outerEdgeD, fill: null, stroke: { color: lineColor, width: outlineWidth } });
      accents.push({ type: 'path', d: innerEdgeD, fill: null, stroke: { color: lineColor, width: outlineWidth * 1.06 } });
      if (!openStart) {
        accents.push({
          type: 'path',
          d: `M ${round2(outerRail[0][0])} ${round2(outerRail[0][1])} L ${round2(innerRail[0][0])} ${round2(innerRail[0][1])}`,
          fill: null,
          stroke: { color: lineColor, width: outlineWidth },
        });
      }
      if (!openEnd) {
        const lo = outerRail[outerRail.length - 1];
        const li = innerRail[innerRail.length - 1];
        accents.push({
          type: 'path',
          d: `M ${round2(lo[0])} ${round2(lo[1])} L ${round2(li[0])} ${round2(li[1])}`,
          fill: null,
          stroke: { color: lineColor, width: outlineWidth },
        });
      }
    }
  }

  if (showCrease && bendSharp > 0.22 && outlineWidth > 0) {
    const creaseLen = baseRadius * 0.52 * Math.min(1, bendSharp * 1.2);
    accents.push(inkStroke({
      points: [
        [creasePt[0], creasePt[1], 0.95],
        [creasePt[0] + bnx * creaseLen * 0.55, creasePt[1] + bny * creaseLen * 0.55, 0.72],
        [creasePt[0] + bnx * creaseLen, creasePt[1] + bny * creaseLen, 0.25],
      ],
      size: outlineWidth * 1.15,
      taperStart: 0.15,
      taperEnd: 0.45,
      fill: lineColor,
      alpha: 0.85,
    }));
  }

  return celShape({
    base: { type: 'path', d: fillD },
    fill: fillColor,
    outline: null,
    children: innerLayers,
    accents,
  });
}

/**
 * Generalized curved organic blade (hair lock, grass blade, leaf, feather, rose/sakura petal).
 * Supports `tipShape`: `'sharp' | 'round' | 'notched'`, `openRoot`, and optional center vein.
 */
export function taperBlade(options = {}) {
  const root = options.root || [0, 0];
  const tip = options.tip || [0, 60];
  const bend = Number.isFinite(options.bend) ? options.bend : 0;
  const widthRoot = Number.isFinite(options.widthRoot) ? options.widthRoot : 14;
  const widthMid = Number.isFinite(options.widthMid) ? options.widthMid : 16;
  const midT = clamp(Number.isFinite(options.midT) ? options.midT : 0.48, 0.2, 0.8);
  const tipShape = options.tipShape || 'sharp';

  const dx = tip[0] - root[0];
  const dy = tip[1] - root[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const mx = root[0] + dx * midT + nx * bend;
  const my = root[1] + dy * midT + ny * bend;

  const rHalf = widthRoot * 0.5;
  const mHalf = widthMid * 0.5;
  const rLx = root[0] + nx * rHalf;
  const rLy = root[1] + ny * rHalf;
  const rRx = root[0] - nx * rHalf;
  const rRy = root[1] - ny * rHalf;
  const mLx = mx + nx * mHalf;
  const mLy = my + ny * mHalf;
  const mRx = mx - nx * mHalf;
  const mRy = my - ny * mHalf;

  const c1Lx = rLx + dx * 0.25 + nx * (bend * 0.45);
  const c1Ly = rLy + dy * 0.25 + ny * (bend * 0.45);
  const c2Rx = rRx + dx * 0.25 + nx * (bend * 0.45);
  const c2Ry = rRy + dy * 0.25 + ny * (bend * 0.45);

  let tipSegment;
  if (tipShape === 'notched') {
    const lobeW = mHalf * 0.55;
    const notchIn = len * 0.08;
    const tipL = [tip[0] + nx * lobeW, tip[1] + ny * lobeW];
    const tipR = [tip[0] - nx * lobeW, tip[1] - ny * lobeW];
    const notch = [tip[0] - ux * notchIn, tip[1] - uy * notchIn];
    tipSegment =
      `Q ${round2(mLx + dx * 0.3)} ${round2(mLy + dy * 0.3)} ${round2(tipL[0])} ${round2(tipL[1])} ` +
      `Q ${round2(tip[0] + nx * lobeW * 0.25)} ${round2(tip[1] + ny * lobeW * 0.25)} ${round2(notch[0])} ${round2(notch[1])} ` +
      `Q ${round2(tip[0] - nx * lobeW * 0.25)} ${round2(tip[1] - ny * lobeW * 0.25)} ${round2(tipR[0])} ${round2(tipR[1])} ` +
      `Q ${round2(mRx + dx * 0.3)} ${round2(mRy + dy * 0.3)} ${round2(mRx)} ${round2(mRy)}`;
  } else if (tipShape === 'round') {
    const capW = mHalf * 0.45;
    tipSegment =
      `C ${round2(mLx + dx * 0.32)} ${round2(mLy + dy * 0.32)} ${round2(tip[0] + nx * capW)} ${round2(tip[1] + ny * capW)} ${round2(tip[0])} ${round2(tip[1])} ` +
      `C ${round2(tip[0] - nx * capW)} ${round2(tip[1] - ny * capW)} ${round2(mRx + dx * 0.32)} ${round2(mRy + dy * 0.32)} ${round2(mRx)} ${round2(mRy)}`;
  } else {
    const c2Lx = mLx + dx * 0.28 - nx * (mHalf * 0.25);
    const c2Ly = mLy + dy * 0.28 - ny * (mHalf * 0.25);
    const c1Rx = mRx + dx * 0.28 + nx * (mHalf * 0.25);
    const c1Ry = mRy + dy * 0.28 + ny * (mHalf * 0.25);
    tipSegment =
      `Q ${round2(c2Lx)} ${round2(c2Ly)} ${round2(tip[0])} ${round2(tip[1])} ` +
      `Q ${round2(c1Rx)} ${round2(c1Ry)} ${round2(mRx)} ${round2(mRy)}`;
  }

  const openEdgeD =
    `M ${round2(rLx)} ${round2(rLy)} ` +
    `Q ${round2(c1Lx)} ${round2(c1Ly)} ${round2(mLx)} ${round2(mLy)} ` +
    tipSegment + ' ' +
    `Q ${round2(c2Rx)} ${round2(c2Ry)} ${round2(rRx)} ${round2(rRy)}`;

  const fillD = openEdgeD + ' Z';
  const openRoot = options.openRoot !== false;
  const lineColor = options.outlineColor || '$line';
  const lineWidth = options.outlineWidth ?? 1.8;

  const innerChildren = [...(options.children || [])];
  if (options.vein) {
    const veinColor = typeof options.vein === 'string' ? options.vein : lineColor;
    innerChildren.push(inkStroke({
      points: [
        [root[0] + dx * 0.08, root[1] + dy * 0.08, 0.85],
        [mx, my, 0.6],
        [root[0] + dx * 0.84 + nx * (bend * 0.25), root[1] + dy * 0.84 + ny * (bend * 0.25), 0.2],
      ],
      size: Math.max(1, lineWidth * 0.75),
      taperStart: 0.15,
      taperEnd: 0.45,
      fill: veinColor,
      alpha: 0.62,
    }));
  }

  const accents = [...(options.accents || [])];
  if (options.outline !== false && openRoot && lineWidth > 0) {
    accents.push({ type: 'path', d: openEdgeD, fill: null, stroke: { color: lineColor, width: lineWidth } });
  }

  return celShape({
    base: { type: 'path', d: fillD },
    fill: options.fill || '$primary',
    outline: (options.outline === false || openRoot) ? null : { color: lineColor, width: lineWidth },
    children: innerChildren,
    accents,
    alpha: options.alpha ?? 1,
  });
}

/**
 * Generate a closed organic contour with either spiky fur tufts (`style: 'fur'`)
 * or billowy cel-shaded canopy/cloud waves (`style: 'foliage' | 'cloud'`).
 */
export function fluffContour(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const rx = Math.max(4, Number(options.rx) || 40);
  const ry = Math.max(4, Number(options.ry) || 30);
  const lobes = Math.max(4, Math.round(Number(options.lobes) || 10));
  const amplitude = Number.isFinite(options.amplitude) ? options.amplitude : 0.18;
  const style = options.style || 'foliage';
  const rng = options.rng || createRng(options.seed ?? 0x71c4a9);
  const flatBottom = Boolean(options.flatBottom);

  const nextRand = () => (typeof rng.next === 'function' ? rng.next() : 0.5);

  let d = '';
  const pts = [];
  for (let i = 0; i < lobes; i++) {
    const a0 = (i / lobes) * Math.PI * 2;
    const aMid = ((i + 0.5) / lobes) * Math.PI * 2;
    const jitter = 0.75 + nextRand() * 0.5;
    const amp = amplitude * jitter;
    const yFactor = (ang) => (flatBottom && Math.sin(ang) > 0.25 ? 0.58 : 1);

    const vx = cx + Math.cos(a0) * rx * (1 - amp * 0.35);
    const vy = cy + Math.sin(a0) * ry * (1 - amp * 0.35) * yFactor(a0);
    const px = cx + Math.cos(aMid) * rx * (1 + amp);
    const py = cy + Math.sin(aMid) * ry * (1 + amp) * yFactor(aMid);
    pts.push({ vx, vy, px, py });
  }

  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    if (i === 0) d += `M ${round2(cur.vx)} ${round2(cur.vy)}`;
    if (style === 'fur') {
      d += ` L ${round2(cur.px)} ${round2(cur.py)} L ${round2(next.vx)} ${round2(next.vy)}`;
    } else {
      // Smooth billowy convex lobe (Ghibli cel canopy / cloud)
      const c1x = lerp(cur.vx, cur.px, 0.9);
      const c1y = lerp(cur.vy, cur.px === cur.vx ? cur.py : cur.py, 0.9);
      const c2x = lerp(next.vx, cur.px, 0.9);
      const c2y = lerp(next.vy, cur.py, 0.9);
      d += ` C ${round2(c1x)} ${round2(c1y)} ${round2(c2x)} ${round2(c2y)} ${round2(next.vx)} ${round2(next.vy)}`;
    }
  }
  d += ' Z';

  return celShape({
    base: { type: 'path', d },
    fill: options.fill || '$leaf',
    outline: options.outline === false ? null : (options.outline || { color: '$line', width: 2.0 }),
    children: options.children || [],
    accents: options.accents || [],
    alpha: options.alpha ?? 1,
  });
}

/**
 * Deterministic radial or fan-shaped cluster generator (flowers, star bursts, leaf fans, manes).
 */
export function radialCluster(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const count = Math.max(1, Math.round(Number(options.count) || 5));
  const startAngle = Number.isFinite(options.startAngle) ? options.startAngle : -Math.PI * 0.5;
  const sweep = Number.isFinite(options.sweep) ? options.sweep : Math.PI * 2;
  const radius = Number.isFinite(options.radius) ? options.radius : 0;
  const jitter = Number.isFinite(options.jitter) ? options.jitter : 0;
  const rng = options.rng || createRng(options.seed ?? 0x3b81f2);
  const buildItem = options.buildItem;

  const children = [];
  if (typeof buildItem !== 'function') return { type: 'group', children };

  const denom = Math.abs(sweep) >= Math.PI * 2 - 1e-4 ? count : Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const rand = typeof rng.next === 'function' ? rng.next() : 0.5;
    const angle = startAngle + (sweep * i) / denom + (rand - 0.5) * jitter;
    const itemX = cx + Math.cos(angle) * radius;
    const itemY = cy + Math.sin(angle) * radius;
    const node = buildItem({ index: i, count, angle, x: itemX, y: itemY, rng });
    if (node) children.push(node);
  }
  return { type: 'group', children };
}
