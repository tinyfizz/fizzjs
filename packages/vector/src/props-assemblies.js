// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Layer 2 Hard-Surface Semantic Prop Assemblies: buildings, roofs, wheels, vehicles, containers, tools, furniture.

import { celShape, hatchRegion } from './index.js';
import { radialCluster, taperBlade } from './organic.js';
import { celBox, bevelPanel, celCylinder, materialPattern } from './props-primitives.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

function clamp(value, minVal, maxVal) {
  return value < minVal ? minVal : value > maxVal ? maxVal : value;
}

/**
 * 2.5D pitched gable roof with eaves cast shadow, tile rows, and optional chimney.
 */
export function celRoof(options = {}) {
  const x = Number(options.x) || 0;
  const y = Number(options.y) || 0;
  const width = Math.max(24, Number.isFinite(options.width) ? options.width : 96);
  const height = Math.max(16, Number.isFinite(options.height) ? options.height : 44);
  const depthX = Number.isFinite(options.depthX) ? options.depthX : Math.round(width * 0.28);
  const depthY = Number.isFinite(options.depthY) ? options.depthY : Math.round(height * 0.45);
  const overhang = Number.isFinite(options.overhang) ? options.overhang : 8;
  const fill = options.fill || '$roof';
  const shadow = options.shadow || '$roofShadow';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 2.0;

  const frontApex = [x + width * 0.5, y - height];
  const backApex = [frontApex[0] + depthX, frontApex[1] - depthY];
  const fL = [x - overhang, y + 4];
  const fR = [x + width + overhang, y + 4];
  const bR = [fR[0] + depthX, fR[1] - depthY];

  const slopeD =
    `M ${round2(frontApex[0])} ${round2(frontApex[1])} L ${round2(backApex[0])} ${round2(backApex[1])} ` +
    `L ${round2(bR[0])} ${round2(bR[1])} L ${round2(fR[0])} ${round2(fR[1])} Z`;
  const gableD =
    `M ${round2(fL[0])} ${round2(fL[1])} L ${round2(frontApex[0])} ${round2(frontApex[1])} ` +
    `L ${round2(fR[0])} ${round2(fR[1])} Z`;

  const slopeChildren = [
    materialPattern({
      kind: 'brick',
      x: Math.min(frontApex[0], fR[0]),
      y: backApex[1],
      width: (bR[0] - frontApex[0]) + 8,
      height: (fR[1] - backApex[1]) + 8,
      rows: 4,
      cols: 4,
      color: shadow,
      alpha: 0.45,
    }),
  ];
  if (options.hatch) {
    slopeChildren.push(hatchRegion({ shape: { type: 'path', d: slopeD }, angle: -42, gap: 4.2, color: lineColor }));
  }

  const children = [];
  if (options.chimney) {
    children.push(celBox({
      x: frontApex[0] + width * 0.22,
      y: frontApex[1] - 12,
      width: 14,
      height: 22,
      depthX: 6,
      depthY: 5,
      frontFill: '$secondary',
      topFill: '$primaryTop',
      sideFill: '$secondaryDark',
      lineColor,
      outlineWidth: lineWidth * 0.85,
    }));
  }

  children.push(
    // Eaves shadow band directly under front gable
    {
      type: 'path',
      d: `M ${round2(x)} ${round2(y + 1)} L ${round2(x + width)} ${round2(y + 1)} L ${round2(x + width)} ${round2(y + 9)} L ${round2(x)} ${round2(y + 9)} Z`,
      fill: '$primarySide',
      alpha: 0.55,
    },
    celShape({
      base: { type: 'path', d: slopeD },
      fill: shadow,
      outline: { color: lineColor, width: lineWidth },
      children: slopeChildren,
    }),
    celShape({
      base: { type: 'path', d: gableD },
      fill: '$primary',
      outline: { color: lineColor, width: lineWidth },
      children: [
        {
          type: 'path',
          d: `M ${round2(frontApex[0])} ${round2(frontApex[1])} L ${round2(fR[0])} ${round2(fR[1])} L ${round2(frontApex[0])} ${round2(fR[1])} Z`,
          fill: '$primarySide',
          alpha: 0.35,
        },
      ],
    }),
    // Crisp roof trim bargeboard along front gable V
    {
      type: 'path',
      d: `M ${round2(fL[0])} ${round2(fL[1])} L ${round2(frontApex[0])} ${round2(frontApex[1])} L ${round2(fR[0])} ${round2(fR[1])}`,
      fill: null,
      stroke: { color: fill, width: 5.5 },
    },
    {
      type: 'path',
      d: `M ${round2(fL[0])} ${round2(fL[1])} L ${round2(frontApex[0])} ${round2(frontApex[1])} L ${round2(fR[0])} ${round2(fR[1])}`,
      fill: null,
      stroke: { color: lineColor, width: lineWidth },
    },
  );

  return { type: 'group', children };
}

/**
 * Parametric 2.5D cel-shaded building (`cottage`, `shop`, `tower`) with multi-floor layout and day/night `$windowGlow`.
 */
export function celBuilding(options = {}) {
  const x = Number(options.x) || 0;
  const y = Number(options.y) || 0;
  const width = Math.max(48, Number.isFinite(options.width) ? options.width : 92);
  const floors = Math.max(1, Math.min(4, Math.round(Number(options.floors) || 1)));
  const floorH = Number.isFinite(options.floorHeight) ? options.floorHeight : 48;
  const height = floors * floorH;
  const depthX = Number.isFinite(options.depthX) ? options.depthX : Math.round(width * 0.28);
  const depthY = Number.isFinite(options.depthY) ? options.depthY : Math.round(width * 0.16);
  const style = options.style || 'cottage';
  const lineColor = options.lineColor || '$line';
  const useHatch = Boolean(options.hatch);

  const frontChildren = [
    materialPattern({
      kind: style === 'tower' ? 'brick' : 'wood',
      x,
      y,
      width,
      height,
      rows: floors * 3,
      cols: 4,
      color: '$primarySide',
      alpha: style === 'cottage' ? 0.22 : 0.36,
    }),
  ];

  // Ground-floor door
  const doorW = Math.min(24, width * 0.26);
  const doorH = Math.min(34, floorH * 0.72);
  const doorX = x + width * 0.5 - doorW * 0.5;
  const doorY = y + height - doorH;
  frontChildren.push(
    bevelPanel({
      x: doorX,
      y: doorY,
      width: doorW,
      height: doorH,
      radius: 4,
      fill: '$secondary',
      lineColor,
      outlineWidth: 1.6,
      inset: 3,
      insetFill: '$secondaryDark',
    }),
    { type: 'ellipse', cx: round2(doorX + doorW * 0.74), cy: round2(doorY + doorH * 0.55), rx: 1.8, ry: 1.8, fill: '$accent' },
  );

  // Shop striped awning above ground floor
  if (style === 'shop') {
    const awY = doorY - 10;
    frontChildren.push(bevelPanel({
      x: x + 4,
      y: awY,
      width: width - 8,
      height: 12,
      radius: 3,
      fill: '$accent',
      lineColor,
      outlineWidth: 1.5,
      children: [
        { type: 'path', d: `M ${round2(x + width * 0.25)} ${round2(awY)} L ${round2(x + width * 0.38)} ${round2(awY)} L ${round2(x + width * 0.38)} ${round2(awY + 12)} L ${round2(x + width * 0.25)} ${round2(awY + 12)} Z`, fill: '#ffffff', alpha: 0.85 },
        { type: 'path', d: `M ${round2(x + width * 0.62)} ${round2(awY)} L ${round2(x + width * 0.75)} ${round2(awY)} L ${round2(x + width * 0.75)} ${round2(awY + 12)} L ${round2(x + width * 0.62)} ${round2(awY + 12)} Z`, fill: '#ffffff', alpha: 0.85 },
      ],
    }));
  }

  // Windows across floors (automatically light up when using `cozyNight` palette!)
  const winW = Math.min(19, width * 0.21);
  const winH = Math.min(19, floorH * 0.42);
  for (let f = 0; f < floors; f++) {
    const wy = y + f * floorH + floorH * 0.24;
    const isGround = f === floors - 1;
    const xs = isGround || width < 105
      ? [x + width * 0.14, x + width * 0.86 - winW]
      : [x + width * 0.12, x + width * 0.5 - winW * 0.5, x + width * 0.88 - winW];
    for (let i = 0; i < xs.length; i++) {
      if (isGround && style === 'tower') continue;
      const wx = xs[i];
      frontChildren.push(bevelPanel({
        x: wx,
        y: wy,
        width: winW,
        height: winH,
        radius: 3,
        fill: '$windowGlow',
        lineColor,
        outlineWidth: 1.5,
        glint: true,
        children: [
          {
            type: 'path',
            d: `M ${round2(wx + winW * 0.5)} ${round2(wy)} L ${round2(wx + winW * 0.5)} ${round2(wy + winH)} ` +
               `M ${round2(wx)} ${round2(wy + winH * 0.5)} L ${round2(wx + winW)} ${round2(wy + winH * 0.5)}`,
            fill: null,
            stroke: { color: lineColor, width: 1.2 },
          },
        ],
      }));
    }
  }

  const body = celBox({
    x,
    y,
    width,
    height,
    depthX,
    depthY,
    frontChildren,
    hatch: useHatch,
    lineColor,
  });

  const roof = celRoof({
    x,
    y,
    width,
    height: style === 'tower' ? width * 0.72 : Math.min(46, width * 0.44),
    depthX,
    depthY,
    chimney: style === 'cottage',
    hatch: useHatch,
    lineColor,
  });

  return {
    type: 'group',
    children: [
      { type: 'ellipse', cx: round2(x + width * 0.58), cy: round2(y + height + 3), rx: round2(width * 0.65), ry: 8, fill: '$line', alpha: 0.16 },
      body,
      roof,
    ],
  };
}

/**
 * Independent rotatable cel-shaded wheel (`radialCluster` spokes + tire + specular rim) ready to mount on `Rig2D`.
 */
export function celWheel(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Math.max(8, Number.isFinite(options.radius) ? options.radius : 18);
  const spokes = Math.max(3, Math.round(Number(options.spokes) || 5));
  const tireColor = options.tireColor || '$tire';
  const rimColor = options.rimColor || '$rim';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.9;

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation: Number(options.rotation) || 0,
    children: [
      celShape({
        base: { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius), ry: round2(radius) },
        fill: tireColor,
        outline: { color: lineColor, width: lineWidth },
        children: [
          { type: 'ellipse', cx: round2(-radius * 0.25), cy: round2(-radius * 0.28), rx: round2(radius * 0.55), ry: round2(radius * 0.26), rotation: -0.5, fill: '#ffffff', alpha: 0.18 },
        ],
      }),
      celShape({
        base: { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.58), ry: round2(radius * 0.58) },
        fill: rimColor,
        outline: { color: lineColor, width: lineWidth * 0.85 },
        children: [
          radialCluster({
            cx: 0,
            cy: 0,
            count: spokes,
            radius: 0,
            buildItem({ angle }) {
              return {
                type: 'path',
                d: `M 0 0 L ${round2(Math.cos(angle) * radius * 0.56)} ${round2(Math.sin(angle) * radius * 0.56)}`,
                fill: null,
                stroke: { color: lineColor, width: 1.8 },
              };
            },
          }),
          { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.18), ry: round2(radius * 0.18), fill: '$accent', stroke: { color: lineColor, width: 1.2 } },
        ],
      }),
    ],
  };
}

/**
 * Stylized cel-shaded vehicle (`car`, `truck`, `boat`) with beveled glass windows, headlights, and wheel anchors.
 */
export function celVehicle(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'car';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const bodyColor = options.bodyColor || '$accent';
  const bodyShadow = options.bodyShadow || '$accentDark';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 2.0;

  if (kind === 'boat') {
    const hullD = 'M -64 -4 L 68 -4 C 60 18 44 26 24 26 L -38 26 C -52 26 -60 16 -64 -4 Z';
    return {
      type: 'group',
      x: round2(cx),
      y: round2(cy),
      scaleX: scale,
      scaleY: scale,
      children: [
        // Mast + billowing cel sail
        { type: 'path', d: 'M -4 -4 L -4 -66', fill: null, stroke: { color: '$secondaryDark', width: 4 } },
        celShape({
          base: { type: 'path', d: 'M -2 -62 C 26 -54 44 -32 42 -10 Q 16 -14 -2 -10 Z' },
          fill: '#ffffff',
          outline: { color: lineColor, width: lineWidth * 0.9 },
          children: [
            { type: 'path', d: 'M -4 -22 Q 20 -20 44 -12 L 44 -6 L -4 -6 Z', fill: '$glass', alpha: 0.5 },
            { type: 'path', d: 'M -2 -44 L 32 -36 L 34 -28 L -2 -36 Z', fill: bodyColor, alpha: 0.85 },
          ],
        }),
        // Flag pennant
        { type: 'path', d: 'M -4 -66 L 14 -61 L -4 -56 Z', fill: bodyColor, stroke: { color: lineColor, width: 1.2 } },
        // Boat hull + stripe + portholes
        celShape({
          base: { type: 'path', d: hullD },
          fill: '$primary',
          outline: { color: lineColor, width: lineWidth },
          children: [
            { type: 'path', d: 'M -66 10 L 70 10 L 70 30 L -66 30 Z', fill: bodyColor },
            { type: 'path', d: 'M -66 18 L 70 18 L 70 30 L -66 30 Z', fill: bodyShadow, alpha: 0.6 },
            { type: 'ellipse', cx: -22, cy: 3, rx: 5, ry: 5, fill: '$glass', stroke: { color: lineColor, width: 1.3 } },
            { type: 'ellipse', cx: 6, cy: 3, rx: 5, ry: 5, fill: '$glass', stroke: { color: lineColor, width: 1.3 } },
          ],
        }),
      ],
      anchors: { wheels: [] },
    };
  }

  if (kind === 'truck') {
    const cabD = 'M 14 -36 L 44 -36 C 54 -36 60 -24 62 -10 L 72 -6 C 75 -4 76 2 76 14 L 14 14 Z';
    const w1 = [-38, 16];
    const w2 = [46, 16];
    return {
      type: 'group',
      x: round2(cx),
      y: round2(cy),
      scaleX: scale,
      scaleY: scale,
      children: [
        { type: 'ellipse', cx: 4, cy: 31, rx: 78, ry: 7, fill: lineColor, alpha: 0.16 },
        // Cargo box
        bevelPanel({
          x: -72,
          y: -48,
          width: 84,
          height: 60,
          radius: 5,
          fill: '$primary',
          lineColor,
          outlineWidth: lineWidth,
          children: [
            { type: 'path', d: 'M -74 -6 L 14 -6 L 14 14 L -74 14 Z', fill: '$primarySide', alpha: 0.65 },
            ...(options.hatch ? [hatchRegion({ shape: { type: 'path', d: 'M -72 -6 L 12 -6 L 12 12 L -72 12 Z' }, angle: -45, gap: 4, color: lineColor })] : []),
          ],
        }),
        // Cab
        celShape({
          base: { type: 'path', d: cabD },
          fill: bodyColor,
          outline: { color: lineColor, width: lineWidth },
          children: [
            { type: 'path', d: 'M 12 2 L 78 2 L 78 16 L 12 16 Z', fill: bodyShadow, alpha: 0.62 },
            bevelPanel({ x: 24, y: -30, width: 30, height: 18, radius: 4, fill: '$glass', lineColor, outlineWidth: 1.5, glint: true }),
            { type: 'ellipse', cx: 71, cy: 1, rx: 4, ry: 5, fill: '$windowGlow', stroke: { color: lineColor, width: 1.2 } },
          ],
        }),
        celWheel({ cx: w1[0], cy: w1[1], radius: 16, spokes: 5, lineColor }),
        celWheel({ cx: w2[0], cy: w2[1], radius: 16, spokes: 5, lineColor }),
      ],
      anchors: { wheels: [w1, w2] },
    };
  }

  // Stylized compact anime car
  const carD =
    'M -68 12 C -70 0 -64 -10 -48 -12 L -30 -34 C -24 -40 -14 -42 10 -42 ' +
    'C 26 -42 36 -32 46 -12 L 64 -8 C 72 -6 74 2 74 12 C 74 18 70 20 64 20 L -62 20 C -68 20 -68 16 -68 12 Z';
  const w1 = [-40, 20];
  const w2 = [42, 20];
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      { type: 'ellipse', cx: 2, cy: 35, rx: 74, ry: 7, fill: lineColor, alpha: 0.16 },
      celShape({
        base: { type: 'path', d: carD },
        fill: bodyColor,
        outline: { color: lineColor, width: lineWidth },
        children: [
          { type: 'path', d: 'M -72 6 L 78 6 L 78 24 L -72 24 Z', fill: bodyShadow, alpha: 0.65 },
          // Side windows
          bevelPanel({ x: -28, y: -35, width: 26, height: 19, radius: 4, fill: '$glass', lineColor, outlineWidth: 1.5, glint: true }),
          bevelPanel({ x: 3, y: -35, width: 32, height: 19, radius: 4, fill: '$glass', lineColor, outlineWidth: 1.5, glint: true }),
          // Headlight & taillight
          { type: 'ellipse', cx: 68, cy: 2, rx: 5.5, ry: 4.5, fill: '$windowGlow', stroke: { color: lineColor, width: 1.3 } },
          { type: 'ellipse', cx: -65, cy: 1, rx: 4, ry: 4.5, fill: '$roof', stroke: { color: lineColor, width: 1.2 } },
          ...(options.hatch ? [hatchRegion({ shape: { type: 'path', d: 'M -70 6 L 74 6 L 74 20 L -70 20 Z' }, angle: -42, gap: 4.2, color: lineColor })] : []),
        ],
      }),
      celWheel({ cx: w1[0], cy: w1[1], radius: 16, spokes: 5, lineColor }),
      celWheel({ cx: w2[0], cy: w2[1], radius: 16, spokes: 5, lineColor }),
    ],
    anchors: { wheels: [w1, w2] },
  };
}

/**
 * Interactive game container (`crate`, `chest` with animated `openness` 0..1, or `barrel`).
 */
export function celContainer(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'crate';
  const size = Math.max(24, Number.isFinite(options.size) ? options.size : 56);
  const openness = clamp(Number(options.openness) || 0, 0, 1);
  const lineColor = options.lineColor || '$line';

  if (kind === 'barrel') {
    return {
      type: 'group',
      x: round2(cx),
      y: round2(cy),
      children: [
        { type: 'ellipse', cx: 0, cy: round2(size * 0.54), rx: round2(size * 0.44), ry: 6, fill: lineColor, alpha: 0.16 },
        celCylinder({
          cx: 0,
          cy: round2(-size * 0.45),
          rx: size * 0.36,
          ry: size * 0.13,
          height: size * 0.92,
          bulge: size * 0.10,
          bands: [
            { t: 0.24, width: 6, fill: '$secondary' },
            { t: 0.76, width: 6, fill: '$secondary' },
          ],
          lineColor,
        }),
      ],
    };
  }

  if (kind === 'chest') {
    const w = size * 1.18;
    const h = size * 0.56;
    const lidH = size * 0.36;
    const liftY = openness * lidH * 0.88;
    const children = [
      { type: 'ellipse', cx: 0, cy: round2(h * 0.56), rx: round2(w * 0.56), ry: 7, fill: lineColor, alpha: 0.18 },
    ];
    // Open interior treasure glow!
    if (openness > 0.05) {
      children.push(
        {
          type: 'path',
          d: `M ${round2(-w * 0.46)} ${round2(-h * 0.5)} L ${round2(w * 0.46)} ${round2(-h * 0.5)} ` +
             `L ${round2(w * 0.46)} ${round2(-h * 0.5 - liftY * 0.7)} L ${round2(-w * 0.46)} ${round2(-h * 0.5 - liftY * 0.7)} Z`,
          fill: '$secondaryDark',
          stroke: { color: lineColor, width: 1.6 },
        },
        {
          type: 'ellipse',
          cx: 0,
          cy: round2(-h * 0.52),
          rx: round2(w * 0.55),
          ry: round2(size * (0.28 + openness * 0.32)),
          fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#fff7b2', 0.9 * openness], [0.55, '$accent', 0.45 * openness], [1, '$accent', 0]] },
        },
      );
    }
    // Arched chest lid (lifts up as `openness` increases)
    const lidBaseY = -h * 0.48 - liftY;
    children.push(celShape({
      base: {
        type: 'path',
        d: `M ${round2(-w * 0.52)} ${round2(lidBaseY)} C ${round2(-w * 0.50)} ${round2(lidBaseY - lidH * 1.1)} ` +
           `${round2(w * 0.50)} ${round2(lidBaseY - lidH * 1.1)} ${round2(w * 0.52)} ${round2(lidBaseY)} Z`,
      },
      fill: '$primaryTop',
      outline: { color: lineColor, width: 2.0 },
      children: [
        materialPattern({ kind: 'wood', x: -w * 0.5, y: lidBaseY - lidH, width: w, height: lidH, rows: 2 }),
        { type: 'path', d: `M ${round2(-w * 0.34)} ${round2(lidBaseY - lidH)} L ${round2(-w * 0.24)} ${round2(lidBaseY - lidH)} L ${round2(-w * 0.24)} ${round2(lidBaseY + 2)} L ${round2(-w * 0.34)} ${round2(lidBaseY + 2)} Z`, fill: '$accent', stroke: { color: lineColor, width: 1.2 } },
        { type: 'path', d: `M ${round2(w * 0.24)} ${round2(lidBaseY - lidH)} L ${round2(w * 0.34)} ${round2(lidBaseY - lidH)} L ${round2(w * 0.34)} ${round2(lidBaseY + 2)} L ${round2(w * 0.24)} ${round2(lidBaseY + 2)} Z`, fill: '$accent', stroke: { color: lineColor, width: 1.2 } },
      ],
    }));
    // Chest base box + golden lock clasp
    children.push(
      bevelPanel({
        x: -w * 0.5,
        y: -h * 0.48,
        width: w,
        height: h,
        radius: 4,
        fill: '$primary',
        lineColor,
        outlineWidth: 2.0,
        children: [
          materialPattern({ kind: 'wood', x: -w * 0.5, y: -h * 0.48, width: w, height: h, rows: 3 }),
          { type: 'path', d: `M ${round2(-w * 0.34)} ${round2(-h * 0.5)} L ${round2(-w * 0.24)} ${round2(-h * 0.5)} L ${round2(-w * 0.24)} ${round2(h * 0.55)} L ${round2(-w * 0.34)} ${round2(h * 0.55)} Z`, fill: '$accent', stroke: { color: lineColor, width: 1.2 } },
          { type: 'path', d: `M ${round2(w * 0.24)} ${round2(-h * 0.5)} L ${round2(w * 0.34)} ${round2(-h * 0.5)} L ${round2(w * 0.34)} ${round2(h * 0.55)} L ${round2(w * 0.24)} ${round2(h * 0.55)} Z`, fill: '$accent', stroke: { color: lineColor, width: 1.2 } },
        ],
      }),
      bevelPanel({
        x: -7,
        y: -h * 0.54,
        width: 14,
        height: 15,
        radius: 3,
        fill: '$accent',
        lineColor,
        outlineWidth: 1.5,
        children: [{ type: 'ellipse', cx: 0, cy: round2(-h * 0.54 + 7.5), rx: 2.2, ry: 3.0, fill: lineColor }],
      }),
    );
    return { type: 'group', x: round2(cx), y: round2(cy), children };
  }

  // Default 2.5D wooden crate with framed diagonal cross-brace
  const half = size * 0.5;
  const frontChildren = [
    materialPattern({ kind: 'wood', x: -half, y: -half, width: size, height: size, rows: 4 }),
    {
      type: 'path',
      d: `M ${round2(-half + 7)} ${round2(-half + 7)} L ${round2(half - 7)} ${round2(half - 7)} ` +
         `M ${round2(half - 7)} ${round2(-half + 7)} L ${round2(-half + 7)} ${round2(half - 7)}`,
      fill: null,
      stroke: { color: lineColor, width: 7.2 },
    },
    {
      type: 'path',
      d: `M ${round2(-half + 7)} ${round2(-half + 7)} L ${round2(half - 7)} ${round2(half - 7)} ` +
         `M ${round2(half - 7)} ${round2(-half + 7)} L ${round2(-half + 7)} ${round2(half - 7)}`,
      fill: null,
      stroke: { color: '$primaryTop', width: 4.4 },
    },
    bevelPanel({ x: -half + 6, y: -half + 6, width: size - 12, height: size - 12, radius: 1, fill: null, lineColor, outlineWidth: 1.5 }),
  ];

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children: [
      celBox({
        x: -half,
        y: -half,
        width: size,
        height: size,
        depthX: Math.round(size * 0.28),
        depthY: Math.round(size * 0.24),
        frontChildren,
        lineColor,
      }),
    ],
  };
}

/**
 * Handheld game tool or weapon (`sword`, `hammer`, `pickaxe`, `wrench`, `staff`).
 * Exports `.anchors.grip` (`[x, y]`) to dock cleanly into `animeHand({ gesture: 'hold' })`.
 */
export function celTool(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'sword';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number(options.rotation) || 0;
  const lineColor = options.lineColor || '$line';
  const children = [];

  if (kind === 'hammer') {
    children.push(
      bevelPanel({ x: -4.5, y: -18, width: 9, height: 52, radius: 3, fill: '$primary', lineColor, outlineWidth: 1.7 }),
      bevelPanel({ x: -24, y: -38, width: 48, height: 24, radius: 4, chamfer: true, fill: '$secondary', lineColor, outlineWidth: 2.0, children: [materialPattern({ kind: 'metal', x: -24, y: -38, width: 48, height: 24 })] }),
    );
  } else if (kind === 'pickaxe') {
    children.push(
      bevelPanel({ x: -4, y: -22, width: 8, height: 56, radius: 3, fill: '$primary', lineColor, outlineWidth: 1.7 }),
      celShape({
        base: { type: 'path', d: 'M -34 -12 Q -16 -32 0 -30 Q 16 -32 34 -12 Q 16 -22 0 -20 Q -16 -22 -34 -12 Z' },
        fill: '$secondary',
        outline: { color: lineColor, width: 1.9 },
        children: [{ type: 'path', d: 'M -30 -16 Q 0 -31 30 -16 L 26 -22 Q 0 -34 -26 -22 Z', fill: '$primaryHi', alpha: 0.65 }],
      }),
    );
  } else if (kind === 'wrench') {
    children.push(celShape({
      base: {
        type: 'path',
        d: 'M -5 30 L -5 -14 C -14 -17 -18 -27 -13 -35 L -6 -26 L 6 -26 L 13 -35 C 18 -27 14 -17 5 -14 L 5 30 C 5 35 -5 35 -5 30 Z',
      },
      fill: '$secondary',
      outline: { color: lineColor, width: 1.9 },
      children: [materialPattern({ kind: 'metal', x: -16, y: -36, width: 32, height: 70 })],
    }));
  } else if (kind === 'staff') {
    children.push(
      bevelPanel({ x: -3.8, y: -24, width: 7.6, height: 64, radius: 3, fill: '$primary', lineColor, outlineWidth: 1.7 }),
      celShape({
        base: { type: 'ellipse', cx: 0, cy: -34, rx: 14, ry: 14 },
        fill: { type: 'radial', cx: 0.4, cy: 0.35, r: 0.6, stops: [[0, '#ffffff'], [0.45, '$glass'], [1, '$accent']] },
        outline: { color: lineColor, width: 1.8 },
      }),
      { type: 'path', d: 'M -12 -20 Q 0 -14 12 -20', fill: null, stroke: { color: '$accent', width: 4 } },
    );
  } else {
    // Classic fantasy anime sword
    children.push(
      taperBlade({
        root: [0, 8],
        tip: [0, -48],
        widthRoot: 14,
        widthMid: 15,
        tipShape: 'sharp',
        openRoot: false,
        fill: '$rim',
        outlineColor: lineColor,
        outlineWidth: 1.8,
        vein: '$secondary',
      }),
      bevelPanel({ x: -18, y: 6, width: 36, height: 7, radius: 2, fill: '$accent', lineColor, outlineWidth: 1.6 }),
      bevelPanel({ x: -4, y: 13, width: 8, height: 18, radius: 2, fill: '$secondaryDark', lineColor, outlineWidth: 1.5 }),
      { type: 'ellipse', cx: 0, cy: 33, rx: 5.5, ry: 5.5, fill: '$accent', stroke: { color: lineColor, width: 1.5 } },
    );
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX: scale,
    scaleY: scale,
    children,
    anchors: {
      grip: [round2(cx), round2(cy + 20 * scale)],
    },
  };
}

/**
 * Clean 2.5D/front cel-shaded indoor furniture (`table`, `chair`, `lamp`).
 */
export function celFurniture(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'table';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const lineColor = options.lineColor || '$line';
  const children = [];

  if (kind === 'chair') {
    children.push(
      // Back legs
      bevelPanel({ x: -20, y: -36, width: 7, height: 68, radius: 2, fill: '$primarySide', lineColor, outlineWidth: 1.6 }),
      bevelPanel({ x: 13, y: -36, width: 7, height: 68, radius: 2, fill: '$primarySide', lineColor, outlineWidth: 1.6 }),
      // Backrest slats
      bevelPanel({ x: -20, y: -34, width: 40, height: 12, radius: 3, fill: '$primary', lineColor, outlineWidth: 1.7 }),
      bevelPanel({ x: -18, y: -18, width: 36, height: 8, radius: 2, fill: '$primary', lineColor, outlineWidth: 1.5 }),
      // Seat cushion box
      celBox({ x: -22, y: 0, width: 44, height: 8, depthX: 8, depthY: 6, lineColor, outlineWidth: 1.7 }),
      // Front legs
      bevelPanel({ x: -21, y: 8, width: 7, height: 28, radius: 2, fill: '$primary', lineColor, outlineWidth: 1.6 }),
      bevelPanel({ x: 14, y: 8, width: 7, height: 28, radius: 2, fill: '$primary', lineColor, outlineWidth: 1.6 }),
    );
  } else if (kind === 'lamp') {
    children.push(
      // Warm light cone
      {
        type: 'path',
        d: 'M -18 -12 L 18 -12 L 38 42 L -38 42 Z',
        fill: { type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, '$windowGlow', 0.55], [1, '$windowGlow', 0]] },
      },
      // Stand & base
      celCylinder({ cx: 0, cy: 26, rx: 16, ry: 5, height: 8, fill: '$secondary', topFill: '$rim', shadow: '$secondaryDark', lineColor, outlineWidth: 1.6 }),
      bevelPanel({ x: -3, y: -12, width: 6, height: 40, radius: 2, fill: '$secondary', lineColor, outlineWidth: 1.5 }),
      // Tapered shade
      celCylinder({ cx: 0, cy: -42, rx: 24, ry: 6, topScale: 0.58, height: 30, fill: '$accent', topFill: '$windowGlow', shadow: '$accentDark', lineColor, outlineWidth: 1.8 }),
    );
  } else {
    // Cozy wooden 2.5D table
    children.push(
      { type: 'ellipse', cx: 6, cy: 36, rx: 56, ry: 8, fill: lineColor, alpha: 0.14 },
      bevelPanel({ x: -32, y: -2, width: 8, height: 34, radius: 2, fill: '$primarySide', lineColor, outlineWidth: 1.6 }),
      bevelPanel({ x: 38, y: -2, width: 8, height: 34, radius: 2, fill: '$primarySide', lineColor, outlineWidth: 1.6 }),
      bevelPanel({ x: -44, y: 2, width: 9, height: 36, radius: 2, fill: '$primary', lineColor, outlineWidth: 1.7 }),
      bevelPanel({ x: 28, y: 2, width: 9, height: 36, radius: 2, fill: '$primary', lineColor, outlineWidth: 1.7 }),
      celBox({
        x: -48,
        y: -8,
        width: 88,
        height: 11,
        depthX: 16,
        depthY: 12,
        topChildren: [materialPattern({ kind: 'wood', x: -48, y: -20, width: 104, height: 14, rows: 2 })],
        lineColor,
        outlineWidth: 1.8,
      }),
    );
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children,
  };
}
