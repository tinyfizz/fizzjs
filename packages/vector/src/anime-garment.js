// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Anime hair clumps (seamless openRoot), fan-perspective pleated skirts, and fabric tension folds.

import { celShape, inkStroke, hatchRegion } from './index.js';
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
 * Fan-perspective anime pleated skirt with alternating lit/shadow pleats,
 * waistband, cast under-waist shadow, and optional crisp bottom hem trim stripe.
 */
export function pleatedSkirt(options = {}) {
  const waistLine = Array.isArray(options.waistLine) && options.waistLine.length >= 3 ? options.waistLine : null;
  const cx = Number.isFinite(options.cx) ? options.cx : (waistLine ? waistLine[1][0] : 160);
  const waistY = Number.isFinite(options.waistY) ? options.waistY : (waistLine ? waistLine[0][1] : 185);
  const waistWidth = Number.isFinite(options.waistWidth)
    ? options.waistWidth
    : (waistLine ? Math.abs(waistLine[2][0] - waistLine[0][0]) : 54);
  const hemWidth = Number.isFinite(options.hemWidth) ? options.hemWidth : waistWidth * 1.75;
  const length = Number.isFinite(options.length) ? options.length : 56;
  const pleats = Math.max(4, Math.round(Number(options.pleats) || 7));
  const fillColor = options.fill || '$cloth';
  const shadowColor = options.shadowColor || '$clothShadow';
  const accentColor = options.accentColor || '$clothAccent';
  const lineColor = options.lineColor || '$clothLine';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.7;
  const bandHeight = Number.isFinite(options.bandHeight) ? options.bandHeight : 7;

  const wHalf = waistWidth * 0.5;
  const hHalf = hemWidth * 0.5;
  const hemY = waistY + length;
  const hemArc = length * 0.14;

  // Main skirt silhouette with pleated scalloped hem
  const topL = [cx - wHalf, waistY];
  const topR = [cx + wHalf, waistY];
  let hemPath = `M ${round2(topL[0])} ${round2(topL[1])} L ${round2(topR[0])} ${round2(topR[1])} `;
  const pleatTops = [];
  const pleatBots = [];

  for (let i = 0; i <= pleats; i++) {
    const t = i / pleats;
    const tx = lerp(cx - wHalf, cx + wHalf, t);
    const ty = waistY + Math.sin(t * Math.PI) * 3;
    const bx = lerp(cx - hHalf, cx + hHalf, t);
    const by = hemY + Math.sin(t * Math.PI) * hemArc;
    pleatTops.push([tx, ty]);
    pleatBots.push([bx, by]);
  }

  // Right edge down to rightmost hem
  hemPath += `Q ${round2(cx + lerp(wHalf, hHalf, 0.55))} ${round2(waistY + length * 0.45)} ${round2(pleatBots[pleats][0])} ${round2(pleatBots[pleats][1])} `;
  // Scalloped zigzag hem right-to-left
  for (let i = pleats - 1; i >= 0; i--) {
    const midX = (pleatBots[i + 1][0] + pleatBots[i][0]) * 0.5;
    const midY = (pleatBots[i + 1][1] + pleatBots[i][1]) * 0.5 - 3.5;
    hemPath += `L ${round2(midX)} ${round2(midY)} L ${round2(pleatBots[i][0])} ${round2(pleatBots[i][1])} `;
  }
  hemPath += `Q ${round2(cx - lerp(wHalf, hHalf, 0.55))} ${round2(waistY + length * 0.45)} ${round2(topL[0])} ${round2(topL[1])} Z`;

  const innerChildren = [];
  // Alternating shadow pleat wedges
  for (let i = 0; i < pleats; i++) {
    const pTL = pleatTops[i];
    const pTR = pleatTops[i + 1];
    const pBL = pleatBots[i];
    const pBR = pleatBots[i + 1];
    const midTopX = lerp(pTL[0], pTR[0], 0.55);
    const midTopY = lerp(pTL[1], pTR[1], 0.55);
    const midBotX = lerp(pBL[0], pBR[0], 0.55);
    const midBotY = lerp(pBL[1], pBR[1], 0.55);
    innerChildren.push({
      type: 'path',
      d: `M ${round2(midTopX)} ${round2(midTopY)} L ${round2(pTR[0])} ${round2(pTR[1])} ` +
         `L ${round2(pBR[0])} ${round2(pBR[1])} L ${round2(midBotX)} ${round2(midBotY)} Z`,
      fill: shadowColor,
      alpha: 0.68,
    });
  }

  // Crisp hem trim stripe
  if (options.stripe !== false) {
    let stripeD = '';
    for (let i = 0; i <= pleats; i++) {
      const sx = lerp(pleatTops[i][0], pleatBots[i][0], 0.84);
      const sy = lerp(pleatTops[i][1], pleatBots[i][1], 0.84);
      stripeD += (i === 0 ? `M ${round2(sx)} ${round2(sy)}` : ` L ${round2(sx)} ${round2(sy)}`);
    }
    innerChildren.push({
      type: 'path',
      d: stripeD,
      fill: null,
      stroke: { color: accentColor, width: 2.4 },
      alpha: 0.9,
    });
  }

  // Waistband shadow
  innerChildren.push({
    type: 'path',
    d: `M ${round2(topL[0] - 4)} ${round2(waistY)} L ${round2(topR[0] + 4)} ${round2(waistY)} ` +
       `L ${round2(topR[0] + 4)} ${round2(waistY + bandHeight + 4)} Q ${round2(cx)} ${round2(waistY + bandHeight + 8)} ${round2(topL[0] - 4)} ${round2(waistY + bandHeight + 4)} Z`,
    fill: shadowColor,
    alpha: 0.52,
  });

  // Pleat fold crease strokes
  const accents = [];
  for (let i = 1; i < pleats; i++) {
    accents.push(inkStroke({
      points: [
        [pleatTops[i][0], pleatTops[i][1] + bandHeight * 0.8, 0.45],
        [lerp(pleatTops[i][0], pleatBots[i][0], 0.55), lerp(pleatTops[i][1], pleatBots[i][1], 0.55), 0.95],
        [pleatBots[i][0], pleatBots[i][1] - 1, 0.7],
      ],
      size: lineWidth * 0.85,
      taperStart: 0.25,
      taperEnd: 0.2,
      fill: lineColor,
      alpha: 0.85,
    }));
  }

  const waistbandD =
    `M ${round2(topL[0] - 1)} ${round2(waistY - 2)} Q ${round2(cx)} ${round2(waistY + 2)} ${round2(topR[0] + 1)} ${round2(waistY - 2)} ` +
    `L ${round2(topR[0] + 2)} ${round2(waistY + bandHeight)} Q ${round2(cx)} ${round2(waistY + bandHeight + 3)} ${round2(topL[0] - 2)} ${round2(waistY + bandHeight)} Z`;

  return {
    type: 'group',
    children: [
      celShape({
        base: { type: 'path', d: hemPath },
        fill: fillColor,
        outline: { color: lineColor, width: lineWidth },
        children: innerChildren,
        accents,
      }),
      celShape({
        base: { type: 'path', d: waistbandD },
        fill: shadowColor,
        outline: { color: lineColor, width: lineWidth * 0.9 },
      }),
    ],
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

  children.push(inkStroke({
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
