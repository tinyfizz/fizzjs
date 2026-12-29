// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Anatomical anime torso (bustForm + hipPelvisForm), IK limbs, 6 vector hand templates, and anime foot.

import { celShape, inkStroke } from './index.js';
import { spineEnvelope, solveTwoBoneIK } from './organic.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

function clamp(value, minVal, maxVal) {
  return value < minVal ? minVal : value > maxVal ? maxVal : value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const ANIME_LIMB_PROFILES = {
  leg: {
    upperOuter: [[0.0, 1.06], [0.24, 1.12], [0.58, 0.98], [0.86, 0.78], [1.0, 0.72]],
    upperInner: [[0.0, 1.18], [0.26, 1.16], [0.58, 0.94], [0.86, 0.66], [1.0, 0.52]],
    lowerOuter: [[0.0, 0.70], [0.18, 0.58], [0.46, 0.48], [0.78, 0.36], [1.0, 0.33]],
    lowerInner: [[0.0, 0.54], [0.24, 0.80], [0.45, 0.76], [0.76, 0.40], [1.0, 0.32]],
    fatUpper: [[0.0, 0.95], [0.28, 1.0], [0.65, 0.68], [1.0, 0.18]],
    fatLower: [[0.0, 0.16], [0.32, 0.68], [0.78, 0.14], [1.0, 0.04]],
  },
  arm: {
    upperOuter: [[0.0, 1.06], [0.20, 0.98], [0.56, 0.84], [0.88, 0.76], [1.0, 0.74]],
    upperInner: [[0.0, 0.96], [0.24, 0.88], [0.58, 0.78], [0.90, 0.66], [1.0, 0.60]],
    lowerOuter: [[0.0, 0.74], [0.24, 0.80], [0.54, 0.64], [0.84, 0.48], [1.0, 0.44]],
    lowerInner: [[0.0, 0.60], [0.26, 0.72], [0.58, 0.56], [0.86, 0.45], [1.0, 0.42]],
    fatUpper: [[0.0, 0.72], [0.35, 1.0], [0.78, 0.42], [1.0, 0.15]],
    fatLower: [[0.0, 0.16], [0.30, 0.56], [0.80, 0.12], [1.0, 0.04]],
  },
};

function applyMuscleToProfile(baseProfile, muscle) {
  if (muscle <= 0.01) return baseProfile;
  const boost = (stops, peakAt, amount) => stops.map(([t, val]) => {
    const bell = Math.exp(-Math.pow((t - peakAt) / 0.25, 2));
    return [t, round2(val * (1 + muscle * amount * bell))];
  });
  return {
    upperOuter: boost(baseProfile.upperOuter, 0.28, 0.22),
    upperInner: boost(baseProfile.upperInner, 0.34, 0.16),
    lowerOuter: boost(baseProfile.lowerOuter, 0.26, 0.16),
    lowerInner: boost(baseProfile.lowerInner, 0.34, 0.22),
  };
}

/**
 * Natural anatomical bust form with teardrop gravity curve (never rigid circles),
 * collarbone transition, under-bust shadow & warm pink SSS glow, and 3/4 yaw perspective.
 * Returns a valid Layer 1 `group` node with `.anchors` (`neckline`, `underBustLine`, `cleavage`).
 */
export function bustForm(options = {}) {
  const rig = options.rig || null;
  const cx = Number.isFinite(options.cx) ? options.cx : (rig ? rig.joints.chest[0] : 160);
  const cy = Number.isFinite(options.cy) ? options.cy : (rig ? rig.joints.chest[1] : 145);
  const chestWidth = Number.isFinite(options.chestWidth) ? options.chestWidth : (rig ? rig.radii.chestWidth : 64);
  const size = clamp(Number.isFinite(options.size) ? options.size : (rig ? rig.params.bust.size : 0.65), 0, 1.3);
  const lift = clamp(Number.isFinite(options.lift) ? options.lift : (rig ? rig.params.bust.lift : 0.4), -0.5, 1);
  const yaw = clamp(Number.isFinite(options.yaw) ? options.yaw : (rig ? rig.params.yaw : 0), -0.6, 0.6);
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.5;
  const lineColor = options.lineColor || '$skinLine';
  const fillColor = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const shadow2Color = options.shadow2Color || '$skinShadow2';
  const blushColor = options.blushColor || '$blush';
  const showCollarbone = options.showCollarbone !== false;

  const children = [];
  const halfChest = chestWidth * 0.5;
  const clavY = cy - chestWidth * 0.42;

  if (showCollarbone) {
    // Clavicle lines & sternocleidomastoid (SCM) soft neck transition
    const clavShift = yaw * halfChest * 0.25;
    for (const side of [-1, 1]) {
      const sideScale = side * yaw > 0 ? (1 - Math.abs(yaw) * 0.3) : (1 + Math.abs(yaw) * 0.08);
      const innerX = cx + clavShift + side * chestWidth * 0.08;
      const outerX = cx + clavShift + side * halfChest * 0.72 * sideScale;
      children.push(
        {
          type: 'ellipse',
          cx: round2((innerX + outerX) * 0.5),
          cy: round2(clavY + 2.5),
          rx: round2(Math.abs(outerX - innerX) * 0.45),
          ry: round2(Math.max(1.8, chestWidth * 0.045)),
          rotation: side * -0.12,
          fill: shadowColor,
          alpha: 0.52,
        },
        inkStroke({
          points: [
            [innerX, clavY + 3.2, 0.45],
            [(innerX + outerX) * 0.5, clavY + 1.0, 0.95],
            [outerX, clavY - 1.5, 0.35],
          ],
          size: lineWidth * 0.95,
          taperStart: 0.35,
          taperEnd: 0.35,
          fill: lineColor,
          alpha: 0.74,
        }),
      );
    }
  }

  // Bust volume teardrops (skipped when size is near zero, e.g., masculine manga preset)
  const dropY = (1 - lift) * chestWidth * 0.12;
  const underY = cy + chestWidth * (0.18 + size * 0.16) + dropY * 0.5;
  const cleavageX = cx + yaw * halfChest * 0.28;

  if (size > 0.18) {
    const vol = size * chestWidth * 0.30;
    const drawOrder = yaw >= 0 ? [1, -1] : [-1, 1]; // draw far side first, near side in front
    for (const side of drawOrder) {
      const isFar = side * yaw > 0;
      const persp = isFar ? (1 - Math.abs(yaw) * 0.32) : (1 + Math.abs(yaw) * 0.08);
      const bRx = (halfChest * 0.44 + vol * 0.36) * persp;
      const bRy = (halfChest * 0.34 + vol * 0.44) * (1 - lift * 0.08);
      const bCx = cleavageX + side * (bRx * 0.88);
      const bCy = cy + dropY * 0.45;

      // Natural teardrop contour: gentle slope from upper chest -> full lower curve -> tucked under-bust
      const topX = bCx - side * bRx * 0.22;
      const topY = bCy - bRy * 1.05;
      const outerX = bCx + side * bRx * 1.05;
      const outerY = bCy + bRy * 0.15;
      const botX = bCx + side * bRx * 0.08;
      const botY = bCy + bRy * 1.02;
      const innerX = cleavageX + side * Math.max(1.2, chestWidth * 0.04);
      const innerY = bCy + bRy * 0.24;

      const cupD =
        `M ${round2(topX)} ${round2(topY)} ` +
        `C ${round2(bCx + side * bRx * 0.65)} ${round2(topY + bRy * 0.35)} ${round2(outerX)} ${round2(bCy - bRy * 0.25)} ${round2(outerX)} ${round2(outerY)} ` +
        `C ${round2(outerX)} ${round2(bCy + bRy * 0.88)} ${round2(bCx + side * bRx * 0.55)} ${round2(botY)} ${round2(botX)} ${round2(botY)} ` +
        `C ${round2(bCx - side * bRx * 0.55)} ${round2(botY)} ${round2(innerX)} ${round2(bCy + bRy * 0.65)} ${round2(innerX)} ${round2(innerY)} ` +
        `Q ${round2(bCx - side * bRx * 0.52)} ${round2(bCy - bRy * 0.45)} ${round2(topX)} ${round2(topY)} Z`;

      // Under-bust cast shadow on ribcage beneath teardrop
      children.push({
        type: 'ellipse',
        cx: round2(botX),
        cy: round2(botY + bRy * 0.18),
        rx: round2(bRx * 0.84),
        ry: round2(bRy * 0.28),
        fill: shadowColor,
        alpha: 0.62,
      });

      // Cup volume celShape with warm SSS glow + lower shadow + upper specular sheen
      children.push(celShape({
        base: { type: 'path', d: cupD },
        fill: fillColor,
        outline: null,
        children: [
          {
            type: 'ellipse',
            cx: round2(bCx + side * bRx * 0.12),
            cy: round2(bCy + bRy * 0.58),
            rx: round2(bRx * 1.1),
            ry: round2(bRy * 0.62),
            fill: shadowColor,
            alpha: 0.68,
          },
          {
            type: 'ellipse',
            cx: round2(bCx),
            cy: round2(bCy + bRy * 0.32),
            rx: round2(bRx * 0.85),
            ry: round2(bRy * 0.38),
            fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, blushColor, 0.24], [1, blushColor, 0]] },
          },
          {
            type: 'ellipse',
            cx: round2(bCx - side * bRx * 0.14),
            cy: round2(bCy - bRy * 0.22),
            rx: round2(bRx * 0.42),
            ry: round2(bRy * 0.20),
            rotation: side * 0.24,
            fill: '#ffffff',
            alpha: 0.46,
          },
        ],
        accents: [
          // Soft tapered lower & inner teardrop arc (never a closed harsh circle!)
          inkStroke({
            points: [
              [outerX - side * bRx * 0.08, bCy + bRy * 0.35, 0.45],
              [botX, botY, 1.05],
              [innerX + side * bRx * 0.06, bCy + bRy * 0.58, 0.82],
              [innerX, innerY - bRy * 0.24, 0.32],
            ],
            size: lineWidth * 1.05,
            taperStart: 0.3,
            taperEnd: 0.38,
            fill: lineColor,
            alpha: 0.85,
          }),
        ],
      }));
    }

    // Subtle cleavage occlusion shadow when bust size is moderate to full
    if (size >= 0.45) {
      children.push(inkStroke({
        points: [
          [cleavageX, cy - chestWidth * 0.04, 0.35],
          [cleavageX + yaw * 1.5, cy + chestWidth * 0.14, 0.95],
          [cleavageX, cy + chestWidth * 0.24, 0.35],
        ],
        size: lineWidth * 0.9,
        taperStart: 0.3,
        taperEnd: 0.3,
        fill: shadow2Color,
        alpha: 0.72,
      }));
    }
  }

  return {
    type: 'group',
    children,
    anchors: {
      neckline: [
        [round2(cx - halfChest * 0.72), round2(clavY + 6)],
        [round2(cleavageX), round2(cy - chestWidth * 0.14)],
        [round2(cx + halfChest * 0.72), round2(clavY + 6)],
      ],
      underBustLine: [
        [round2(cx - halfChest * 0.86), round2(underY)],
        [round2(cleavageX), round2(underY + 3)],
        [round2(cx + halfChest * 0.86), round2(underY)],
      ],
      cleavage: [round2(cleavageX), round2(cy + chestWidth * 0.08)],
    },
  };
}

/**
 * Anatomical waist-to-pelvis form supporting `standing` S-curve, `seated` thigh/glute flare,
 * and `side34` perspective. Exposes hip anchors & thigh tangent widths for G1 `animeLimb` join.
 */
export function hipPelvisForm(options = {}) {
  const rig = options.rig || null;
  const waistPt = options.waist || (rig ? rig.joints.waist : [160, 185]);
  const pelvisPt = options.pelvis || (rig ? rig.joints.pelvis : [160, 224]);
  const waistWidth = Number.isFinite(options.waistWidth) ? options.waistWidth : (rig ? rig.radii.waistWidth : 44);
  const hipWidth = Number.isFinite(options.hipWidth) ? options.hipWidth : (rig ? rig.radii.hipWidth : 74);
  const posture = options.posture || (rig ? rig.params.hips.posture : 'standing');
  const weight = clamp(Number.isFinite(options.weight) ? options.weight : (rig ? rig.params.weight : 0), -1, 1);
  const fillColor = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const blushColor = options.blushColor || '$blush';
  const lineColor = options.lineColor || '$skinLine';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.6;

  const wx = waistPt[0];
  const wy = waistPt[1];
  const px = pelvisPt[0];
  const py = pelvisPt[1];
  const spanY = Math.max(16, py - wy);
  const wHalf = waistWidth * 0.5;
  const hHalf = hipWidth * 0.5 * (posture === 'seated' ? 1.08 : 1.0);
  const curveDrop = spanY * (posture === 'seated' ? 0.52 : 0.42);
  const crotchY = py + spanY * (posture === 'seated' ? 0.34 : 0.40);

  const wL = [wx - wHalf, wy];
  const wR = [wx + wHalf, wy];
  const hL = [px - hHalf, py];
  const hR = [px + hHalf, py];
  const lowL = [px - hHalf * (posture === 'seated' ? 0.96 : 0.88), crotchY];
  const lowR = [px + hHalf * (posture === 'seated' ? 0.96 : 0.88), crotchY];

  const pelvisD =
    `M ${round2(wL[0])} ${round2(wL[1])} ` +
    `L ${round2(wR[0])} ${round2(wR[1])} ` +
    `C ${round2(wR[0] + (hHalf - wHalf) * 0.35)} ${round2(wy + curveDrop)} ${round2(hR[0] + hHalf * 0.08)} ${round2(py - spanY * 0.16)} ${round2(hR[0])} ${round2(hR[1])} ` +
    `Q ${round2(hR[0] + hHalf * 0.04)} ${round2(py + spanY * 0.24)} ${round2(lowR[0])} ${round2(lowR[1])} ` +
    `Q ${round2(px)} ${round2(crotchY + spanY * 0.12)} ${round2(lowL[0])} ${round2(lowL[1])} ` +
    `Q ${round2(hL[0] - hHalf * 0.04)} ${round2(py + spanY * 0.24)} ${round2(hL[0])} ${round2(hL[1])} ` +
    `C ${round2(hL[0] - hHalf * 0.08)} ${round2(py - spanY * 0.16)} ${round2(wL[0] - (hHalf - wHalf) * 0.35)} ${round2(wy + curveDrop)} ${round2(wL[0])} ${round2(wL[1])} Z`;

  const sideEdgesD =
    `M ${round2(wR[0])} ${round2(wR[1])} ` +
    `C ${round2(wR[0] + (hHalf - wHalf) * 0.35)} ${round2(wy + curveDrop)} ${round2(hR[0] + hHalf * 0.08)} ${round2(py - spanY * 0.16)} ${round2(hR[0])} ${round2(hR[1])} ` +
    `Q ${round2(hR[0] + hHalf * 0.04)} ${round2(py + spanY * 0.24)} ${round2(lowR[0])} ${round2(lowR[1])} ` +
    `M ${round2(wL[0])} ${round2(wL[1])} ` +
    `C ${round2(wL[0] - (hHalf - wHalf) * 0.35)} ${round2(wy + curveDrop)} ${round2(hL[0] - hHalf * 0.08)} ${round2(py - spanY * 0.16)} ${round2(hL[0])} ${round2(hL[1])} ` +
    `Q ${round2(hL[0] - hHalf * 0.04)} ${round2(py + spanY * 0.24)} ${round2(lowL[0])} ${round2(lowL[1])}`;

  const navelY = wy + spanY * (0.34 + weight * 0.04);
  const children = [
    celShape({
      base: { type: 'path', d: pelvisD },
      fill: fillColor,
      outline: null,
      children: [
        // Right flank cylindrical shadow
        {
          type: 'path',
          d: `M ${round2(wx + wHalf * 0.32)} ${round2(wy)} L ${round2(wR[0] + 10)} ${round2(wy)} ` +
             `L ${round2(hR[0] + 10)} ${round2(crotchY + 8)} L ${round2(px + hHalf * 0.36)} ${round2(crotchY + 8)} ` +
             `Q ${round2(px + hHalf * 0.42)} ${round2(py)} ${round2(wx + wHalf * 0.32)} ${round2(wy)} Z`,
          fill: shadowColor,
          alpha: 0.56,
        },
        // Warm belly/hip SSS blush
        {
          type: 'ellipse',
          cx: round2(px - hHalf * 0.22),
          cy: round2(py - spanY * 0.06),
          rx: round2(hHalf * 0.52),
          ry: round2(spanY * 0.38),
          fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, blushColor, 0.18], [1, blushColor, 0]] },
        },
        // Subtle navel accent
        inkStroke({
          points: [
            [wx - 1.2, navelY - 2.2, 0.4],
            [wx, navelY + 0.5, 0.9],
            [wx + 1.0, navelY + 2.4, 0.35],
          ],
          size: lineWidth * 0.78,
          taperStart: 0.35,
          taperEnd: 0.35,
          fill: lineColor,
          alpha: 0.55,
        }),
      ],
      accents: [
        { type: 'path', d: sideEdgesD, fill: null, stroke: { color: lineColor, width: lineWidth } },
      ],
    }),
  ];

  const hipSocketL = [round2(px - hHalf * 0.50), round2(py + spanY * 0.08)];
  const hipSocketR = [round2(px + hHalf * 0.50), round2(py + spanY * 0.08)];
  const thighWidthL = round2(hHalf * 0.52);
  const thighWidthR = round2(hHalf * 0.52);

  return {
    type: 'group',
    children,
    anchors: {
      waistLine: [
        [round2(wL[0]), round2(wL[1])],
        [round2(wx), round2(wy + 2)],
        [round2(wR[0]), round2(wR[1])],
      ],
      hipContour: [
        [round2(hL[0]), round2(hL[1])],
        [round2(px), round2(crotchY)],
        [round2(hR[0]), round2(hR[1])],
      ],
      hipL: hipSocketL,
      hipR: hipSocketR,
      thighWidthL,
      thighWidthR,
      crotch: [round2(px), round2(crotchY)],
    },
  };
}

/**
 * Complete anatomical anime torso combining neck, shoulders, ribcage, `bustForm`, and `hipPelvisForm`.
 * Returns a valid Layer 1 `group` node with `.anchors` for clothing and seamless `animeLimb` attachment.
 */
export function animeTorso(options = {}) {
  const rig = options.rig || null;
  const neck = options.neck || (rig ? rig.joints.neck : [160, 98]);
  const shoulderL = options.shoulderL || (rig ? rig.joints.shoulderL : [122, 114]);
  const shoulderR = options.shoulderR || (rig ? rig.joints.shoulderR : [198, 114]);
  const waist = options.waist || (rig ? rig.joints.waist : [160, 184]);
  const pelvis = options.pelvis || (rig ? rig.joints.pelvis : [160, 222]);
  const neckR = Number.isFinite(options.neckRadius) ? options.neckRadius : (rig ? rig.radii.neck : 10);
  const waistW = Number.isFinite(options.waistWidth) ? options.waistWidth : (rig ? rig.radii.waistWidth : 44);
  const hipW = Number.isFinite(options.hipWidth) ? options.hipWidth : (rig ? rig.radii.hipWidth : 74);
  const chestW = Number.isFinite(options.chestWidth) ? options.chestWidth : (rig ? rig.radii.chestWidth : 64);
  const fillColor = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const shadow2Color = options.shadow2Color || '$skinShadow2';
  const lineColor = options.lineColor || '$skinLine';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.65;

  const cx = neck[0];
  const neckTopY = neck[1] - neckR * 1.3;
  const sY = (shoulderL[1] + shoulderR[1]) * 0.5;
  const wHalf = waistW * 0.5;

  // Upper torso silhouette: neck -> graceful sloped trapezius -> rounded deltoid shoulders -> tapered ribcage -> waist
  const shSlopeY = sY + 5;
  const upperD =
    `M ${round2(cx - neckR)} ${round2(neckTopY)} ` +
    `L ${round2(cx + neckR)} ${round2(neckTopY)} ` +
    `C ${round2(cx + neckR * 1.15)} ${round2(sY - 5)} ${round2(cx + neckR * 2.1)} ${round2(sY - 2)} ${round2(shoulderR[0] - 4)} ${round2(sY)} ` +
    `Q ${round2(shoulderR[0] + 4)} ${round2(shSlopeY)} ${round2(cx + chestW * 0.50)} ${round2(lerp(sY, waist[1], 0.36))} ` +
    `C ${round2(cx + chestW * 0.48)} ${round2(lerp(sY, waist[1], 0.65))} ${round2(waist[0] + wHalf * 1.04)} ${round2(lerp(sY, waist[1], 0.85))} ${round2(waist[0] + wHalf)} ${round2(waist[1] + 5)} ` +
    `L ${round2(waist[0] - wHalf)} ${round2(waist[1] + 5)} ` +
    `C ${round2(waist[0] - wHalf * 1.04)} ${round2(lerp(sY, waist[1], 0.85))} ${round2(cx - chestW * 0.48)} ${round2(lerp(sY, waist[1], 0.65))} ${round2(cx - chestW * 0.50)} ${round2(lerp(sY, waist[1], 0.36))} ` +
    `Q ${round2(shoulderL[0] - 4)} ${round2(shSlopeY)} ${round2(shoulderL[0] + 4)} ${round2(sY)} ` +
    `C ${round2(cx - neckR * 2.1)} ${round2(sY - 2)} ${round2(cx - neckR * 1.15)} ${round2(sY - 5)} ${round2(cx - neckR)} ${round2(neckTopY)} Z`;

  const upperNode = celShape({
    base: { type: 'path', d: upperD },
    fill: fillColor,
    outline: null,
    children: [
      // Classic V-shaped chin shadow on neck
      {
        type: 'path',
        d: `M ${round2(cx - neckR * 1.2)} ${round2(neckTopY)} L ${round2(cx + neckR * 1.2)} ${round2(neckTopY)} ` +
           `L ${round2(cx + neckR * 1.1)} ${round2(neck[1] + 6)} Q ${round2(cx)} ${round2(neck[1] + 16)} ${round2(cx - neckR * 1.1)} ${round2(neck[1] + 6)} Z`,
        fill: shadowColor,
      },
      {
        type: 'path',
        d: `M ${round2(cx - neckR)} ${round2(neckTopY)} L ${round2(cx + neckR)} ${round2(neckTopY)} ` +
           `Q ${round2(cx)} ${round2(neck[1] + 7)} ${round2(cx - neckR)} ${round2(neckTopY)} Z`,
        fill: shadow2Color,
        alpha: 0.55,
      },
      // Right torso ambient shadow
      {
        type: 'path',
        d: `M ${round2(cx + chestW * 0.22)} ${round2(sY)} L ${round2(shoulderR[0] + 10)} ${round2(sY)} ` +
           `L ${round2(waist[0] + wHalf + 8)} ${round2(waist[1] + 6)} L ${round2(waist[0] + wHalf * 0.34)} ${round2(waist[1] + 6)} Z`,
        fill: shadowColor,
        alpha: 0.48,
      },
    ],
    accents: [
      {
        type: 'path',
        d: `M ${round2(cx - neckR)} ${round2(neckTopY)} C ${round2(cx - neckR * 1.15)} ${round2(sY - 6)} ${round2(cx - neckR * 2.2)} ${round2(sY - 4)} ${round2(shoulderL[0])} ${round2(shoulderL[1])} ` +
           `M ${round2(cx + neckR)} ${round2(neckTopY)} C ${round2(cx + neckR * 1.15)} ${round2(sY - 6)} ${round2(cx + neckR * 2.2)} ${round2(sY - 4)} ${round2(shoulderR[0])} ${round2(shoulderR[1])} ` +
           `M ${round2(cx - chestW * 0.48)} ${round2(lerp(sY, waist[1], 0.42))} Q ${round2(waist[0] - wHalf * 1.04)} ${round2(lerp(sY, waist[1], 0.78))} ${round2(waist[0] - wHalf)} ${round2(waist[1] + 2)} ` +
           `M ${round2(cx + chestW * 0.48)} ${round2(lerp(sY, waist[1], 0.42))} Q ${round2(waist[0] + wHalf * 1.04)} ${round2(lerp(sY, waist[1], 0.78))} ${round2(waist[0] + wHalf)} ${round2(waist[1] + 2)}`,
        fill: null,
        stroke: { color: lineColor, width: lineWidth },
      },
    ],
  });

  const pelvisNode = hipPelvisForm({
    rig,
    waist,
    pelvis,
    waistWidth: waistW,
    hipWidth: hipW,
    posture: options.posture,
    weight: options.weight,
    fill: fillColor,
    shadowColor,
    lineColor,
    outlineWidth: lineWidth,
  });

  const bustNode = bustForm({
    rig,
    cx: options.bustCx ?? cx,
    cy: options.bustCy ?? (rig ? rig.joints.chest[1] : lerp(sY, waist[1], 0.34)),
    chestWidth: chestW,
    size: options.bustSize,
    lift: options.bustLift,
    yaw: options.yaw,
    fill: fillColor,
    shadowColor,
    shadow2Color,
    lineColor,
    outlineWidth: lineWidth * 0.92,
    showCollarbone: options.showCollarbone,
  });

  return {
    type: 'group',
    children: [pelvisNode, upperNode, bustNode],
    anchors: {
      neckline: bustNode.anchors.neckline,
      underBustLine: bustNode.anchors.underBustLine,
      cleavage: bustNode.anchors.cleavage,
      waistLine: pelvisNode.anchors.waistLine,
      hipContour: pelvisNode.anchors.hipContour,
      shoulderL,
      shoulderR,
      hipL: pelvisNode.anchors.hipL,
      hipR: pelvisNode.anchors.hipR,
      thighWidthL: pelvisNode.anchors.thighWidthL,
      thighWidthR: pelvisNode.anchors.thighWidthR,
    },
  };
}

/**
 * Anatomically sculpted 2-segment anime limb (`leg` or `arm`).
 * Supports direct `[start, mid, end]` OR automatic 2-Bone IK via `{ start, target, upperLen, lowerLen, bendDirection }`.
 * Responds to `weight` (realistic fat mask) and `muscle`.
 */
export function animeLimb(options = {}) {
  const kind = options.kind === 'arm' ? 'arm' : 'leg';
  const baseProf = ANIME_LIMB_PROFILES[kind];
  const muscle = clamp(Number(options.muscle) || 0, 0, 1);
  const weight = clamp(Number(options.weight) || 0, -1, 1);

  let start = options.start || [0, 0];
  let mid = options.mid;
  let end = options.end;

  if (options.target && !mid) {
    const upperLen = Number.isFinite(options.upperLen) ? options.upperLen : (kind === 'leg' ? 75 : 55);
    const lowerLen = Number.isFinite(options.lowerLen) ? options.lowerLen : (kind === 'leg' ? 75 : 50);
    const solved = solveTwoBoneIK(start, options.target, upperLen, lowerLen, {
      bendDirection: options.bendDirection,
    });
    start = solved.start;
    mid = solved.mid;
    end = solved.end;
  }

  return spineEnvelope({
    start,
    mid: mid || [start[0], start[1] + 55],
    end: end || [start[0], start[1] + 110],
    baseRadius: Number.isFinite(options.baseRadius) ? options.baseRadius : (kind === 'leg' ? 24 : 11.5),
    profile: applyMuscleToProfile(baseProf, muscle),
    fatMaskUpper: baseProf.fatUpper,
    fatMaskLower: baseProf.fatLower,
    weight,
    openStart: options.openStart !== false,
    openEnd: Boolean(options.openEnd),
    shadowSide: options.shadowSide ?? -1,
    depthShade: options.depthShade ?? 0,
    jointBlush: options.jointBlush ?? (kind === 'leg' ? 0.38 : 0.22),
    outlineWidth: options.outlineWidth ?? 1.45,
    fill: options.fill || '$skin',
    shadowColor: options.shadowColor || '$skinShadow',
    shadow2Color: options.shadow2Color || '$skinShadow2',
    blushColor: options.blushColor || '$blush',
    lineColor: options.lineColor || '$skinLine',
    band: options.band || null,
    showCrease: options.showCrease !== false,
    bendSign: options.bendSign,
  });
}

/**
 * 6 sculpted vector anime hand gesture templates (`fist`, `open`, `peace`, `point`, `hold`, `relax`).
 * Automatically aligns to `wrist`, scales, rotates, mirrors (`side: -1 | 1`), and uses `$skin` tokens.
 */
export function animeHand(options = {}) {
  const wrist = options.wrist || [0, 0];
  const gesture = options.gesture || 'relax';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number.isFinite(options.rotation) ? options.rotation : 0;
  const side = options.side === 1 ? 1 : -1;
  const fillColor = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const blushColor = options.blushColor || '$blush';
  const lineColor = options.lineColor || '$skinLine';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.4;

  const layers = [];

  if (gesture === 'fist') {
    // Compact clenched anime fist with curled fingers & tucked thumb over knuckles
    const palmD = 'M -6 0 C -10 3 -12 11 -9 17 C -6 21 6 21 10 17 C 13 13 12 4 7 0 Z';
    layers.push(
      celShape({
        base: { type: 'path', d: palmD },
        fill: fillColor,
        outline: { color: lineColor, width: lineWidth },
        children: [
          { type: 'path', d: 'M -12 10 L 12 10 L 12 22 L -12 22 Z', fill: shadowColor, alpha: 0.52 },
          { type: 'ellipse', cx: 0, cy: 13, rx: 8, ry: 4.5, fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, blushColor, 0.25], [1, blushColor, 0]] } },
        ],
        accents: [
          // Curled finger knuckle creases
          inkStroke({ points: [[-5.5, 9.5, 0.6], [-5.2, 16.5, 0.85]], size: lineWidth * 0.8, fill: lineColor, alpha: 0.85 }),
          inkStroke({ points: [[-0.5, 9.2, 0.6], [-0.4, 17.2, 0.9]], size: lineWidth * 0.8, fill: lineColor, alpha: 0.85 }),
          inkStroke({ points: [[4.5, 9.5, 0.6], [4.2, 16.5, 0.85]], size: lineWidth * 0.8, fill: lineColor, alpha: 0.85 }),
        ],
      }),
      // Thumb folded across front of curled fingers
      celShape({
        base: { type: 'path', d: 'M -8 4 C -11 8 -9 13 -3 13.5 L 3.5 13 C 6 12.5 6 8.5 2.5 8 L -3.5 7.5 Z' },
        fill: fillColor,
        outline: { color: lineColor, width: lineWidth * 0.95 },
        children: [{ type: 'path', d: 'M -9 10 L 6 10 L 6 15 L -9 15 Z', fill: shadowColor, alpha: 0.42 }],
      }),
    );
  } else if (gesture === 'peace') {
    // Classic V-sign: index & middle fingers extended in V, ring/pinky curled
    const vHandD =
      'M -5.5 0 C -9 4 -10 10 -8 15 C -6 19 6 19 9 15 C 11 11 10 4 6 0 Z';
    const indexD = 'M -5 10 L -11 29 C -11.6 31.5 -8 32.5 -7 30 L -1.5 13 Z';
    const midD = 'M 0.5 10 L 6 30 C 7 32.5 10.6 31.5 10 29 L 4.5 12 Z';
    layers.push(
      celShape({ base: { type: 'path', d: indexD }, fill: fillColor, outline: { color: lineColor, width: lineWidth * 0.95 } }),
      celShape({ base: { type: 'path', d: midD }, fill: fillColor, outline: { color: lineColor, width: lineWidth * 0.95 } }),
      celShape({
        base: { type: 'path', d: vHandD },
        fill: fillColor,
        outline: { color: lineColor, width: lineWidth },
        children: [{ type: 'path', d: 'M -10 10 L 10 10 L 10 20 L -10 20 Z', fill: shadowColor, alpha: 0.45 }],
        accents: [
          inkStroke({ points: [[-3, 12, 0.7], [4, 14, 0.8]], size: lineWidth * 0.85, fill: lineColor }),
        ],
      }),
    );
  } else if (gesture === 'point') {
    const palmD = 'M -5.5 0 C -9 4 -10 11 -7.5 16 C -4.5 19.5 6 19 9 15 C 11 10 9.5 4 6 0 Z';
    const fingerD = 'M -4.5 11 L -6.5 31 C -6.8 33.5 -3.2 33.5 -2.8 31 L -0.5 12 Z';
    layers.push(
      celShape({ base: { type: 'path', d: fingerD }, fill: fillColor, outline: { color: lineColor, width: lineWidth * 0.95 } }),
      celShape({
        base: { type: 'path', d: palmD },
        fill: fillColor,
        outline: { color: lineColor, width: lineWidth },
        children: [{ type: 'path', d: 'M -2 9 L 11 9 L 11 19 L -2 19 Z', fill: shadowColor, alpha: 0.48 }],
        accents: [
          inkStroke({ points: [[1.5, 11, 0.6], [1.5, 17, 0.8]], size: lineWidth * 0.75, fill: lineColor }),
          inkStroke({ points: [[5.2, 11, 0.6], [5.0, 16.5, 0.8]], size: lineWidth * 0.75, fill: lineColor }),
        ],
      }),
    );
  } else if (gesture === 'open') {
    // Graceful splayed open anime palm + 5 slender fingers
    const openD =
      'M -5.5 0 C -8 4 -11 8 -14 14 C -15.5 16.5 -12.8 18 -11 15.5 L -7.5 11 ' +
      'L -11 26 C -11.4 28.2 -8.6 28.8 -8 26.5 L -4.5 14 ' +
      'L -3.8 29 C -3.8 31.2 -0.8 31.2 -0.6 29 L 0.2 14.5 ' +
      'L 3.2 28 C 3.8 30.2 6.6 29.5 6.2 27.2 L 4.2 14 ' +
      'L 9.2 23.5 C 10.2 25.4 12.6 24.2 11.8 22.2 L 7.5 10.5 ' +
      'C 9 6.5 8 3 5.5 0 Z';
    layers.push(celShape({
      base: { type: 'path', d: openD },
      fill: fillColor,
      outline: { color: lineColor, width: lineWidth * 0.95 },
      children: [
        { type: 'ellipse', cx: 0, cy: 11, rx: 7, ry: 5, fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, blushColor, 0.24], [1, blushColor, 0]] } },
        { type: 'path', d: 'M 2 0 L 14 0 L 14 31 L 2 31 Z', fill: shadowColor, alpha: 0.32 },
      ],
    }));
  } else if (gesture === 'hold') {
    // Cupped grip hand (for holding props, weapons, or mic)
    const holdD = 'M -5.5 0 C -9.5 3 -12 10 -10 17 C -8 22 4 23 9 19 C 12.5 16 11 9 7 8 C 4 8 2 11 3 14 C -1 15 -4 13 -3 9 C -2 6 3 5 6 4 C 7.5 2.5 7 1 5.5 0 Z';
    layers.push(celShape({
      base: { type: 'path', d: holdD },
      fill: fillColor,
      outline: { color: lineColor, width: lineWidth },
      children: [{ type: 'path', d: 'M -11 12 L 12 12 L 12 24 L -11 24 Z', fill: shadowColor, alpha: 0.45 }],
      accents: [
        inkStroke({ points: [[-5, 14, 0.55], [4, 15.5, 0.85]], size: lineWidth * 0.8, fill: lineColor }),
      ],
    }));
  } else {
    // Default `relax`: soft natural resting anime hand
    const relaxD =
      'M -5.2 0 C -8 4 -10.5 9 -10 14.5 C -9.5 18 -7.5 23.5 -5.5 25 C -4 26 -2.5 24.5 -2.8 22 ' +
      'L -2 27.5 C -1.5 29.8 1.2 29.8 1.8 27.4 L 2.8 20 ' +
      'L 4.2 26 C 5 28 7.4 27 7 24.8 L 6.5 16 ' +
      'C 9 12 8.8 5 5.5 0 Z';
    layers.push(celShape({
      base: { type: 'path', d: relaxD },
      fill: fillColor,
      outline: { color: lineColor, width: lineWidth * 0.95 },
      children: [
        { type: 'ellipse', cx: -1, cy: 13, rx: 6, ry: 5, fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, blushColor, 0.22], [1, blushColor, 0]] } },
        { type: 'path', d: 'M 2 0 L 12 0 L 12 30 L 2 30 Z', fill: shadowColor, alpha: 0.36 },
      ],
      accents: [
        inkStroke({ points: [[-6.5, 9.5, 0.5], [-4.5, 14.5, 0.8]], size: lineWidth * 0.75, fill: lineColor, alpha: 0.75 }),
      ],
    }));
  }

  return {
    type: 'group',
    x: round2(wrist[0]),
    y: round2(wrist[1]),
    rotation,
    scaleX: scale * side,
    scaleY: scale,
    children: layers,
  };
}

/**
 * Slender anatomical anime foot with arched instep, toes, and optional footwear (`bare`, `flipFlop`, `sock`, `shoe`).
 */
export function animeFoot(options = {}) {
  const ankle = options.ankle || [0, 0];
  const heel = options.heel || [ankle[0] - 8, ankle[1] + 18];
  const toe = options.toe || [ankle[0] + 24, ankle[1] + 20];
  const width = Number.isFinite(options.width) ? options.width : 13;
  const footwear = options.footwear || (options.flipFlop ? 'flipFlop' : 'bare');
  const nailColor = options.nailColor || null;
  const depthShade = clamp(Number(options.depthShade) || 0, 0, 0.6);
  const fillColor = footwear === 'sock' ? (options.sockColor || '#ffffff') : (options.fill || '$skin');
  const shadowColor = footwear === 'sock' ? (options.sockShadow || '$scleraShadow') : (options.shadowColor || '$skinShadow');
  const lineColor = options.lineColor || '$skinLine';
  const shoeColor = options.shoeColor || '$cloth';
  const shoeLine = options.shoeLine || '$clothLine';

  const dx = toe[0] - ankle[0];
  const dy = toe[1] - ankle[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const hSign = (heel[0] - ankle[0]) * nx + (heel[1] - ankle[1]) * ny >= 0 ? 1 : -1;
  const hnx = nx * hSign;
  const hny = ny * hSign;
  const inx = -hnx;
  const iny = -hny;

  const hw = width * 0.5;
  const ankleTop = [ankle[0] + inx * hw * 0.76, ankle[1] + iny * hw * 0.76];
  const ankleBack = [ankle[0] + hnx * hw * 0.76, ankle[1] + hny * hw * 0.76];
  const instepMid = [lerp(ankle[0], toe[0], 0.48) + inx * hw * 0.86, lerp(ankle[1], toe[1], 0.48) + iny * hw * 0.86];
  const toeTop = [toe[0] + inx * hw * 0.70, toe[1] + iny * hw * 0.70];
  const toeBot = [toe[0] + hnx * hw * 0.64, toe[1] + hny * hw * 0.64];
  const archMid = [lerp(heel[0], toe[0], 0.52) + hnx * hw * 0.34, lerp(heel[1], toe[1], 0.52) + hny * hw * 0.34];

  const openFootD =
    `M ${round2(ankleTop[0])} ${round2(ankleTop[1])} ` +
    `Q ${round2(instepMid[0])} ${round2(instepMid[1])} ${round2(toeTop[0])} ${round2(toeTop[1])} ` +
    `Q ${round2(toe[0] + ux * 5)} ${round2(toe[1] + uy * 5)} ${round2(toeBot[0])} ${round2(toeBot[1])} ` +
    `Q ${round2(archMid[0])} ${round2(archMid[1])} ${round2(heel[0])} ${round2(heel[1])} ` +
    `Q ${round2(ankleBack[0] + hnx * 3)} ${round2(ankleBack[1] + hny * 3)} ${round2(ankleBack[0])} ${round2(ankleBack[1])}`;
  const footD = openFootD + ' Z';

  const layers = [];

  if (footwear === 'shoe') {
    layers.push(celShape({
      base: { type: 'path', d: footD },
      fill: shoeColor,
      outline: { color: shoeLine, width: 1.5 },
      children: [
        {
          type: 'path',
          d: `M ${round2(heel[0])} ${round2(heel[1])} Q ${round2(archMid[0])} ${round2(archMid[1])} ${round2(toeBot[0])} ${round2(toeBot[1])} ` +
             `L ${round2(toeBot[0] + hnx * 4)} ${round2(toeBot[1] + hny * 4)} L ${round2(heel[0] + hnx * 4)} ${round2(heel[1] + hny * 4)} Z`,
          fill: '$clothShadow',
          alpha: 0.75,
        },
        { type: 'ellipse', cx: round2(instepMid[0]), cy: round2(instepMid[1]), rx: hw * 0.55, ry: hw * 0.25, fill: '#ffffff', alpha: 0.32 },
      ],
    }));
    return { type: 'group', children: layers };
  }

  if (footwear === 'flipFlop') {
    const soleHeel = [heel[0] + hnx * 4.2 - ux * 2.5, heel[1] + hny * 4.2 - uy * 2.5];
    const soleToe = [toeBot[0] + hnx * 3.4 + ux * 2, toeBot[1] + hny * 3.4 + uy * 2];
    const soleArch = [archMid[0] + hnx * 4.8, archMid[1] + hny * 4.8];
    layers.push({
      type: 'path',
      d: `M ${round2(heel[0])} ${round2(heel[1])} Q ${round2(archMid[0])} ${round2(archMid[1])} ${round2(toeBot[0])} ${round2(toeBot[1])} ` +
         `L ${round2(soleToe[0])} ${round2(soleToe[1])} Q ${round2(soleArch[0])} ${round2(soleArch[1])} ${round2(soleHeel[0])} ${round2(soleHeel[1])} Z`,
      fill: shoeColor,
      stroke: { color: shoeLine, width: 1.2 },
    });
  }

  const toeMid1 = [lerp(toeTop[0], toeBot[0], 0.34), lerp(toeTop[1], toeBot[1], 0.34)];
  const toeMid2 = [lerp(toeTop[0], toeBot[0], 0.62), lerp(toeTop[1], toeBot[1], 0.62)];
  const accents = [{ type: 'path', d: openFootD, fill: null, stroke: { color: lineColor, width: 1.35 } }];

  if (footwear === 'bare' || footwear === 'flipFlop') {
    accents.push(
      inkStroke({ points: [[toeMid1[0] - ux * 4.5, toeMid1[1] - uy * 4.5, 0.4], [toeMid1[0] + ux * 1.4, toeMid1[1] + uy * 1.4, 0.85]], size: 1.05, fill: lineColor, alpha: 0.72 }),
      inkStroke({ points: [[toeMid2[0] - ux * 4.0, toeMid2[1] - uy * 4.0, 0.4], [toeMid2[0] + ux * 1.1, toeMid2[1] + uy * 1.1, 0.8]], size: 0.95, fill: lineColor, alpha: 0.68 }),
    );
    if (nailColor) {
      accents.push(
        { type: 'ellipse', cx: round2(toeTop[0] + ux * 1.2 + hnx * 2), cy: round2(toeTop[1] + uy * 1.2 + hny * 2), rx: 1.8, ry: 1.3, fill: nailColor, alpha: 0.85 },
        { type: 'ellipse', cx: round2(toeMid1[0] + ux * 1.0 + hnx * 1.4), cy: round2(toeMid1[1] + uy * 1.0 + hny * 1.4), rx: 1.4, ry: 1.0, fill: nailColor, alpha: 0.8 },
      );
    }
  }

  layers.push(celShape({
    base: { type: 'path', d: footD },
    fill: fillColor,
    outline: null,
    children: [
      ...(depthShade > 0 ? [{ type: 'path', d: footD, fill: shadowColor, alpha: depthShade }] : []),
      {
        type: 'path',
        d: `M ${round2(heel[0])} ${round2(heel[1])} Q ${round2(archMid[0])} ${round2(archMid[1])} ${round2(toeBot[0])} ${round2(toeBot[1])} ` +
           `L ${round2(toe[0])} ${round2(toe[1])} L ${round2(ankleBack[0])} ${round2(ankleBack[1])} Z`,
        fill: shadowColor,
        alpha: 0.45,
      },
    ],
    accents,
  }));

  if (footwear === 'flipFlop') {
    const strapApex = [lerp(instepMid[0], toe[0], 0.32), lerp(instepMid[1], toe[1], 0.32)];
    const strapL = [lerp(heel[0], toeBot[0], 0.38) + inx * 2, lerp(heel[1], toeBot[1], 0.38) + iny * 2];
    const strapR = [lerp(ankleTop[0], toeTop[0], 0.42) + hnx * 1, lerp(ankleTop[1], toeTop[1], 0.42) + hny * 1];
    layers.push(
      inkStroke({ points: [strapL, strapApex, strapR], size: 1.65, taperStart: 0.1, taperEnd: 0.1, fill: shoeLine }),
    );
  }

  return { type: 'group', children: layers };
}
