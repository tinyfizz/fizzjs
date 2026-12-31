// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Anatomical anime torso (bustForm + hipPelvisForm), IK limbs, 6 vector hand templates, and anime foot.

import { celShape, inkStroke, outlineGroup, softGlow } from './index.js';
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
      );
      if (lineWidth !== 0) {
        children.push(inkStroke({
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
        }));
      }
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
        accents: lineWidth === 0 ? [] : [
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
    if (size >= 0.45 && lineWidth !== 0) {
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
        ...(lineWidth === 0 ? [] : [inkStroke({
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
        })]),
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
  const sLY = shoulderL[1];
  const sRY = shoulderR[1];
  const chestX = rig ? rig.joints.chest[0] : lerp(cx, waist[0], 0.36);
  const wHalf = waistW * 0.5;

  // Upper torso silhouette: neck -> graceful sloped trapezius -> asymmetric/tilted shoulders -> curved ribcage -> waist
  const upperD =
    `M ${round2(cx - neckR)} ${round2(neckTopY)} ` +
    `L ${round2(cx + neckR)} ${round2(neckTopY)} ` +
    `C ${round2(cx + neckR * 1.15)} ${round2(sRY - 5)} ${round2(cx + neckR * 2.1)} ${round2(sRY - 2)} ${round2(shoulderR[0] - 4)} ${round2(sRY)} ` +
    `Q ${round2(shoulderR[0] + 4)} ${round2(sRY + 5)} ${round2(chestX + chestW * 0.50)} ${round2(lerp(sRY, waist[1], 0.36))} ` +
    `C ${round2(chestX + chestW * 0.48)} ${round2(lerp(sRY, waist[1], 0.65))} ${round2(waist[0] + wHalf * 1.04)} ${round2(lerp(sRY, waist[1], 0.85))} ${round2(waist[0] + wHalf)} ${round2(waist[1] + 5)} ` +
    `L ${round2(waist[0] - wHalf)} ${round2(waist[1] + 5)} ` +
    `C ${round2(waist[0] - wHalf * 1.04)} ${round2(lerp(sLY, waist[1], 0.85))} ${round2(chestX - chestW * 0.48)} ${round2(lerp(sLY, waist[1], 0.65))} ${round2(chestX - chestW * 0.50)} ${round2(lerp(sLY, waist[1], 0.36))} ` +
    `Q ${round2(shoulderL[0] - 4)} ${round2(sLY + 5)} ${round2(shoulderL[0] + 4)} ${round2(sLY)} ` +
    `C ${round2(cx - neckR * 2.1)} ${round2(sLY - 2)} ${round2(cx - neckR * 1.15)} ${round2(sLY - 5)} ${round2(cx - neckR)} ${round2(neckTopY)} Z`;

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
        d: `M ${round2(chestX + chestW * 0.22)} ${round2(sRY)} L ${round2(shoulderR[0] + 10)} ${round2(sRY)} ` +
           `L ${round2(waist[0] + wHalf + 8)} ${round2(waist[1] + 6)} L ${round2(waist[0] + wHalf * 0.34)} ${round2(waist[1] + 6)} Z`,
        fill: shadowColor,
        alpha: 0.48,
      },
    ],
    accents: [
      {
        type: 'path',
        d: `M ${round2(cx - neckR)} ${round2(neckTopY)} C ${round2(cx - neckR * 1.15)} ${round2(sLY - 6)} ${round2(cx - neckR * 2.2)} ${round2(sLY - 4)} ${round2(shoulderL[0])} ${round2(sLY)} ` +
           `M ${round2(cx + neckR)} ${round2(neckTopY)} C ${round2(cx + neckR * 1.15)} ${round2(sRY - 6)} ${round2(cx + neckR * 2.2)} ${round2(sRY - 4)} ${round2(shoulderR[0])} ${round2(sRY)} ` +
           `M ${round2(chestX - chestW * 0.48)} ${round2(lerp(sLY, waist[1], 0.42))} Q ${round2(waist[0] - wHalf * 1.04)} ${round2(lerp(sLY, waist[1], 0.78))} ${round2(waist[0] - wHalf)} ${round2(waist[1] + 2)} ` +
           `M ${round2(chestX + chestW * 0.48)} ${round2(lerp(sRY, waist[1], 0.42))} Q ${round2(waist[0] + wHalf * 1.04)} ${round2(lerp(sRY, waist[1], 0.78))} ${round2(waist[0] + wHalf)} ${round2(waist[1] + 2)}`,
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
    cx: options.bustCx ?? chestX,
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

function buildFingerFillShape(base, angle, totalLen, baseWidth, bend = 0, options = {}) {
  const fill = options.fill || '$skin';
  const shadow = options.shadow || '$skinShadow';
  const blush = options.blush || '$blush';

  const l1 = totalLen * 0.44;
  const l2 = totalLen * 0.30;
  const l3 = totalLen * 0.26;
  const a1 = angle;
  const a2 = angle + bend * 0.55;
  const a3 = angle + bend * 1.1;

  const p0 = base;
  const p1 = [p0[0] + Math.sin(a1) * l1, p0[1] + Math.cos(a1) * l1];
  const p2 = [p1[0] + Math.sin(a2) * l2, p1[1] + Math.cos(a2) * l2];
  const p3 = [p2[0] + Math.sin(a3) * l3, p2[1] + Math.cos(a3) * l3];

  const perp = (a) => [Math.cos(a), -Math.sin(a)];
  const dir = (a) => [Math.sin(a), Math.cos(a)];
  const n0 = perp(a1);
  const n1 = perp((a1 + a2) * 0.5);
  const n2 = perp((a2 + a3) * 0.5);
  const n3 = perp(a3);
  const d3 = dir(a3);

  const r0 = baseWidth * 0.52;
  const r1 = baseWidth * 0.45;
  const r2 = baseWidth * 0.40;
  const rTip = baseWidth * 0.35;

  const L0 = [p0[0] - n0[0] * r0, p0[1] - n0[1] * r0];
  const L1 = [p1[0] - n1[0] * r1, p1[1] - n1[1] * r1];
  const L2 = [p2[0] - n2[0] * r2, p2[1] - n2[1] * r2];
  const L3 = [p3[0] - n3[0] * rTip, p3[1] - n3[1] * rTip];

  const R0 = [p0[0] + n0[0] * r0, p0[1] + n0[1] * r0];
  const R1 = [p1[0] + n1[0] * r1, p1[1] + n1[1] * r1];
  const R2 = [p2[0] + n2[0] * r2, p2[1] + n2[1] * r2];
  const R3 = [p3[0] + n3[0] * rTip, p3[1] + n3[1] * rTip];

  const capExtend = rTip * 1.45;
  const LCap = [L3[0] + d3[0] * capExtend, L3[1] + d3[1] * capExtend];
  const RCap = [R3[0] + d3[0] * capExtend, R3[1] + d3[1] * capExtend];

  const contourD =
    `M ${round2(L0[0])} ${round2(L0[1])} ` +
    `Q ${round2(L1[0])} ${round2(L1[1])} ${round2(L2[0])} ${round2(L2[1])} ` +
    `L ${round2(L3[0])} ${round2(L3[1])} ` +
    `C ${round2(LCap[0])} ${round2(LCap[1])} ${round2(RCap[0])} ${round2(RCap[1])} ${round2(R3[0])} ${round2(R3[1])} ` +
    `L ${round2(R2[0])} ${round2(R2[1])} ` +
    `Q ${round2(R1[0])} ${round2(R1[1])} ${round2(R0[0])} ${round2(R0[1])} Z`;

  const tipCenter = [p3[0] + d3[0] * (rTip * 0.9), p3[1] + d3[1] * (rTip * 0.9)];
  const shadeD =
    `M ${round2(p0[0] + n0[0] * r0 * 0.25)} ${round2(p0[1] + n0[1] * r0 * 0.25)} ` +
    `Q ${round2(p1[0] + n1[0] * r1 * 0.3)} ${round2(p1[1] + n1[1] * r1 * 0.3)} ${round2(tipCenter[0])} ${round2(tipCenter[1])} ` +
    `L ${round2(R3[0])} ${round2(R3[1])} L ${round2(R2[0])} ${round2(R2[1])} ` +
    `Q ${round2(R1[0])} ${round2(R1[1])} ${round2(R0[0])} ${round2(R0[1])} Z`;

  return celShape({
    base: { type: 'path', d: contourD },
    fill,
    outline: null,
    children: [
      { type: 'path', d: shadeD, fill: shadow, alpha: 0.28 },
      softGlow({ cx: round2(p3[0]), cy: round2(p3[1]), rx: round2(rTip * 1.45), ry: round2(rTip * 1.9), color: blush, alpha: 0.2, rotation: -a3 }),
    ],
  });
}

function buildCurledPadFill(cx, cy, width, height, rot = 0, options = {}) {
  const fill = options.fill || '$skin';
  const shadow = options.shadow || '$skinShadow';
  const blush = options.blush || '$blush';
  const hw = width * 0.5;
  const hh = height * 0.5;

  const d =
    `M ${round2(-hw * 0.88)} ${round2(-hh * 0.72)} ` +
    `C ${round2(-hw * 1.04)} ${round2(-hh * 0.12)} ${round2(-hw * 1.06)} ${round2(hh * 0.58)} ${round2(-hw * 0.68)} ${round2(hh * 0.94)} ` +
    `C ${round2(-hw * 0.24)} ${round2(hh * 1.08)} ${round2(hw * 0.24)} ${round2(hh * 1.08)} ${round2(hw * 0.68)} ${round2(hh * 0.94)} ` +
    `C ${round2(hw * 1.06)} ${round2(hh * 0.58)} ${round2(hw * 1.04)} ${round2(-hh * 0.12)} ${round2(hw * 0.88)} ${round2(-hh * 0.72)} ` +
    `C ${round2(hw * 0.45)} ${round2(-hh * 1.02)} ${round2(-hw * 0.45)} ${round2(-hh * 1.02)} ${round2(-hw * 0.88)} ${round2(-hh * 0.72)} Z`;

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation: rot,
    children: [
      celShape({
        base: { type: 'path', d },
        fill,
        outline: null,
        children: [
          {
            type: 'path',
            d: `M ${round2(-hw * 1.1)} ${round2(-hh * 1.1)} H ${round2(hw * 1.1)} V ${round2(-hh * 0.08)} Q 0 ${round2(hh * 0.2)} ${round2(-hw * 1.1)} ${round2(-hh * 0.08)} Z`,
            fill: shadow,
            alpha: 0.36,
          },
          softGlow({ cx: 0, cy: round2(hh * 0.44), rx: round2(hw * 0.86), ry: round2(hh * 0.52), color: blush, alpha: 0.2 }),
        ],
      }),
    ],
  };
}

function buildThumbFillAndCrease(p0, p1, p2, w0, w1, w2, options = {}) {
  const fill = options.fill || '$skin';
  const shadow = options.shadow || '$skinShadow';
  const blush = options.blush || '$blush';
  const line = options.line || '$skinLine';
  const creaseWidth = options.creaseWidth ?? 0.42;

  const segDir = (a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len, -dy / len, dx / len];
  };

  const [dx1, dy1, nx1, ny1] = segDir(p0, p1);
  const [dx2, dy2, nx2, ny2] = segDir(p1, p2);
  const mx = (nx1 + nx2) * 0.5;
  const my = (ny1 + ny2) * 0.5;
  const mLen = Math.hypot(mx, my) || 1;
  const nxm = mx / mLen;
  const nym = my / mLen;

  const r0 = w0 * 0.5;
  const r1 = w1 * 0.5;
  const r2 = w2 * 0.5;

  const A0 = [p0[0] + nx1 * r0 * 0.72, p0[1] + ny1 * r0 * 0.72];
  const A1 = [p1[0] + nxm * r1, p1[1] + nym * r1];
  const A2 = [p2[0] + nx2 * r2, p2[1] + ny2 * r2];
  const B2 = [p2[0] - nx2 * r2, p2[1] - ny2 * r2];
  const B1 = [p1[0] - nxm * r1, p1[1] - nym * r1];
  const B0 = [p0[0] - nx1 * r0 * 0.72, p0[1] - ny1 * r0 * 0.72];

  const cap = r2 * 1.38;
  const ACap = [A2[0] + dx2 * cap, A2[1] + dy2 * cap];
  const BCap = [B2[0] + dx2 * cap, B2[1] + dy2 * cap];

  const fillD =
    `M ${round2(A0[0])} ${round2(A0[1])} ` +
    `Q ${round2(A1[0])} ${round2(A1[1])} ${round2(A2[0])} ${round2(A2[1])} ` +
    `C ${round2(ACap[0])} ${round2(ACap[1])} ${round2(BCap[0])} ${round2(BCap[1])} ${round2(B2[0])} ${round2(B2[1])} ` +
    `Q ${round2(B1[0])} ${round2(B1[1])} ${round2(B0[0])} ${round2(B0[1])} Z`;

  // Selective internal crease: ONLY the overlapping thumb pad + tip curve (never protruding outside!)
  const innerStartA = [lerp(A0[0], A1[0], 0.55), lerp(A0[1], A1[1], 0.55)];
  const innerStartB = [lerp(B0[0], B1[0], 0.32), lerp(B0[1], B1[1], 0.32)];
  const creaseD =
    `M ${round2(innerStartA[0])} ${round2(innerStartA[1])} ` +
    `Q ${round2(A1[0])} ${round2(A1[1])} ${round2(A2[0])} ${round2(A2[1])} ` +
    `C ${round2(ACap[0])} ${round2(ACap[1])} ${round2(BCap[0])} ${round2(BCap[1])} ${round2(B2[0])} ${round2(B2[1])} ` +
    `Q ${round2(B1[0])} ${round2(B1[1])} ${round2(innerStartB[0])} ${round2(innerStartB[1])}`;

  const tipCenter = [p2[0] + dx2 * (r2 * 0.85), p2[1] + dy2 * (r2 * 0.85)];
  const shadeD =
    `M ${round2(p0[0])} ${round2(p0[1])} Q ${round2(p1[0])} ${round2(p1[1])} ${round2(tipCenter[0])} ${round2(tipCenter[1])} ` +
    `L ${round2(B2[0])} ${round2(B2[1])} Q ${round2(B1[0])} ${round2(B1[1])} ${round2(B0[0])} ${round2(B0[1])} Z`;

  return {
    fillNode: celShape({
      base: { type: 'path', d: fillD },
      fill,
      outline: null,
      children: [
        { type: 'path', d: shadeD, fill: shadow, alpha: 0.32 },
        softGlow({ cx: round2(p2[0]), cy: round2(p2[1]), rx: round2(r2 * 1.4), ry: round2(r2 * 1.4), color: blush, alpha: 0.2 }),
      ],
    }),
    creaseNode: {
      type: 'path',
      d: creaseD,
      stroke: { color: line, width: creaseWidth, lineCap: 'round', lineJoin: 'round' },
      alpha: 0.88,
    },
  };
}

/**
 * 8 anatomical vector anime hand gesture templates
 * (`fist`, `fistSide`, `fistBack`, `open`, `peace`, `point`, `hold`, `relax`).
 * Uses Layer 1 two-pass `outlineGroup` for seamless, gap-free unified outer silhouettes
 * plus continuous single-chain webbed contours (`open`, `relax`) and delicate internal creases.
 */
export function animeHand(options = {}) {
  const wrist = options.wrist || [0, 0];
  const gesture = options.gesture || 'relax';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number.isFinite(options.rotation) ? options.rotation : 0;
  const side = options.side === 1 ? 1 : -1;
  const openWrist = options.openWrist !== false;
  const fillColor = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const blushColor = options.blushColor || '$blush';
  const lineColor = options.lineColor || '$skinLine';
  const lw = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 0.65;

  const outlineSpec = { color: lineColor, width: lw, lineCap: 'round', lineJoin: 'round' };
  const creaseW = Math.max(0.32, lw * 0.66);
  const creaseStroke = { color: lineColor, width: creaseW, lineCap: 'round', lineJoin: 'round' };
  const subtleStroke = { color: lineColor, width: Math.max(0.28, lw * 0.54), lineCap: 'round', lineJoin: 'round' };
  const fOpts = { fill: fillColor, shadow: shadowColor, blush: blushColor, line: lineColor, creaseWidth: creaseW };

  let handNode;

  if (gesture === 'fist') {
    // Two-pass unified silhouette: slim wrist -> sculpted palm heel -> 4 curled fingers + articulated thumb!
    const palmOpen =
      'M -4.2 -1.2 C -4.8 1.8 -7.8 4.8 -9.0 9.0 C -9.6 11.6 -8.8 14.0 -6.6 15.4 ' +
      'L 6.8 15.0 C 9.2 13.6 9.8 10.4 9.0 7.2 C 8.0 3.8 5.4 1.6 4.4 -1.2';
    const palmNode = celShape({
      base: { type: 'path', d: `${palmOpen} Z` },
      fill: fillColor,
      outline: null,
      children: [
        { type: 'path', d: 'M -8.6 8.2 Q 0.4 10.4 9.0 8.0 L 8.6 15.0 L -7.6 15.2 Z', fill: shadowColor, alpha: 0.42 },
        { type: 'path', d: 'M 4.4 -1.2 C 5.8 2.0 8.4 5.2 9.0 9.0 L 7.4 14.8 L 5.4 14.4 C 6.4 9.4 5.4 3.8 3.2 0.2 Z', fill: shadowColor, alpha: 0.28 },
      ],
    });
    if (openWrist) palmNode.outlinePath = palmOpen;

    const thumb = buildThumbFillAndCrease([-5.5, 5.8], [-6.6, 10.6], [-0.4, 11.4], 4.8, 4.5, 3.8, fOpts);

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [
        palmNode,
        buildCurledPadFill(6.6, 14.4, 4.3, 7.8, 0.12, fOpts),
        buildCurledPadFill(2.8, 15.5, 4.7, 8.8, 0.05, fOpts),
        buildCurledPadFill(-1.4, 15.8, 4.9, 9.4, -0.02, fOpts),
        buildCurledPadFill(-5.6, 14.9, 4.9, 8.6, -0.09, fOpts),
        {
          type: 'path',
          d: 'M -8.2 10.2 Q -2.8 13.6 2.6 13.4 Q 1.8 15.4 -3.8 15.0 Q -7.6 14.6 -8.4 11.8 Z',
          fill: shadowColor,
          alpha: 0.38,
          skipOutline: true,
        },
        thumb.fillNode,
      ],
      creases: [
        // Selective internal finger separation lines (NOT closed pill boxes!)
        {
          type: 'path',
          d: 'M -3.6 13.6 C -3.8 15.8 -3.8 17.8 -3.5 19.2 ' +
             'M 0.8 13.2 C 0.9 15.8 0.9 18.0 0.7 19.6 ' +
             'M 4.9 12.6 C 5.0 15.0 4.9 17.0 4.6 18.4',
          stroke: creaseStroke,
          alpha: 0.84,
        },
        // Subtle curled fingertip upper fold line along palm hollow
        {
          type: 'path',
          d: 'M 2.0 11.4 Q 4.8 10.8 7.8 11.8',
          stroke: subtleStroke,
          alpha: 0.65,
        },
        // Clean thumb overlap crease
        thumb.creaseNode,
      ],
    });
  } else if (gesture === 'fistSide') {
    // Crisp planar anime side-view fist (matching pro anime hand construction):
    // - Dead-straight taut hypothenar palm base (+X) ending in a crisp ~100deg pinky-knuckle corner (骨点转折)
    // - Short steep pinky back facet turning smoothly into 4 tightly-stepped curled finger knuckles
    // - Deep warm recessed terracotta/peach hollow nestled cleanly inside the curled fingertips
    // - Sleek gently-curved thumb along -X with a single graceful arched thenar crease (大鱼际折线)
    const palmBaseOpen =
      'M -4.2 -1.2 ' +
      'C -5.0 1.4 -6.4 3.8 -6.8 6.8 ' +
      'C -7.0 9.6 -5.2 12.8 -2.2 15.2 ' +
      'L 2.2 18.4 ' +
      'Q 5.6 18.6 6.6 16.4 ' +
      'C 6.9 12.4 6.4 7.2 5.4 2.6 ' +
      'C 4.9 0.8 4.6 -0.3 4.4 -1.2';
    const palmNode = celShape({
      base: { type: 'path', d: `${palmBaseOpen} Z` },
      fill: fillColor,
      outline: null,
      children: [
        // Subtle warm plane shading along the taut hypothenar underside
        {
          type: 'path',
          d: 'M 4.4 -1.2 C 5.6 2.6 6.7 8.4 6.6 16.2 Q 5.8 18.2 3.2 17.8 L 2.8 16.6 C 4.8 15.4 5.4 10.6 4.8 4.8 C 4.4 2.2 3.8 0.4 3.2 -0.8 Z',
          fill: shadowColor,
          alpha: 0.24,
        },
      ],
    });
    if (openWrist) palmNode.outlinePath = palmBaseOpen;

    // 4 tight, clean planar curled-finger arches rising crisply (~98deg) from the pinky corner and stepping across the top
    const buildFacetFinger = (d, shadeD) => celShape({
      base: { type: 'path', d },
      fill: fillColor,
      outline: null,
      children: shadeD ? [{ type: 'path', d: shadeD, fill: shadowColor, alpha: 0.46 }] : [],
    });

    const fPinky = buildFacetFinger(
      'M 1.2 18.2 L 4.8 18.2 Q 6.6 17.8 6.5 15.6 L 4.6 13.6 Q 2.2 13.4 0.8 15.4 Z',
      'M 0.8 15.4 Q 2.2 13.6 4.4 13.8 L 5.0 15.4 Q 3.0 15.8 1.2 17.2 Z',
    );
    const fRing = buildFacetFinger(
      'M -1.8 17.8 L 1.8 18.2 Q 3.4 17.6 3.2 15.4 L 1.2 13.0 Q -1.0 12.8 -2.0 14.8 Z',
      'M -2.0 14.8 Q -1.0 13.0 1.0 13.2 L 1.8 15.0 Q -0.2 15.4 -1.4 16.6 Z',
    );
    const fMiddle = buildFacetFinger(
      'M -4.4 16.4 L -1.0 17.4 Q 0.6 16.8 0.6 14.4 L -1.4 12.0 Q -3.4 12.0 -4.4 13.8 Z',
      'M -4.4 13.8 Q -3.4 12.2 -1.4 12.4 L -0.4 14.2 Q -2.4 14.6 -3.8 15.6 Z',
    );
    const fIndex = buildFacetFinger(
      'M -6.2 13.8 L -3.4 15.6 Q -2.0 15.2 -2.0 13.0 L -4.0 10.4 Q -5.8 10.6 -6.6 12.2 Z',
      'M -6.6 12.2 Q -5.6 10.6 -3.8 10.8 L -2.8 12.8 Q -4.6 13.0 -5.8 13.6 Z',
    );

    // Sleek gently-tapered anime thumb flowing cleanly from top wrist (-X) to rest over the curled index
    const thumb = buildThumbFillAndCrease([-4.6, 2.2], [-6.8, 7.0], [-4.2, 11.4], 4.0, 3.3, 2.6, fOpts);

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [
        palmNode,
        fIndex,
        fMiddle,
        fRing,
        fPinky,
        // Deep warm recessed shadow cavity nestled strictly inside the tucked fingertips (creates instant 3D hollow!)
        {
          type: 'path',
          d: 'M -4.6 10.8 C -3.8 14.0 -1.2 15.8 1.8 15.4 C 3.0 15.0 3.2 13.6 1.8 12.6 C -0.2 11.4 -2.6 10.2 -4.6 10.8 Z',
          fill: shadowColor,
          alpha: 0.84,
          skipOutline: true,
        },
        {
          type: 'path',
          d: 'M -3.8 11.6 C -3.0 14.0 -0.8 15.2 1.4 14.8 C 0.2 13.2 -1.6 11.6 -3.8 11.6 Z',
          fill: blushColor,
          alpha: 0.44,
          skipOutline: true,
        },
        thumb.fillNode,
      ],
      creases: [
        // Compact crisp finger-curl divider ticks along the 4 stepped knuckles
        {
          type: 'path',
          d: 'M -4.0 13.2 L -2.2 15.0 ' +
             'M -1.4 14.2 L 0.4 16.4 ' +
             'M 1.4 14.8 L 3.0 17.0',
          stroke: creaseStroke,
          alpha: 0.86,
        },
        // Recessed tucked-fingertip contour inside the warm hollow
        {
          type: 'path',
          d: 'M -4.0 12.2 Q -1.2 14.8 2.0 14.6',
          stroke: subtleStroke,
          alpha: 0.72,
        },
        // Single graceful arched anime thenar crease (大鱼际折线) curving cleanly into the palm
        {
          type: 'path',
          d: 'M -3.2 7.0 Q -0.4 8.6 1.0 11.2',
          stroke: creaseStroke,
          alpha: 0.74,
        },
        thumb.creaseNode,
      ],
    });
  } else if (gesture === 'fistBack') {
    // Crisp planar dorsal / back-of-hand curled anime fist (手背朝外):
    // - Gentle radial wrist-heel curve on -X, crisp angular ulnar bony corner on +X
    // - 4 slender folded fingers stepping gracefully toward the middle knuckle + 3 crisp parallel valleys
    const dorsalBackOpen =
      'M -4.2 -1.2 ' +
      'C -5.6 1.2 -7.8 3.2 -8.4 6.4 ' +
      'L -7.8 13.2 ' +
      'L 6.4 13.0 ' +
      'L 8.8 7.2 ' +
      'Q 8.6 4.2 6.2 2.0 ' +
      'C 5.2 1.0 4.6 0.0 4.4 -1.2';
    const backNode = celShape({
      base: { type: 'path', d: `${dorsalBackOpen} Z` },
      fill: fillColor,
      outline: null,
      children: [
        // Crisp warm cast shadow tucked along the bent dorsal wrist crease
        {
          type: 'path',
          d: 'M -5.2 0.2 Q 0.4 2.8 5.2 0.2 L 4.4 -1.2 L -4.2 -1.2 Z',
          fill: shadowColor,
          alpha: 0.54,
        },
        // Clean planar side shading along outer ulnar/hypothenar bevel
        {
          type: 'path',
          d: 'M 4.4 -1.2 L 6.2 2.0 Q 8.6 4.2 8.8 7.2 L 6.4 13.0 L 4.8 12.4 L 6.6 7.0 Q 6.4 4.2 3.6 0.4 Z',
          fill: shadowColor,
          alpha: 0.28,
        },
        // Soft knuckle ridge blush across the dorsal knuckles
        softGlow({ cx: -0.6, cy: 12.6, rx: 6.8, ry: 2.8, color: blushColor, alpha: 0.24 }),
      ],
    });
    if (openWrist) backNode.outlinePath = dorsalBackOpen;

    // 4 crisp planar dorsal folded fingers (natural anime arch: index & pinky slightly shorter, middle tallest)
    const buildDorsalFinger = (xL, xR, yTop, yBot, slant, tipShade = 0.26) => celShape({
      base: {
        type: 'path',
        d: `M ${round2(xL)} ${round2(yTop)} ` +
           `L ${round2(xL + slant)} ${round2(yBot - 1.5)} ` +
           `Q ${round2((xL + xR) * 0.5 + slant)} ${round2(yBot + 0.7)} ${round2(xR + slant)} ${round2(yBot - 1.5)} ` +
           `L ${round2(xR)} ${round2(yTop)} Z`,
      },
      fill: fillColor,
      outline: null,
      children: [
        {
          type: 'path',
          d: `M ${round2(xL)} ${round2(yBot - 3.6)} L ${round2(xR)} ${round2(yBot - 3.6)} ` +
             `L ${round2(xR + slant)} ${round2(yBot - 1.0)} L ${round2(xL + slant)} ${round2(yBot - 1.0)} Z`,
          fill: shadowColor,
          alpha: tipShade,
        },
      ],
    });

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [
        backNode,
        buildDorsalFinger(-7.8, -3.7, 10.4, 18.0, -0.35, 0.34),
        buildDorsalFinger(-3.8, 0.4, 10.2, 19.6, -0.1, 0.28),
        buildDorsalFinger(0.3, 4.4, 10.2, 19.0, 0.15, 0.24),
        buildDorsalFinger(4.3, 8.0, 10.4, 16.8, 0.4, 0.22),
      ],
      creases: [
        // 3 crisp parallel dorsal finger-valley lines running straight from knuckles to folded finger tips
        {
          type: 'path',
          d: 'M -3.7 10.4 L -3.9 18.0 ' +
             'M 0.4 10.2 L 0.4 19.0 ' +
             'M 4.4 10.4 L 4.7 17.4',
          stroke: creaseStroke,
          alpha: 0.9,
        },
        // Delicate top-knuckle fold edge across index-middle knuckle crest (signature anime dorsal fist detail!)
        {
          type: 'path',
          d: 'M -6.8 16.6 Q -3.4 18.0 0.2 18.2',
          stroke: subtleStroke,
          alpha: 0.48,
        },
      ],
    });
  } else if (gesture === 'open') {
    // SINGLE CONTINUOUS WEBBED SILHOUETTE:
    // Slender wrist -> thenar swell -> thumb -> smooth curved tiger-mouth saddle (虎口) ->
    // 4 gracefully proportioned tapered fingers joined by real U-shaped interdigital webs (指蹼) -> hypothenar -> wrist!
    const openContour =
      'M -4.2 -1.2 ' +
      // Left wrist -> thenar eminence -> thumb outer edge -> rounded thumb tip -> inner thumb -> smooth saddle (虎口)
      'C -5.2 2.4 -7.4 5.2 -9.4 7.8 ' +
      'C -11.4 10.2 -13.4 12.6 -14.8 14.4 ' +
      'C -15.8 15.8 -14.0 17.6 -12.4 16.2 ' +
      'C -10.8 14.6 -9.4 12.8 -8.2 11.6 ' +
      'C -7.4 10.8 -6.6 11.4 -7.0 12.8 ' +
      // Index finger (slender, subtle outward angle, smooth rounded tip)
      'C -8.0 17.6 -9.2 22.8 -9.8 26.8 ' +
      'C -10.1 28.6 -7.4 29.0 -6.8 27.2 ' +
      'C -5.8 23.2 -4.8 18.6 -4.0 14.8 ' +
      // Smooth U-shaped web between index & middle
      'Q -3.4 13.8 -2.8 14.8 ' +
      // Middle finger (longest, graceful slender taper)
      'C -2.8 19.6 -2.6 25.2 -2.4 29.8 ' +
      'C -2.3 31.6 0.4 31.6 0.6 29.8 ' +
      'C 0.8 25.2 1.0 19.6 1.2 14.8 ' +
      // Smooth U-shaped web between middle & ring
      'Q 1.8 13.8 2.4 14.8 ' +
      // Ring finger
      'C 3.2 19.4 4.0 24.4 4.6 28.4 ' +
      'C 5.0 30.2 7.6 29.6 7.2 27.8 ' +
      'C 6.6 23.6 5.8 18.8 5.2 14.6 ' +
      // Smooth U-shaped web between ring & pinky
      'Q 5.6 13.6 6.2 14.4 ' +
      // Pinky finger (shorter, delicate)
      'C 7.4 17.8 8.6 21.4 9.6 24.2 ' +
      'C 10.3 25.8 12.6 24.8 11.8 23.0 ' +
      'C 10.6 19.4 9.2 15.2 8.2 11.4 ' +
      // Hypothenar curve -> slender right wrist
      'C 8.8 8.0 8.2 4.6 6.4 1.8 C 5.6 0.6 4.8 -0.4 4.4 -1.2';

    const fullNode = celShape({
      base: { type: 'path', d: `${openContour} Z` },
      fill: fillColor,
      outline: null,
      children: [
        softGlow({ cx: -0.4, cy: 10.4, rx: 6.2, ry: 4.4, color: blushColor, alpha: 0.2 }),
        softGlow({ cx: -8.3, cy: 26.8, rx: 2.0, ry: 3.0, color: blushColor, alpha: 0.18 }),
        softGlow({ cx: -0.9, cy: 29.4, rx: 2.0, ry: 3.0, color: blushColor, alpha: 0.18 }),
        softGlow({ cx: 5.9, cy: 28.0, rx: 2.0, ry: 3.0, color: blushColor, alpha: 0.18 }),
        // Soft outer-palm rim shade
        {
          type: 'path',
          d: 'M 4.4 -1.2 C 6.2 2.2 8.6 6.8 8.2 11.4 C 9.2 15.2 10.6 19.4 11.8 23.0 L 10.4 24.2 C 9.0 19.8 7.6 15.6 6.6 11.6 C 6.8 7.4 5.4 3.0 3.2 0.2 Z',
          fill: shadowColor,
          alpha: 0.28,
        },
        // Delicate low-contrast anatomical palm & thumb-pad crease hints
        { type: 'path', d: 'M -6.2 7.6 Q -3.4 9.6 -3.0 12.2', stroke: subtleStroke, alpha: 0.34 },
        { type: 'path', d: 'M -2.6 11.2 Q 1.6 10.4 5.6 11.4', stroke: subtleStroke, alpha: 0.28 },
      ],
    });
    if (openWrist) fullNode.outlinePath = openContour;

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [fullNode],
    });
  } else if (gesture === 'peace') {
    // Two-pass unified silhouette: palm + V-fingers + curled ring/pinky + thumb merge seamlessly!
    const palmOpen =
      'M -4.2 -1.2 C -5.4 2.2 -8.2 5.0 -8.8 9.2 C -9.0 11.6 -8.0 13.8 -6.0 14.8 ' +
      'L 6.6 14.4 C 8.8 13.0 9.4 10.0 8.6 7.0 C 7.8 3.8 5.6 1.6 4.4 -1.2';
    const palmNode = celShape({
      base: { type: 'path', d: `${palmOpen} Z` },
      fill: fillColor,
      outline: null,
      children: [
        softGlow({ cx: -0.4, cy: 10.8, rx: 6.0, ry: 4.2, color: blushColor, alpha: 0.18 }),
        { type: 'path', d: 'M -7.8 8.6 Q 0.4 10.6 8.6 8.4 L 8.0 14.6 L -6.8 14.8 Z', fill: shadowColor, alpha: 0.36 },
        { type: 'path', d: 'M 4.4 -1.2 C 6.2 2.4 8.6 6.2 8.6 10.2 L 7.0 14.4 L 5.0 14.0 C 6.2 9.6 5.6 4.2 3.2 0.2 Z', fill: shadowColor, alpha: 0.26 },
      ],
    });
    if (openWrist) palmNode.outlinePath = palmOpen;

    const thumb = buildThumbFillAndCrease([-6.0, 5.4], [-5.8, 10.6], [1.8, 11.4], 4.8, 4.3, 3.5, fOpts);

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [
        palmNode,
        buildFingerFillShape([-5.0, 12.8], -0.26, 17.2, 3.7, 0.04, fOpts),
        buildFingerFillShape([-1.2, 13.2], 0.08, 18.6, 3.8, -0.04, fOpts),
        buildCurledPadFill(6.4, 13.8, 4.2, 7.4, 0.12, fOpts),
        buildCurledPadFill(2.6, 14.6, 4.6, 8.2, 0.05, fOpts),
        {
          type: 'path',
          d: 'M -7.4 9.8 Q -1.6 13.2 3.6 12.8 Q 2.8 14.6 -2.6 14.2 Q -6.6 13.8 -7.6 11.4 Z',
          fill: shadowColor,
          alpha: 0.36,
          skipOutline: true,
        },
        thumb.fillNode,
      ],
      creases: [
        // Clean division between curled ring & pinky + subtle base crease under extended fingers + thumb overlap
        { type: 'path', d: 'M 4.6 12.4 C 4.8 14.6 4.8 16.4 4.5 17.8', stroke: creaseStroke, alpha: 0.82 },
        { type: 'path', d: 'M 0.6 13.4 C 0.8 15.6 0.8 17.4 0.6 18.6', stroke: creaseStroke, alpha: 0.78 },
        thumb.creaseNode,
      ],
    });
  } else if (gesture === 'point') {
    const palmOpen =
      'M -4.2 -1.2 C -5.4 2.2 -8.2 5.0 -8.8 9.2 C -9.0 11.8 -8.0 13.8 -6.0 14.8 ' +
      'L 6.6 14.4 C 8.8 13.0 9.4 10.0 8.6 7.0 C 7.8 3.8 5.6 1.6 4.4 -1.2';
    const palmNode = celShape({
      base: { type: 'path', d: `${palmOpen} Z` },
      fill: fillColor,
      outline: null,
      children: [
        softGlow({ cx: 0, cy: 10.8, rx: 6.0, ry: 4.2, color: blushColor, alpha: 0.18 }),
        { type: 'path', d: 'M -3.8 8.6 Q 2.2 10.4 8.6 8.4 L 8.0 14.6 L -3.8 14.8 Z', fill: shadowColor, alpha: 0.36 },
      ],
    });
    if (openWrist) palmNode.outlinePath = palmOpen;

    const thumb = buildThumbFillAndCrease([-6.0, 5.4], [-6.2, 10.4], [0.8, 11.2], 4.8, 4.3, 3.5, fOpts);

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [
        palmNode,
        buildFingerFillShape([-4.8, 12.6], -0.05, 18.4, 3.7, 0.03, fOpts),
        buildCurledPadFill(6.6, 13.8, 4.1, 7.4, 0.12, fOpts),
        buildCurledPadFill(2.8, 14.6, 4.5, 8.2, 0.05, fOpts),
        buildCurledPadFill(-1.0, 15.0, 4.7, 8.8, 0, fOpts),
        {
          type: 'path',
          d: 'M -7.4 9.8 Q -2.2 13.0 2.4 12.8 Q 1.6 14.6 -3.2 14.2 Q -6.6 13.6 -7.6 11.4 Z',
          fill: shadowColor,
          alpha: 0.36,
          skipOutline: true,
        },
        thumb.fillNode,
      ],
      creases: [
        {
          type: 'path',
          d: 'M -3.2 13.4 C -3.2 15.6 -3.2 17.6 -3.0 18.8 ' +
             'M 0.9 13.0 C 1.0 15.4 1.0 17.4 0.8 18.8 ' +
             'M 4.8 12.4 C 4.9 14.6 4.8 16.4 4.6 17.8',
          stroke: creaseStroke,
          alpha: 0.82,
        },
        thumb.creaseNode,
      ],
    });
  } else if (gesture === 'hold') {
    // Unified gripping hand: ONE clean outer silhouette around palm + 4 wrapped fingers + opposing thumb,
    // with ONLY sleek tapered horizontal finger creases inside (NO stacked pill outlines!)
    const palmOpen =
      'M -4.2 -1.2 C -6.2 2.2 -8.4 5.4 -8.6 9.6 C -8.8 13.4 -7.0 16.6 -4.0 17.8 ' +
      'L 5.0 16.8 C 8.2 15.0 9.2 11.2 8.4 7.4 C 7.6 4.0 5.8 1.6 4.4 -1.2';
    const palmNode = celShape({
      base: { type: 'path', d: `${palmOpen} Z` },
      fill: fillColor,
      outline: null,
      children: [
        { type: 'ellipse', cx: 0.4, cy: 11.2, rx: 5.4, ry: 4.8, fill: shadowColor, alpha: 0.48 },
      ],
    });
    if (openWrist) palmNode.outlinePath = palmOpen;

    const thumb = buildThumbFillAndCrease([-5.6, 4.6], [-4.0, 8.2], [3.8, 7.6], 4.8, 4.3, 3.6, fOpts);

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [
        palmNode,
        buildCurledPadFill(0.6, 17.8, 10.6, 4.0, -0.05, fOpts),
        buildCurledPadFill(0.8, 14.8, 11.4, 4.2, -0.03, fOpts),
        buildCurledPadFill(0.6, 11.8, 11.2, 4.2, -0.02, fOpts),
        {
          type: 'path',
          d: 'M -6.8 7.6 Q -1.0 10.4 4.8 9.4 L 4.4 11.0 Q -1.6 11.6 -7.0 9.4 Z',
          fill: shadowColor,
          alpha: 0.36,
          skipOutline: true,
        },
        thumb.fillNode,
      ],
      creases: [
        // Sleek selective horizontal separation lines between the stacked wrapped fingers
        {
          type: 'path',
          d: 'M -4.2 13.4 Q 0.8 13.9 5.4 13.2 M -4.0 16.4 Q 0.8 16.9 5.0 16.2',
          stroke: creaseStroke,
          alpha: 0.82,
        },
        thumb.creaseNode,
      ],
    });
  } else {
    // Default `relax`: SINGLE CONTINUOUS RESTING ANIME HAND CONTOUR
    // Graceful slender wrist -> relaxed opposing thumb -> 4 softly nestled tapered fingers -> outer palm -> wrist!
    const relaxContour =
      'M -4.2 -1.2 ' +
      // Left wrist -> relaxed thumb resting gently alongside palm
      'C -5.4 2.4 -7.2 5.4 -8.2 8.8 ' +
      'C -9.0 11.6 -9.0 14.4 -8.4 16.8 ' +
      'C -8.0 18.2 -5.8 18.0 -5.6 16.4 ' +
      // Smooth notch into index finger
      'C -5.4 15.2 -5.2 14.2 -5.0 13.8 ' +
      // Index finger (gently curved inward)
      'C -5.2 18.2 -5.0 23.0 -4.6 26.6 ' +
      'C -4.4 28.4 -1.8 28.4 -1.6 26.6 ' +
      // Seamless nestle into middle finger (longest)
      'C -1.4 24.4 -1.4 22.8 -1.2 22.0 ' +
      'C -1.2 25.0 -1.0 27.8 -0.6 29.8 ' +
      'C -0.3 31.6 2.2 31.4 2.4 29.6 ' +
      // Ring finger nestled beside middle
      'C 2.6 27.4 2.8 25.4 3.0 23.8 ' +
      'C 3.2 25.8 3.6 27.4 4.2 28.4 ' +
      'C 5.0 29.6 6.8 28.6 6.6 26.8 ' +
      // Pinky tucked smoothly along right side -> slender wrist
      'C 6.6 23.8 6.8 20.6 7.0 18.0 ' +
      'C 7.4 15.6 7.8 12.6 7.8 9.4 ' +
      'C 7.8 6.0 6.8 2.8 5.4 0.4 C 5.0 -0.2 4.6 -0.8 4.4 -1.2';

    const relaxNode = celShape({
      base: { type: 'path', d: `${relaxContour} Z` },
      fill: fillColor,
      outline: null,
      children: [
        softGlow({ cx: -0.4, cy: 11.2, rx: 5.4, ry: 4.4, color: blushColor, alpha: 0.18 }),
        softGlow({ cx: 0.8, cy: 29.2, rx: 2.2, ry: 3.0, color: blushColor, alpha: 0.18 }),
        {
          type: 'path',
          d: 'M 4.4 -1.2 C 6.2 2.4 7.8 6.8 7.8 10.6 C 7.4 16.4 6.6 22.8 6.4 27.2 L 4.8 27.8 C 5.2 22.0 5.6 15.8 5.8 10.6 C 5.6 6.2 4.8 2.4 3.2 0.2 Z',
          fill: shadowColor,
          alpha: 0.28,
        },
      ],
    });
    if (openWrist) relaxNode.outlinePath = relaxContour;

    handNode = outlineGroup({
      outline: outlineSpec,
      children: [relaxNode],
      creases: [
        // Only delicate selective separation creases between the 4 nestled resting fingers + thumb pad
        {
          type: 'path',
          d: 'M -5.4 10.6 C -5.2 12.2 -5.1 13.6 -5.0 14.8 ' +
             'M -1.4 14.6 C -1.4 17.6 -1.4 20.6 -1.4 23.2 ' +
             'M 2.6 14.8 C 2.8 17.8 2.8 21.0 2.8 24.4 ' +
             'M 5.4 15.8 C 5.6 18.2 5.8 20.6 5.8 23.0',
          stroke: creaseStroke,
          alpha: 0.78,
        },
      ],
    });
  }

  return {
    type: 'group',
    x: round2(wrist[0]),
    y: round2(wrist[1]),
    rotation,
    scaleX: scale * side,
    scaleY: scale,
    children: [handNode],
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
