// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Anime hair clumps (seamless openRoot), fan-perspective pleated skirts, and fabric tension folds.

import { createRng } from 'fizzjs/core';
import { celShape, inkStroke, hatchRegion, softGlow } from './index.js';
import { taperBlade } from './organic.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Curved anime hair lock/clump with seamless `openRoot: true` blending by default.
 * Supports `style: 'cel' | 'manga'` (manga adds crisp G-pen white ink sheen streaks).
 */
export function hairClump(options = {}) {
  const isManga = options.style === 'manga';
  const fill = options.fill || (isManga
    ? '$hair'
    : {
        type: 'linear',
        x0: 0,
        y0: 0,
        x1: 0.15,
        y1: 1,
        stops: [[0, '$hair'], [0.68, '$hairMid'], [1, '$hairShadow']],
      });

  const children = [...(options.children || [])];
  if (isManga && options.root && options.tip) {
    const r = options.root;
    const t = options.tip;
    const dx = t[0] - r[0];
    const dy = t[1] - r[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const bend = Number(options.bend) || 0;
    children.push(inkStroke({
      points: [
        [r[0] + dx * 0.22 + nx * bend * 0.35, r[1] + dy * 0.22 + ny * bend * 0.35, 0.3],
        [r[0] + dx * 0.45 + nx * bend * 0.72, r[1] + dy * 0.45 + ny * bend * 0.72, 1.0],
        [r[0] + dx * 0.68 + nx * bend * 0.55, r[1] + dy * 0.68 + ny * bend * 0.55, 0.25],
      ],
      size: Math.max(1.6, (options.widthMid || 16) * 0.16),
      taperStart: 0.35,
      taperEnd: 0.35,
      fill: '$hairHi',
      alpha: 0.92,
    }));
  }

  return taperBlade({
    root: options.root,
    tip: options.tip,
    bend: options.bend,
    widthRoot: options.widthRoot ?? 16,
    widthMid: options.widthMid ?? 18,
    midT: options.midT ?? 0.48,
    tipShape: 'sharp',
    openRoot: options.openRoot !== false,
    fill,
    outline: options.outline,
    outlineColor: options.outlineColor || '$hairLine',
    outlineWidth: options.outlineWidth ?? 1.9,
    children,
    accents: options.accents || [],
    alpha: options.alpha ?? 1,
  });
}

/**
 * Fan-perspective anime pleated skirt with 3D scalloped knife-pleat hem, visible dark
 * under-skirt lining shadow, alternating lit/shadow pleats, optional 3/4 tilt & asymmetric
 * flutter (`flare`), waistband, optional belt clips, and crisp bottom hem trim stripe.
 */
export function pleatedSkirt(options = {}) {
  const waistLine = Array.isArray(options.waistLine) && options.waistLine.length >= 3 ? options.waistLine : null;
  const tilt = Number.isFinite(options.tilt) ? options.tilt : 0;
  const flare = Number.isFinite(options.flare) ? Math.max(-1, Math.min(1, options.flare)) : 0;
  const cx = Number.isFinite(options.cx) ? options.cx : (waistLine ? waistLine[1][0] : 160);
  const waistY = Number.isFinite(options.waistY) ? options.waistY : (waistLine ? waistLine[0][1] : 185);
  const waistWidth = Number.isFinite(options.waistWidth)
    ? options.waistWidth
    : (waistLine ? Math.hypot(waistLine[2][0] - waistLine[0][0], waistLine[2][1] - waistLine[0][1]) : 54);
  const hemWidth = Number.isFinite(options.hemWidth) ? options.hemWidth : waistWidth * 1.75;
  const length = Number.isFinite(options.length) ? options.length : 56;
  const pleats = Math.max(4, Math.round(Number(options.pleats) || 7));
  const fillColor = options.fill || '$cloth';
  const shadowColor = options.shadowColor || '$clothShadow';
  const accentColor = options.accentColor || '$clothAccent';
  const highlightColor = options.highlightColor || null;
  const lineColor = options.lineColor || '$clothLine';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.7;
  const bandHeight = Number.isFinite(options.bandHeight) ? options.bandHeight : 7;
  const underShadow = options.underShadow !== false;
  const sheen = options.sheen !== false;
  const beltClips = Array.isArray(options.beltClips) ? options.beltClips : [];

  const wHalf = waistWidth * 0.5;
  const hHalf = hemWidth * 0.5;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  let topL;
  let topM;
  let topR;
  if (waistLine) {
    topL = [waistLine[0][0], waistLine[0][1]];
    topM = [waistLine[1][0], waistLine[1][1]];
    topR = [waistLine[2][0], waistLine[2][1]];
  } else {
    topL = [cx - wHalf * cosT, waistY - wHalf * sinT];
    topR = [cx + wHalf * cosT, waistY + wHalf * sinT];
    topM = [cx - sinT * 3, waistY + cosT * 3];
  }

  // Waist tangent (left->right) and downward normal
  const wdx = topR[0] - topL[0];
  const wdy = topR[1] - topL[1];
  const wLen = Math.hypot(wdx, wdy) || 1;
  const tx = wdx / wLen;
  const ty = wdy / wLen;
  let nx = -ty;
  let ny = tx;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  const evalWaist = (t) => {
    const omt = 1 - t;
    return [
      omt * omt * topL[0] + 2 * omt * t * topM[0] + t * t * topR[0],
      omt * omt * topL[1] + 2 * omt * t * topM[1] + t * t * topR[1],
    ];
  };

  const hemArc = length * 0.14;
  const waveDepth = Math.max(4.5, length * 0.1);
  const pleatTops = [];
  const pleatBots = [];
  const pleatValleys = [];

  for (let i = 0; i <= pleats; i++) {
    const t = i / pleats;
    const wPt = evalWaist(t);
    const centered = t - 0.5;
    // Asymmetric dynamic flare: positive lifts/flares right side, negative lifts/flares left side
    const sideFactor = flare >= 0 ? Math.pow(t, 1.45) : Math.pow(1 - t, 1.45);
    const flareAbs = Math.abs(flare);
    const extraSpread = flare * (hemWidth * 0.24) * sideFactor;
    const liftUp = flareAbs * (length * 0.28) * sideFactor;
    const fanDelta = centered * (hemWidth - waistWidth) + extraSpread;
    const dropDist = length - liftUp + Math.sin(t * Math.PI) * hemArc;
    // Blend waist normal with gravity so tilted skirts still drape naturally
    const bx = wPt[0] + tx * fanDelta + nx * (dropDist * 0.72);
    const by = wPt[1] + ty * fanDelta + ny * (dropDist * 0.72) + dropDist * 0.28;
    pleatTops.push(wPt);
    pleatBots.push([bx, by]);
  }

  for (let i = 0; i < pleats; i++) {
    const bL = pleatBots[i];
    const bR = pleatBots[i + 1];
    // Tuck valley sits slightly toward the shadow edge of each pleat and lifted upward along the pleat
    const vx = lerp(bL[0], bR[0], 0.58) - nx * waveDepth * 0.55;
    const vy = lerp(bL[1], bR[1], 0.58) - ny * waveDepth * 0.95;
    pleatValleys.push([vx, vy]);
  }

  // Side control points for organic outward drape curve
  const rightMid = [
    lerp(topR[0], pleatBots[pleats][0], 0.48) + tx * (hHalf - wHalf) * 0.08,
    lerp(topR[1], pleatBots[pleats][1], 0.48) + ty * (hHalf - wHalf) * 0.08,
  ];
  const leftMid = [
    lerp(topL[0], pleatBots[0][0], 0.48) - tx * (hHalf - wHalf) * 0.08,
    lerp(topL[1], pleatBots[0][1], 0.48) - ty * (hHalf - wHalf) * 0.08,
  ];

  // Main skirt silhouette with 3D wavy/folded scalloped hem
  let hemPath = `M ${round2(topL[0])} ${round2(topL[1])} Q ${round2(topM[0])} ${round2(topM[1])} ${round2(topR[0])} ${round2(topR[1])} `;
  hemPath += `Q ${round2(rightMid[0])} ${round2(rightMid[1])} ${round2(pleatBots[pleats][0])} ${round2(pleatBots[pleats][1])} `;
  for (let i = pleats - 1; i >= 0; i--) {
    const bR = pleatBots[i + 1];
    const bL = pleatBots[i];
    const v = pleatValleys[i];
    const lipMidX = lerp(bR[0], v[0], 0.5) + nx * 1.4;
    const lipMidY = lerp(bR[1], v[1], 0.5) + ny * 1.8;
    hemPath += `Q ${round2(lipMidX)} ${round2(lipMidY)} ${round2(v[0])} ${round2(v[1])} `;
    hemPath += `Q ${round2(lerp(v[0], bL[0], 0.52) + nx * 1.2)} ${round2(lerp(v[1], bL[1], 0.52) + ny * 2.1)} ${round2(bL[0])} ${round2(bL[1])} `;
  }
  hemPath += `Q ${round2(leftMid[0])} ${round2(leftMid[1])} ${round2(topL[0])} ${round2(topL[1])} Z`;

  const innerChildren = [];
  // Alternating shadow pleat wedges
  for (let i = 0; i < pleats; i++) {
    const pTL = pleatTops[i];
    const pTR = pleatTops[i + 1];
    const pBL = pleatBots[i];
    const pBR = pleatBots[i + 1];
    const v = pleatValleys[i];
    const midTopX = lerp(pTL[0], pTR[0], 0.52);
    const midTopY = lerp(pTL[1], pTR[1], 0.52);
    innerChildren.push({
      type: 'path',
      d: `M ${round2(midTopX)} ${round2(midTopY)} L ${round2(pTR[0])} ${round2(pTR[1])} ` +
         `L ${round2(pBR[0])} ${round2(pBR[1])} L ${round2(v[0])} ${round2(v[1])} Z`,
      fill: shadowColor,
      alpha: 0.66,
    });
    // Soft luminous ridge highlight on lit pleat faces
    if (sheen && i % 2 === 0) {
      const hTL = [lerp(pTL[0], pTR[0], 0.14), lerp(pTL[1], pTR[1], 0.14)];
      const hTR = [lerp(pTL[0], pTR[0], 0.42), lerp(pTL[1], pTR[1], 0.42)];
      const hBL = [lerp(pBL[0], pBR[0], 0.14), lerp(pBL[1], pBR[1], 0.14)];
      const hBR = [lerp(pBL[0], pBR[0], 0.42), lerp(pBL[1], pBR[1], 0.42)];
      innerChildren.push({
        type: 'path',
        d: `M ${round2(hTL[0])} ${round2(hTL[1])} L ${round2(hTR[0])} ${round2(hTR[1])} ` +
           `L ${round2(hBR[0])} ${round2(hBR[1])} L ${round2(hBL[0])} ${round2(hBL[1])} Z`,
        fill: highlightColor || '#ffffff',
        alpha: highlightColor ? 0.42 : 0.2,
      });
    }
  }

  // Crisp hem trim stripe following the 3D pleated rhythm
  if (options.stripe !== false) {
    let stripeD = '';
    for (let i = 0; i <= pleats; i++) {
      const sx = lerp(pleatTops[i][0], pleatBots[i][0], 0.84);
      const sy = lerp(pleatTops[i][1], pleatBots[i][1], 0.84);
      stripeD += (i === 0 ? `M ${round2(sx)} ${round2(sy)}` : ` L ${round2(sx)} ${round2(sy)}`);
      if (i < pleats) {
        const vx = lerp((pleatTops[i][0] + pleatTops[i + 1][0]) * 0.5, pleatValleys[i][0], 0.84);
        const vy = lerp((pleatTops[i][1] + pleatTops[i + 1][1]) * 0.5, pleatValleys[i][1], 0.84);
        stripeD += ` L ${round2(vx)} ${round2(vy)}`;
      }
    }
    innerChildren.push({
      type: 'path',
      d: stripeD,
      fill: null,
      stroke: { color: accentColor, width: 2.3, lineJoin: 'round' },
      alpha: 0.9,
    });
  }

  // Cast shadow directly beneath the waistband
  const wbCastL = [topL[0] - tx * 3 + nx * (bandHeight + 5), topL[1] - ty * 3 + ny * (bandHeight + 5)];
  const wbCastM = [topM[0] + nx * (bandHeight + 7), topM[1] + ny * (bandHeight + 7)];
  const wbCastR = [topR[0] + tx * 3 + nx * (bandHeight + 5), topR[1] + ty * 3 + ny * (bandHeight + 5)];
  innerChildren.push({
    type: 'path',
    d: `M ${round2(topL[0] - tx * 3)} ${round2(topL[1] - ty * 3)} Q ${round2(topM[0])} ${round2(topM[1])} ${round2(topR[0] + tx * 3)} ${round2(topR[1] + ty * 3)} ` +
       `L ${round2(wbCastR[0])} ${round2(wbCastR[1])} Q ${round2(wbCastM[0])} ${round2(wbCastM[1])} ${round2(wbCastL[0])} ${round2(wbCastL[1])} Z`,
    fill: shadowColor,
    alpha: 0.5,
  });

  // Pleat fold crease strokes
  const accents = [];
  for (let i = 1; i < pleats && lineWidth !== 0; i++) {
    accents.push(inkStroke({
      points: [
        [lerp(pleatTops[i][0], pleatBots[i][0], 0.14), lerp(pleatTops[i][1], pleatBots[i][1], 0.14), 0.42],
        [lerp(pleatTops[i][0], pleatBots[i][0], 0.56), lerp(pleatTops[i][1], pleatBots[i][1], 0.56), 0.95],
        [pleatBots[i][0], pleatBots[i][1] - 0.5, 0.72],
      ],
      size: lineWidth * 0.82,
      taperStart: 0.25,
      taperEnd: 0.2,
      fill: lineColor,
      alpha: 0.85,
    }));
  }

  // Dark recessed under-skirt lining peeking behind the 3D pleated scallops
  const skirtNodes = [];
  if (underShadow) {
    const uDepth = Math.max(4, waveDepth * 0.75);
    const uL = [pleatBots[0][0] + tx * 4, pleatBots[0][1] + ty * 4 - ny * 2];
    const uR = [pleatBots[pleats][0] - tx * 4, pleatBots[pleats][1] - ty * 4 - ny * 2];
    const uMid = [
      pleatBots[Math.floor(pleats / 2)][0] + nx * uDepth * 0.25,
      pleatBots[Math.floor(pleats / 2)][1] + ny * uDepth * 0.45,
    ];
    const uTopL = [lerp(topL[0], pleatBots[0][0], 0.72), lerp(topL[1], pleatBots[0][1], 0.72)];
    const uTopR = [lerp(topR[0], pleatBots[pleats][0], 0.72), lerp(topR[1], pleatBots[pleats][1], 0.72)];
    skirtNodes.push(celShape({
      base: {
        type: 'path',
        d: `M ${round2(uTopL[0])} ${round2(uTopL[1])} L ${round2(uTopR[0])} ${round2(uTopR[1])} ` +
           `L ${round2(uR[0])} ${round2(uR[1])} Q ${round2(uMid[0])} ${round2(uMid[1])} ${round2(uL[0])} ${round2(uL[1])} Z`,
      },
      fill: shadowColor,
      outline: { color: lineColor, width: lineWidth * 0.8 },
      children: [
        {
          type: 'path',
          d: `M ${round2(uTopL[0])} ${round2(uTopL[1])} L ${round2(uTopR[0])} ${round2(uTopR[1])} ` +
             `L ${round2(uR[0])} ${round2(uR[1])} Q ${round2(uMid[0])} ${round2(uMid[1])} ${round2(uL[0])} ${round2(uL[1])} Z`,
          fill: lineColor,
          alpha: 0.34,
        },
      ],
    }));
  }

  skirtNodes.push(celShape({
    base: { type: 'path', d: hemPath },
    fill: fillColor,
    outline: { color: lineColor, width: lineWidth },
    children: innerChildren,
    accents,
  }));

  // Curved 3/4 waistband following waistLine/tilt
  const wbTopL = [topL[0] - tx * 1.5 - nx * 1.5, topL[1] - ty * 1.5 - ny * 1.5];
  const wbTopM = [topM[0] - nx * 1.5, topM[1] - ny * 1.5];
  const wbTopR = [topR[0] + tx * 1.5 - nx * 1.5, topR[1] + ty * 1.5 - ny * 1.5];
  const wbBotR = [topR[0] + tx * 2.5 + nx * bandHeight, topR[1] + ty * 2.5 + ny * bandHeight];
  const wbBotM = [topM[0] + nx * (bandHeight + 1.5), topM[1] + ny * (bandHeight + 1.5)];
  const wbBotL = [topL[0] - tx * 2.5 + nx * bandHeight, topL[1] - ty * 2.5 + ny * bandHeight];
  const waistbandD =
    `M ${round2(wbTopL[0])} ${round2(wbTopL[1])} Q ${round2(wbTopM[0])} ${round2(wbTopM[1])} ${round2(wbTopR[0])} ${round2(wbTopR[1])} ` +
    `L ${round2(wbBotR[0])} ${round2(wbBotR[1])} Q ${round2(wbBotM[0])} ${round2(wbBotM[1])} ${round2(wbBotL[0])} ${round2(wbBotL[1])} Z`;

  const waistbandChildren = [];
  for (let i = 0; i < beltClips.length; i++) {
    const clip = beltClips[i];
    const ct = Number.isFinite(clip.t) ? clip.t : 0.5;
    const cw = (Number.isFinite(clip.width) ? clip.width : 14) * 0.5;
    const pt = evalWaist(ct);
    const c1 = [pt[0] - tx * cw - nx * 1, pt[1] - ty * cw - ny * 1];
    const c2 = [pt[0] + tx * cw - nx * 1, pt[1] + ty * cw - ny * 1];
    const c3 = [pt[0] + tx * cw + nx * (bandHeight + 1), pt[1] + ty * cw + ny * (bandHeight + 1)];
    const c4 = [pt[0] - tx * cw + nx * (bandHeight + 1), pt[1] - ty * cw + ny * (bandHeight + 1)];
    waistbandChildren.push({
      type: 'path',
      d: `M ${round2(c1[0])} ${round2(c1[1])} L ${round2(c2[0])} ${round2(c2[1])} L ${round2(c3[0])} ${round2(c3[1])} L ${round2(c4[0])} ${round2(c4[1])} Z`,
      fill: clip.fill || accentColor,
      stroke: { color: clip.lineColor || lineColor, width: Math.max(0.85, lineWidth * 0.78) },
    });
  }

  skirtNodes.push(celShape({
    base: { type: 'path', d: waistbandD },
    fill: options.bandFill || shadowColor,
    outline: { color: lineColor, width: lineWidth * 0.9 },
    children: waistbandChildren,
  }));

  return {
    type: 'group',
    children: skirtNodes,
  };
}

/**
 * Tension/drape fabric fold component radiating from a pinch anchor.
 * Produces cel-shaded shadow wedges + tapered ink crease lines (or manga hatching when `hatch: true`).
 */
export function clothFold(options = {}) {
  const origin = options.origin || [0, 0];
  const end = options.end || [origin[0] + 24, origin[1] + 42];
  const spread = Number.isFinite(options.spread) ? options.spread : 9;
  const shadowColor = options.shadowColor || '$clothShadow';
  const lineColor = options.lineColor || '$clothLine';
  const lineWidth = Number.isFinite(options.lineWidth) ? options.lineWidth : 1.4;
  const useHatch = Boolean(options.hatch);

  const dx = end[0] - origin[0];
  const dy = end[1] - origin[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const midX = (origin[0] + end[0]) * 0.5 + nx * (spread * 0.32);
  const midY = (origin[1] + end[1]) * 0.5 + ny * (spread * 0.32);

  const wedgeD =
    `M ${round2(origin[0])} ${round2(origin[1])} ` +
    `Q ${round2(midX + nx * spread * 0.7)} ${round2(midY + ny * spread * 0.7)} ${round2(end[0])} ${round2(end[1])} ` +
    `Q ${round2(midX - nx * spread * 0.25)} ${round2(midY - ny * spread * 0.25)} ${round2(origin[0])} ${round2(origin[1])} Z`;

  const children = [];
  if (useHatch) {
    children.push(hatchRegion({
      shape: { type: 'path', d: wedgeD },
      angle: Math.atan2(dy, dx) * (180 / Math.PI) + 55,
      gap: 3.2,
      lineWidth: 0.95,
      color: lineColor,
    }));
  } else {
    children.push({ type: 'path', d: wedgeD, fill: shadowColor, alpha: options.alpha ?? 0.62 });
  }

  if (lineWidth !== 0) children.push(inkStroke({
    points: [
      [origin[0], origin[1], 0.35],
      [midX, midY, 1.0],
      [end[0], end[1], 0.22],
    ],
    size: lineWidth,
    taperStart: 0.25,
    taperEnd: 0.4,
    fill: lineColor,
    alpha: 0.88,
  }));

  return { type: 'group', children };
}

function evalCubic(p0, p1, p2, p3, t) {
  const omt = 1 - t;
  const omt2 = omt * omt;
  const t2 = t * t;
  return [
    omt2 * omt * p0[0] + 3 * omt2 * t * p1[0] + 3 * omt * t2 * p2[0] + t2 * t * p3[0],
    omt2 * omt * p0[1] + 3 * omt2 * t * p1[1] + 3 * omt * t2 * p2[1] + t2 * t * p3[1],
  ];
}

function evalCubicTangent(p0, p1, p2, p3, t) {
  const omt = 1 - t;
  return [
    3 * omt * omt * (p1[0] - p0[0]) + 6 * omt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * omt * omt * (p1[1] - p0[1]) + 6 * omt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  ];
}

function smoothCurveThrough(pts, openStart = false) {
  if (pts.length < 2) return '';
  let d = `${openStart ? 'M' : 'L'} ${round2(pts[0][0])} ${round2(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
    const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
    d += ` Q ${round2(pts[i][0])} ${round2(pts[i][1])} ${round2(mx)} ${round2(my)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${round2(last[0])} ${round2(last[1])}`;
  return d;
}

function buildCurvedRibbon(p0, p1, p2, p3, widthRoot, widthMid, steps = 10, peakT = 0.44, smoothTip = false) {
  const left = [];
  const right = [];
  const center = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = evalCubic(p0, p1, p2, p3, t);
    const tan = evalCubicTangent(p0, p1, p2, p3, t);
    const tLen = Math.hypot(tan[0], tan[1]) || 1;
    const nx = -tan[1] / tLen;
    const ny = tan[0] / tLen;
    // Sleek anime ribbon profile: gentle expansion to peakT, then long silky taper to a crisp tip
    let halfW;
    if (t <= peakT) {
      const k = t / peakT;
      halfW = lerp(widthRoot, widthMid, Math.sin(k * Math.PI * 0.5)) * 0.5;
    } else {
      const k = (t - peakT) / (1 - peakT);
      halfW = widthMid * 0.5 * Math.pow(Math.max(0, 1 - k), 1.32);
    }
    center.push([pt[0], pt[1], nx, ny, halfW]);
    left.push([pt[0] + nx * halfW, pt[1] + ny * halfW]);
    right.push([pt[0] - nx * halfW, pt[1] - ny * halfW]);
  }
  // Include the shared tip on both sides to avoid crossing narrow strands near the end.
  if (smoothTip) {
    const fillD = `${smoothCurveThrough(left, true)} ${smoothCurveThrough(right.reverse())} Z`;
    return { fillD, center };
  }
  const tip = center[center.length - 1];
  const leftTrim = left.slice(0, -1);
  const rightRev = right.slice(0, -1).reverse();
  const fillD =
    `${smoothCurveThrough([...leftTrim, [tip[0], tip[1]]], true)} ` +
    `${smoothCurveThrough(rightRev, false)} Z`;
  const strokeD =
    `${smoothCurveThrough([...leftTrim.slice(1), [tip[0], tip[1]]], true)} ` +
    `${smoothCurveThrough(rightRev.slice(0, -1), false)}`;
  return { fillD, strokeD, center };
}

function hairDetail(options, name) {
  const amount = (value) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const variation = amount(options.variation);
  const splitTips = amount(options.splitTips);
  const flyaways = Number.isFinite(options.flyaways) ? Math.max(0, Math.min(12, Math.round(options.flyaways))) : 0;
  const rng = createRng(options.seed ?? 9).fork(name);
  return { variation, splitTips, flyaways, rng };
}

// Split each quadratic at the ink start so the open contour follows the fill exactly.
function fringeEdge(root, control, tip, t) {
  const mix = (a, b) => a.map((v, i) => lerp(v, b[i], t));
  const upper = mix(root, control);
  const lower = mix(control, tip);
  return [upper, mix(upper, lower), lower];
}

function pair(x, y) {
  return `${round2(x)} ${round2(y)}`;
}

/**
 * Composite anime bangs generator (`hime`, `side`, `parted`) built from crown-converging,
 * overlapping soft hair locks with open-top contours, optional curved cheek-framing `sideLocks`,
 * brow-showing translucency, crown parting grooves, and a curved segmented angelic halo sheen.
 */
export function hairBangs(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Number.isFinite(options.width) ? options.width : 128;
  const height = Number.isFinite(options.height) ? options.height : 84;
  const style = options.style || 'hime';
  const translucency = Number.isFinite(options.translucency) ? Math.max(0.55, Math.min(1, options.translucency)) : 0.88;
  const fill = options.fill || '$hair';
  const shadowColor = options.shadowColor || '$hairShadow';
  const halo = options.halo !== false;
  const haloColor = options.haloColor || '$hairHi';
  const lineColor = options.lineColor || '$hairLine';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 0.95;
  const sideLocks = options.sideLocks !== undefined ? Boolean(options.sideLocks) : style === 'hime';
  const sideLength = Number.isFinite(options.sideLength) ? options.sideLength : height * 0.68;
  const partX = Number.isFinite(options.partX) ? Math.max(-0.4, Math.min(0.4, options.partX)) : 0;

  const { variation, splitTips, flyaways, rng } = hairDetail(options, 'bangs');
  const hw = width * 0.5;
  const topY = -height * 0.94;
  const botY = height * 0.06;
  const crownY = (xNorm) => topY * (1 - xNorm * xNorm * 0.24);
  const children = [];

  // Fine temple strands sit behind both the main fringe and the cheek locks.
  const loose = rng.fork('temples');
  for (let i = 0; i < flyaways; i++) {
    const side = i % 2 ? 1 : -1;
    const reach = side * hw * loose.range(1.09, 1.28);
    const end = botY + (sideLocks ? sideLength : height * 0.25) * loose.range(0.3, 1.1);
    children.push(inkStroke({
      points: [
        [side * hw * 0.62, topY * 0.84, 0.1],
        [reach, topY * loose.range(0.35, 0.62), 1],
        [reach * 0.96, botY, 0.65],
        [side * hw * loose.range(0.86, 1.16), end, 0.04],
      ],
      fill: lineColor, size: width * 0.007, alpha: 0.62,
    }));
  }

  // Helper: overlapping crown-to-brow lock whose upper half stays cohesive and lower half
  // separates cleanly into soft beveled hime tips or delicately tapered feather points.
  const pushLock = (xRootL, xRootR, xTipL, xTipR, yTipL, yTipR, curveL, curveR, alpha = translucency) => {
    const rLx = hw * xRootL;
    const rRx = hw * xRootR;
    const rLy = crownY(xRootL);
    const rRy = crownY(xRootR);
    const tLx = hw * xTipL;
    const tRx = hw * xTipR;
    const midY = lerp((rLy + rRy) * 0.5, (yTipL + yTipR) * 0.5, 0.56);
    const ctrlLx = lerp(rLx, tLx, 0.46) + curveL;
    const ctrlRx = lerp(rRx, tRx, 0.46) + curveR;
    if (variation || splitTips) {
      const span = tRx - tLx;
      const drift = span * variation * rng.range(-0.23, 0.23);
      const lift = height * variation * rng.range(-0.025, 0.15) + height * variation * Math.max(0, xTipR) * 0.09;
      const slope = height * variation * rng.range(-0.06, 0.06);
      const left = tLx + drift + span * variation * 0.08;
      const right = tRx + drift - span * variation * 0.08;
      const yl = yTipL - lift + slope;
      const yr = yTipR - lift - slope;
      const sweep = hw * variation * ((xTipL - partX) * 0.14 + rng.range(-0.08, 0.08));
      const [ul, start, cl] = fringeEdge([rLx, rLy], [ctrlLx + sweep, midY], [left, yl], rng.range(0.24, 0.54));
      const [ur, end, cr] = fringeEdge([rRx, rRy], [ctrlRx + sweep, midY], [right, yr], rng.range(0.22, 0.48));
      const notch = rng.range(0.22, 0.78);
      const x = lerp(left, right, notch);
      const y = lerp(yl, yr, notch);
      const depth = Math.min(height * 0.26, span * 1.65) * splitTips * rng.range(0.36, 1);
      const hem = splitTips && Math.abs(xTipL + xTipR) > 0.6 && Math.abs(xTipL + xTipR) < 1.4
        ? `Q ${pair(x - span * 0.08, y)} ${pair(x - drift * 0.45, y - depth)} Q ${pair(x + span * 0.06, y)} ${pair(right, yr)}`
        : `Q ${pair(x, y + height * 0.025)} ${pair(right, yr)}`;
      const edge = `Q ${pair(...cl)} ${pair(left, yl)} ${hem} Q ${pair(...cr)} ${pair(...end)}`;
      children.push({
        type: 'path', fill, alpha,
        d: `M ${pair(rLx, rLy)} Q ${pair(...ul)} ${pair(...start)} ${edge} Q ${pair(...ur)} ${pair(rRx, rRy)} Z`,
      });
      if (outlineWidth > 0) {
        children.push({
          type: 'path', d: `M ${pair(...start)} ${edge}`, fill: null,
          stroke: { color: lineColor, width: outlineWidth * 0.86, lineCap: 'round', lineJoin: 'round' },
          alpha,
        });
      }
      return;
    }
    const tipMidX = (tLx + tRx) * 0.5;
    const tipMidY = (yTipL + yTipR) * 0.5 + (Math.abs(tRx - tLx) > 4 ? 1.4 : 2.2);

    const fillD =
      `M ${round2(rLx)} ${round2(rLy)} ` +
      `Q ${round2(ctrlLx)} ${round2(midY)} ${round2(tLx)} ${round2(yTipL)} ` +
      `Q ${round2(tipMidX)} ${round2(tipMidY)} ${round2(tRx)} ${round2(yTipR)} ` +
      `Q ${round2(ctrlRx)} ${round2(midY)} ${round2(rRx)} ${round2(rRy)} ` +
      `Q ${round2((rLx + rRx) * 0.5)} ${round2(Math.min(rLy, rRy) - 3)} ${round2(rLx)} ${round2(rLy)} Z`;

    // Open-top stroke: begins 54% down so upper bangs read as one lush crown, not vertical bars
    const sLx = lerp(rLx, ctrlLx, 0.62);
    const sLy = lerp(rLy, midY, 0.62);
    const sRx = lerp(rRx, ctrlRx, 0.62);
    const sRy = lerp(rRy, midY, 0.62);
    const strokeD =
      `M ${round2(sLx)} ${round2(sLy)} ` +
      `Q ${round2(lerp(ctrlLx, tLx, 0.36))} ${round2(lerp(midY, yTipL, 0.36))} ${round2(tLx)} ${round2(yTipL)} ` +
      `Q ${round2(tipMidX)} ${round2(tipMidY)} ${round2(tRx)} ${round2(yTipR)} ` +
      `Q ${round2(lerp(ctrlRx, tRx, 0.36))} ${round2(lerp(midY, yTipR, 0.36))} ${round2(sRx)} ${round2(sRy)}`;

    children.push({ type: 'path', d: fillD, fill, alpha });
    if (outlineWidth > 0) {
      children.push({
        type: 'path',
        d: strokeD,
        fill: null,
        stroke: { color: lineColor, width: outlineWidth, lineCap: 'round', lineJoin: 'round' },
        alpha: Math.min(1, alpha + 0.04),
      });
    }
  };

  // Seamless upper crown hair bridge unifying all bang roots cleanly across the forehead
  children.push({
    type: 'path',
    d: `M ${round2(-hw * 1.0)} ${round2(crownY(-0.98) + 12)} ` +
       `Q ${round2(-hw * 0.55)} ${round2(topY - 6)} ${round2(hw * partX)} ${round2(topY - 4)} ` +
       `Q ${round2(hw * 0.55)} ${round2(topY - 6)} ${round2(hw * 1.0)} ${round2(crownY(0.98) + 12)} ` +
       `L ${round2(hw * 0.94)} ${round2(-height * 0.36)} ` +
       `Q 0 ${round2(-height * 0.44)} ${round2(-hw * 0.94)} ${round2(-height * 0.36)} Z`,
    fill,
    alpha: Math.min(1, translucency + 0.08),
  });

  // Optional graceful curved cheek-framing hime side locks (hugging the cheeks, tapering organically!)
  if (sideLocks) {
    const sBotY = botY + sideLength;
    const buildSideLock = (dir) => {
      const rootOut = [dir * hw * 1.08, crownY(0.96) + 8];
      const rootIn = [dir * hw * 0.74, crownY(0.74) + 10];
      const tipMain = [dir * hw * 0.88, sBotY];
      const tipInner = [dir * hw * 0.76, sBotY - sideLength * 0.24];
      const midOut = [dir * hw * 1.18, lerp(rootOut[1], sBotY, 0.46)];
      const midIn = [dir * hw * 0.84, lerp(rootIn[1], tipInner[1], 0.5)];
      const fillD =
        `M ${round2(rootOut[0])} ${round2(rootOut[1])} ` +
        `Q ${round2(midOut[0])} ${round2(midOut[1])} ${round2(tipMain[0])} ${round2(tipMain[1])} ` +
        `Q ${round2(dir * hw * 0.85)} ${round2(sBotY - sideLength * 0.16)} ${round2(dir * hw * 0.82)} ${round2(sBotY - sideLength * 0.25)} ` +
        `Q ${round2(dir * hw * 0.79)} ${round2(sBotY - sideLength * 0.1)} ${round2(tipInner[0])} ${round2(tipInner[1])} ` +
        `Q ${round2(midIn[0])} ${round2(midIn[1])} ${round2(rootIn[0])} ${round2(rootIn[1])} Z`;
      const strokeD =
        `M ${round2(lerp(rootOut[0], midOut[0], 0.18))} ${round2(lerp(rootOut[1], midOut[1], 0.18))} ` +
        `Q ${round2(midOut[0])} ${round2(midOut[1])} ${round2(tipMain[0])} ${round2(tipMain[1])} ` +
        `Q ${round2(dir * hw * 0.85)} ${round2(sBotY - sideLength * 0.16)} ${round2(dir * hw * 0.82)} ${round2(sBotY - sideLength * 0.25)} ` +
        `Q ${round2(dir * hw * 0.79)} ${round2(sBotY - sideLength * 0.1)} ${round2(tipInner[0])} ${round2(tipInner[1])} ` +
        `Q ${round2(midIn[0])} ${round2(midIn[1])} ${round2(lerp(rootIn[0], midIn[0], 0.34))} ${round2(lerp(rootIn[1], midIn[1], 0.34))}`;
      children.push({ type: 'path', d: fillD, fill, alpha: 0.98 });
      if (outlineWidth > 0) {
        children.push({
          type: 'path',
          d: strokeD,
          fill: null,
          stroke: { color: lineColor, width: outlineWidth * 1.05, lineCap: 'round', lineJoin: 'round' },
        });
      }
      children.push({
        type: 'path',
        d: `M ${round2(dir * hw * 0.92)} ${round2(crownY(0.88) + 24)} Q ${round2(dir * hw * 1.01)} ${round2(lerp(rootOut[1], sBotY, 0.5))} ${round2(dir * hw * 0.88)} ${round2(sBotY - sideLength * 0.24)}`,
        fill: null,
        stroke: { color: lineColor, width: Math.max(0.6, outlineWidth * 0.68), lineCap: 'round' },
        alpha: 0.36,
      });
    };
    buildSideLock(-1);
    buildSideLock(1);
  }

  // Style-specific bangs: full overlapping upper canopy splitting into varied hime/feathered tips
  if (style === 'side') {
    pushLock(-0.96, -0.52, -0.84, -0.66, botY + 10, botY + 6, -5, -2);
    pushLock(-0.56, -0.1, -0.34, -0.06, botY + 1, botY - 1, 2, 4);
    pushLock(-0.14, 0.36, 0.14, 0.42, botY + 2, botY + 4, 5, 6);
    pushLock(0.32, 0.74, 0.56, 0.78, botY + 8, botY + 10, 4, 5);
    pushLock(0.7, 0.98, 0.84, 0.94, botY + 14, botY + 10, 4, 3);
  } else if (style === 'parted') {
    pushLock(-0.98, -0.52, -0.9, -0.68, botY + 14, botY + 10, -7, -3);
    pushLock(-0.56, -0.12, -0.54, -0.3, botY + 6, botY + 2, -5, -4);
    pushLock(-0.14, -0.02, -0.22, -0.14, botY - 1, botY - 3, -3, -2, translucency * 0.9);
    pushLock(0.02, 0.14, 0.14, 0.22, botY - 3, botY - 1, 2, 3, translucency * 0.9);
    pushLock(0.12, 0.56, 0.3, 0.54, botY + 2, botY + 6, 4, 5);
    pushLock(0.52, 0.98, 0.68, 0.9, botY + 10, botY + 14, 3, 7);
  } else {
    // 'hime': authentic anime blunt-yet-feathered bangs — fuller locks with soft beveled ends & narrow V-notches!
    pushLock(-0.94, -0.62, -0.88, -0.68, botY + 4, botY + 1, -4, -1);
    pushLock(-0.66, -0.34, -0.62, -0.38, botY - 1, botY + 1, -2, 0);
    pushLock(-0.36, -0.06, -0.31, -0.1, botY + 2, botY + 0, -1, 1);
    pushLock(-0.08, 0.24, -0.03, 0.2, botY + 1, botY + 2, -0.5, 1);
    pushLock(0.22, 0.54, 0.26, 0.5, botY - 1, botY + 1, 0.5, 2);
    pushLock(0.52, 0.88, 0.56, 0.84, botY + 1, botY + 4, 1, 3.5);
  }

  // Delicate thin wispy strands tucked neatly into the narrow V-gaps between locks
  const wispSpecs = style === 'parted'
    ? [[-0.58, -4, 10], [-0.14, -3, 2], [0.14, 3, 2], [0.58, 4, 10]]
    : [[-0.65, -2.5, 6], [-0.07, 1.5, 5], [0.52, 2.5, 6]];
  for (let i = 0; i < wispSpecs.length; i++) {
    const [wxNorm, bend, extraY] = wispSpecs[i];
    const wx = hw * wxNorm;
    if (variation) {
      const x = wx + bend * variation;
      children.push(inkStroke({
        points: [
          [wx, crownY(wxNorm) * 0.68, 0.05],
          [x, -height * 0.3, 1],
          [wx - bend * variation, botY + extraY - height * variation * rng.range(0.06, 0.18), 0.04],
        ],
        fill: lineColor, size: width * 0.008, alpha: 0.62,
      }));
      continue;
    }
    children.push(hairClump({
      root: [round2(wx), round2(crownY(wxNorm) + 18)],
      tip: [round2(wx + (bend > 0 ? -1.5 : 1.5)), round2(botY + extraY)],
      bend,
      widthRoot: Math.max(3.6, width * 0.044),
      widthMid: Math.max(2.2, width * 0.026),
      fill,
      outlineColor: lineColor,
      outlineWidth: Math.max(0.55, outlineWidth * 0.72),
      alpha: Math.min(1, translucency + 0.04),
    }));
  }

  // Ultra-delicate radial crown parting grooves giving soft spherical volume
  const partOriginX = hw * partX * 0.45;
  const partOriginY = topY * 0.94;
  const grooveTargets = [-0.62, -0.28, 0.04, 0.34, 0.64];
  for (let i = 0; i < grooveTargets.length; i++) {
    const tx = hw * grooveTargets[i];
    if (variation) {
      const dx = tx - partOriginX;
      children.push(inkStroke({
        points: [
          [partOriginX + dx * 0.12, partOriginY, 0.04],
          [partOriginX + dx * 0.72, partOriginY + height * 0.115, 1],
          [tx, -height * rng.range(0.36, 0.58), 0.04],
        ],
        size: width * 0.011, fill: lineColor, alpha: 0.34,
      }));
      continue;
    }
    const ty = -height * 0.44 + Math.abs(grooveTargets[i]) * 8;
    children.push({
      type: 'path',
      d: `M ${round2(partOriginX)} ${round2(partOriginY)} Q ${round2(lerp(partOriginX, tx, 0.55))} ${round2(lerp(partOriginY, ty, 0.32))} ${round2(tx)} ${round2(ty)}`,
      fill: null,
      stroke: { color: lineColor, width: Math.max(0.55, outlineWidth * 0.65), lineCap: 'round' },
      alpha: 0.28,
    });
  }

  children.push(softGlow({
    cx: round2(partOriginX),
    cy: round2(topY * 0.82),
    rx: round2(hw * 0.65),
    ry: round2(height * 0.16),
    color: shadowColor,
    alpha: 0.16,
  }));

  // Curved, segmented anime angelic halo highlight (subtle, glossy, crown-hugging!)
  if (halo) {
    const hy = -height * 0.46;
    children.push(
      softGlow({ cx: round2(-hw * 0.42), cy: round2(hy + 6), rx: round2(hw * 0.34), ry: round2(height * 0.12), color: haloColor, alpha: 0.26, rotation: -0.18 }),
      softGlow({ cx: 0, cy: round2(hy), rx: round2(hw * 0.38), ry: round2(height * 0.13), color: haloColor, alpha: 0.3 }),
      softGlow({ cx: round2(hw * 0.42), cy: round2(hy + 6), rx: round2(hw * 0.34), ry: round2(height * 0.12), color: haloColor, alpha: 0.26, rotation: 0.18 }),
    );
    const segs = [
      [-0.76, -0.5, 9, 4],
      [-0.44, -0.18, 3, -1],
      [-0.12, 0.16, -2, -2],
      [0.22, 0.48, -1, 3],
      [0.54, 0.78, 4, 9],
    ];
    for (let i = 0; i < segs.length; i++) {
      const [x0n, x1n, dy0, dy1] = segs[i];
      const x0 = hw * x0n;
      const x1 = hw * x1n;
      const xm = (x0 + x1) * 0.5;
      const y0 = hy + dy0;
      const y1 = hy + dy1;
      const ym = (y0 + y1) * 0.5 - 3.5;
      children.push({
        type: 'path',
        d: `M ${round2(x0)} ${round2(y0)} Q ${round2(xm)} ${round2(ym - 3)} ${round2(x1)} ${round2(y1)} ` +
           `Q ${round2(xm)} ${round2(ym + 4.5)} ${round2(x0)} ${round2(y0)} Z`,
        fill: haloColor,
        alpha: 0.48,
      });
    }
    const streakXs = [-0.52, -0.22, 0.06, 0.34, 0.58];
    for (let i = 0; i < streakXs.length; i++) {
      const xn = streakXs[i];
      const sx = hw * xn;
      const curveShift = xn * 4;
      children.push(inkStroke({
        points: [
          [round2(sx - curveShift * 0.5), round2(topY * 0.74 + Math.abs(xn) * 10), 0.35],
          [round2(sx), round2(hy + Math.abs(xn) * 9), 1.0],
          [round2(sx + curveShift * 0.35), round2(botY - 14), 0.2],
        ],
        size: 1.85,
        fill: haloColor,
        alpha: 0.48,
      }));
    }
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children,
  };
}

/**
 * Billowing multi-lobe cubic-Bezier S-curve long hair sheet (back hair / twin-tail / cape hair)
 * with sleek shoulder drape, gracefully curling tips (`curl`), internal strand contour lines,
 * delicate flying outer wisps (`wisps`), and silky `inkStroke` gloss ribbons.
 */
export function hairFlow(options = {}) {
  const root = options.root || [0, 0];
  const tip = options.tip || [root[0] - 120, root[1] + 240];
  const bend = Number.isFinite(options.bend) ? options.bend : -45;
  const curl = Number.isFinite(options.curl) ? Math.max(-1, Math.min(1, options.curl)) : 0.42;
  const width = Number.isFinite(options.width) ? options.width : 84;
  const lobes = Math.max(2, Math.min(6, Math.round(Number(options.lobes) || 4)));
  const fill = options.fill || '$hairBack';
  const shadowColor = options.shadowColor || '$hairShadow';
  const lineColor = options.lineColor || '$hairLine';
  const highlightColor = options.highlightColor || '$hairHi';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.05;
  const sheen = options.sheen !== false;
  const wisps = options.wisps !== false;

  const dx = tip[0] - root[0];
  const dy = tip[1] - root[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const dir = bend >= 0 ? 1 : -1;

  const { variation, splitTips, flyaways, rng } = hairDetail(options, 'flow');

  // Sleek anime cascade curve: hugs the shoulder smoothly near p1, sweeps gracefully at mid-length,
  // and curls inward/downward at the tapered tips without ballooning above the root!
  const makeRibbonPts = (offsetRatio, lenMul, bendMul, curlMul) => {
    const offset = offsetRatio * width * 0.56;
    const sx = root[0] + nx * (offset * 0.18);
    const sy = root[1] + ny * (offset * 0.18);
    const b = bend * bendMul;
    const c = curl * curlMul;
    const ex = root[0] + dx * lenMul + nx * (offset * 0.85 - b * c * 0.52);
    const ey = root[1] + dy * lenMul + ny * (offset * 0.85 - b * c * 0.52);
    const p1 = [
      lerp(sx, ex, 0.34) + nx * (b * 0.42 + offset * 0.28),
      lerp(sy, ey, 0.34) + ny * (b * 0.42 + offset * 0.28),
    ];
    const p2 = [
      lerp(sx, ex, 0.72) + nx * (b * (0.68 - c * 0.88) + offset * 0.62),
      lerp(sy, ey, 0.72) + ny * (b * (0.68 - c * 0.88) + offset * 0.62),
    ];
    // Sweep the middle outward while keeping the root and curled end anchored.
    const arc = variation * (b * 0.8 + offset * 0.34);
    p2[0] += nx * arc;
    p2[1] += ny * arc;
    return [[sx, sy], p1, p2, [ex, ey]];
  };

  const resultChildren = [];
  const loose = rng.fork('flyaways');
  for (let i = 0; i < flyaways; i++) {
    const side = i % 2 ? 1 : -1;
    const points = makeRibbonPts(side * loose.range(0.75, 1.24), loose.range(0.73, 1.08), loose.range(0.7, 1.35), loose.range(0.8, 1.6));
    const strand = buildCurvedRibbon(...points, 0, width * loose.range(0.008, 0.019), 22, 0.44, true);
    resultChildren.push({ type: 'path', d: strand.fillD, fill: lineColor, alpha: 0.65 });
  }

  const smoothTip = variation > 0;
  const forks = rng.fork('tips');

  // 1. Sleek shaded backdrop hair sheet (fills gaps between locks without puffing out at shoulders)
  const [bp0, bp1, bp2, bp3] = makeRibbonPts(0, 0.86, 0.78, 0.65);
  const backRibbon = buildCurvedRibbon(bp0, bp1, bp2, bp3, width * 0.38, width * 0.64, 12, 0.48, smoothTip);
  resultChildren.push(celShape({
    base: { type: 'path', d: backRibbon.fillD },
    fill,
    outline: outlineWidth > 0 ? { color: lineColor, width: outlineWidth * 0.82 } : null,
    children: [
      { type: 'path', d: backRibbon.fillD, fill: shadowColor, alpha: 0.22 },
    ],
  }));

  // 2. Overlapping primary cubic-Bezier S-curve hair ribbons
  for (let i = 0; i < lobes; i++) {
    const t = lobes === 1 ? 0.5 : i / (lobes - 1);
    const offsetRatio = t - 0.5;
    const spread = variation * rng.range(-1, 1);
    const lenMul = 0.84 + Math.sin((t * 0.85 + 0.12) * Math.PI) * 0.22 + (i % 2 === 0 ? 0.04 : -0.02) + spread * 0.1;
    const bendMul = 0.78 + t * 0.38 + spread * 0.24;
    const curlMul = 0.88 + (1 - Math.abs(offsetRatio) * 0.45) * 0.3 + variation * rng.range(-0.4, 0.4);
    const [p0, p1, p2, p3] = makeRibbonPts(offsetRatio, lenMul, bendMul, curlMul);
    const wRoot = width * (0.22 - Math.abs(offsetRatio) * 0.05);
    const wMid = width * (0.36 - Math.abs(offsetRatio) * 0.08);
    const ribbon = buildCurvedRibbon(p0, p1, p2, p3, wRoot, wMid, 12, 0.46, smoothTip);

    if (splitTips) {
      // Branch along the local normal so angled and mirrored tails curl with their parent.
      const side = i % 2 ? 1 : -1;
      const offset = side * width * splitTips * forks.range(0.09, 0.2);
      const branch = [6, 8, 10, 11].map((index, j) => {
        const [x, y, normalX, normalY] = ribbon.center[index];
        const distance = offset * [0, 0.42, 1.24, 1][j];
        return [x + normalX * distance, y + normalY * distance];
      });
      const fork = buildCurvedRibbon(...branch, 0, wMid * 0.24 * splitTips, 12, 0.44, true);
      resultChildren.push({
        type: 'path', d: fork.fillD, fill,
        stroke: outlineWidth > 0 ? { color: lineColor, width: outlineWidth * 0.64 * splitTips, lineJoin: 'round' } : undefined,
      });
    }

    const innerNodes = [];
    const strandPts = ribbon.center.slice(2, -1).map((c) => [c[0] + c[2] * c[4] * 0.14, c[1] + c[3] * c[4] * 0.14]);
    innerNodes.push({
      type: 'path',
      d: smoothCurveThrough(strandPts, true),
      fill: null,
      stroke: { color: lineColor, width: Math.max(0.62, outlineWidth * 0.65), lineCap: 'round' },
      alpha: 0.44,
    });

    if (sheen && i < Math.max(2, lobes - 1)) {
      const cA = ribbon.center[3];
      const cB = ribbon.center[6];
      const cC = ribbon.center[9];
      innerNodes.push(inkStroke({
        points: [
          [round2(cA[0] + cA[2] * dir * cA[4] * 0.28), round2(cA[1] + cA[3] * dir * cA[4] * 0.28), 0.35],
          [round2(cB[0] + cB[2] * dir * cB[4] * 0.34), round2(cB[1] + cB[3] * dir * cB[4] * 0.34), 1.15],
          [round2(cC[0] + cC[2] * dir * cC[4] * 0.2), round2(cC[1] + cC[3] * dir * cC[4] * 0.2), 0.2],
        ],
        size: Math.max(2.4, width * 0.036),
        fill: highlightColor,
        alpha: 0.44,
      }));
    }

    resultChildren.push(celShape({
      base: { type: 'path', d: ribbon.fillD },
      fill,
      outline: outlineWidth > 0 ? { color: lineColor, width: outlineWidth } : null,
      children: innerNodes,
    }));
  }

  // 3. Delicate slender outer flyaway wisps curling gracefully at the tips
  if (wisps) {
    const wispConfigs = [
      [-0.68, 0.98, 1.15, 1.3],
      [0.66, 0.88, 1.05, 1.2],
    ];
    for (let i = 0; i < wispConfigs.length; i++) {
      const [offR, lMul, bMul, cMul] = wispConfigs[i];
      const [wp0, wp1, wp2, wp3] = makeRibbonPts(offR, lMul, bMul, cMul);
      const wRibbon = buildCurvedRibbon(wp0, wp1, wp2, wp3, width * 0.07, width * 0.12, 12, 0.45, smoothTip);
      resultChildren.push(celShape({
        base: { type: 'path', d: wRibbon.fillD },
        fill,
        outline: outlineWidth > 0 ? { color: lineColor, width: Math.max(0.7, outlineWidth * 0.78) } : null,
      }));
    }
  }

  return {
    type: 'group',
    children: resultChildren,
  };
}

/**
 * Expressive curved anime cowlick (`ahoge`) springing from the hair crown.
 */
export function hairAhoge(options = {}) {
  const root = options.root || [0, 0];
  const height = Number.isFinite(options.height) ? options.height : 34;
  const curl = Number.isFinite(options.curl) ? options.curl : 22;
  const width = Number.isFinite(options.width) ? options.width : 8;
  const fill = options.fill || '$hair';
  const lineColor = options.lineColor || '$hairLine';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.1;

  const rx = root[0];
  const ry = root[1];
  const dir = curl >= 0 ? 1 : -1;
  const tipX = rx + curl;
  const tipY = ry - height * 0.55;
  const d =
    `M ${round2(rx - width * 0.4)} ${round2(ry)} ` +
    `C ${round2(rx - dir * width * 0.6)} ${round2(ry - height * 0.92)} ${round2(rx + curl * 0.75)} ${round2(ry - height * 1.15)} ${round2(tipX)} ${round2(tipY)} ` +
    `C ${round2(rx + curl * 0.52)} ${round2(ry - height * 0.78)} ${round2(rx + width * 0.45)} ${round2(ry - height * 0.46)} ${round2(rx + width * 0.45)} ${round2(ry)} Z`;

  return celShape({
    base: { type: 'path', d },
    fill,
    outline: { color: lineColor, width: outlineWidth },
  });
}
