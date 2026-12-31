// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// @tinyfizz/fizzjs-vector/nature — Layer 2 Cel-Shaded Animals, Trees, Flowers, Grass & Clouds.

import { celShape, inkStroke, mirrorGroup, softGlow } from './index.js';
import { spineEnvelope, taperBlade, fluffContour, radialCluster } from './organic.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

export const ANIMAL_PALETTES = Object.freeze({
  orangeTabby: Object.freeze({
    $fur: '#f7b267',
    $furShadow: '#d9843b',
    $furDark: '#a6541e',
    $furBelly: '#fff5e4',
    $furSpot: '#cf6d28',
    $earInner: '#ffb3c1',
    $pawPad: '#ff9eb5',
    $eye: '#3b2416',
    $iris: '#52b788',
    $blush: '#ff8da1',
    $line: '#4a2818',
    $collar: '#e63956',
    $bell: '#ffd452',
  }),
  calico: Object.freeze({
    $fur: '#fff9f2',
    $furShadow: '#e6d8cc',
    $furDark: '#362b2b',
    $furBelly: '#ffffff',
    $furSpot: '#eb8b3e',
    $earInner: '#ffb5c5',
    $pawPad: '#ffa3b8',
    $eye: '#2e1d26',
    $iris: '#f2a93b',
    $blush: '#ff8fa8',
    $line: '#3b2626',
    $collar: '#3d9970',
    $bell: '#ffd452',
  }),
  tuxedo: Object.freeze({
    $fur: '#2f3245',
    $furShadow: '#1e2030',
    $furDark: '#141521',
    $furBelly: '#f8f9fc',
    $furSpot: '#1b1d2b',
    $earInner: '#f0a6ba',
    $pawPad: '#f29eb3',
    $eye: '#141521',
    $iris: '#76d96a',
    $blush: '#ff8da6',
    $line: '#12131f',
    $collar: '#e63956',
    $bell: '#ffd452',
  }),
  shiba: Object.freeze({
    $fur: '#e8a354',
    $furShadow: '#c77c32',
    $furDark: '#8f4f19',
    $furBelly: '#fff7eb',
    $furSpot: '#d6893c',
    $earInner: '#f5b8c2',
    $pawPad: '#593d33',
    $eye: '#2b1b14',
    $iris: '#59331e',
    $blush: '#ff8da1',
    $line: '#402415',
    $collar: '#3a7ca5',
    $bell: '#ffd452',
  }),
});

export const SEASON_PALETTES = Object.freeze({
  spring: Object.freeze({
    $leaf: '#76c959',
    $leafMid: '#52ad42',
    $leafShadow: '#2f7a34',
    $leafHi: '#c8f587',
    $trunk: '#8c5a3c',
    $trunkShadow: '#5e3824',
    $flower: '#ff9ebb',
    $flowerShadow: '#d9628b',
    $flowerCenter: '#ffd452',
    $grass: '#68bf4b',
    $grassShadow: '#3c8a36',
    $cloud: '#ffffff',
    $cloudShadow: '#cfe0f5',
    $rock: '#949ea8',
    $rockShadow: '#636d7a',
    $rockHi: '#ced7e0',
    $hillFar: '#a8d9a0',
    $hillNear: '#7cc762',
    $line: '#29402b',
  }),
  summer: Object.freeze({
    $leaf: '#3ea84f',
    $leafMid: '#28823e',
    $leafShadow: '#18542d',
    $leafHi: '#9ce06c',
    $trunk: '#7a4b32',
    $trunkShadow: '#4d2b1b',
    $flower: '#ffd447',
    $flowerShadow: '#d9911c',
    $flowerCenter: '#59341d',
    $grass: '#45a846',
    $grassShadow: '#226b32',
    $cloud: '#ffffff',
    $cloudShadow: '#bfd6f2',
    $rock: '#8a949e',
    $rockShadow: '#58626e',
    $rockHi: '#c4cdd6',
    $hillFar: '#82c987',
    $hillNear: '#4da852',
    $line: '#1c3323',
  }),
  sakura: Object.freeze({
    $leaf: '#ffb7cf',
    $leafMid: '#f28eb0',
    $leafShadow: '#c75a85',
    $leafHi: '#ffeef4',
    $trunk: '#6e454b',
    $trunkShadow: '#45272d',
    $flower: '#ffc4d9',
    $flowerShadow: '#e07a9f',
    $flowerCenter: '#ffe066',
    $grass: '#88c967',
    $grassShadow: '#538f48',
    $cloud: '#fff8fa',
    $cloudShadow: '#e3cfe3',
    $rock: '#a69ba8',
    $rockShadow: '#726778',
    $rockHi: '#dcd3de',
    $hillFar: '#d9c4d8',
    $hillNear: '#94cc78',
    $line: '#4a2639',
  }),
  autumn: Object.freeze({
    $leaf: '#eb6e34',
    $leafMid: '#cc4a23',
    $leafShadow: '#8c281b',
    $leafHi: '#ffc259',
    $trunk: '#6e4736',
    $trunkShadow: '#45281e',
    $flower: '#f59f3d',
    $flowerShadow: '#bd5a1c',
    $flowerCenter: '#542619',
    $grass: '#c9933b',
    $grassShadow: '#8c5d23',
    $cloud: '#fffaf0',
    $cloudShadow: '#dfd0c3',
    $rock: '#9e8c82',
    $rockShadow: '#6b5a52',
    $rockHi: '#d4c4ba',
    $hillFar: '#dba979',
    $hillNear: '#c98842',
    $line: '#402018',
  }),
});

/**
 * Cel-shaded animal head with clipped markings, cheek fur tufts, ears, and bean or cat-slit eyes.
 */
export function celAnimalHead(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Number.isFinite(options.radius) ? options.radius : 36;
  const eyeStyle = options.eyeStyle || 'cat'; // 'bean' | 'cat' | 'happy'
  const markings = options.markings || 'tabby'; // 'tabby' | 'calico' | 'tuxedo' | 'none'
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 2.1;

  const rx = radius * 1.12;
  const ry = radius * 0.94;

  // Ears behind head
  const earD =
    `M ${round2(-rx * 0.72)} ${round2(-ry * 0.35)} ` +
    `Q ${round2(-rx * 0.94)} ${round2(-ry * 1.24)} ${round2(-rx * 0.56)} ${round2(-ry * 1.32)} ` +
    `Q ${round2(-rx * 0.18)} ${round2(-ry * 1.12)} ${round2(-rx * 0.18)} ${round2(-ry * 0.72)} Z`;
  const innerEarD =
    `M ${round2(-rx * 0.66)} ${round2(-ry * 0.48)} ` +
    `Q ${round2(-rx * 0.78)} ${round2(-ry * 1.05)} ${round2(-rx * 0.54)} ${round2(-ry * 1.12)} ` +
    `Q ${round2(-rx * 0.30)} ${round2(-ry * 0.96)} ${round2(-rx * 0.30)} ${round2(-ry * 0.64)} Z`;

  const ears = mirrorGroup(0, [
    celShape({
      base: { type: 'path', d: earD },
      fill: '$fur',
      outline: { color: '$line', width: lineWidth },
      children: [{ type: 'path', d: innerEarD, fill: '$earInner' }],
    }),
  ]);

  // Head silhouette with cute side cheek fur tufts
  const headD =
    `M 0 ${round2(-ry)} ` +
    `C ${round2(rx * 0.65)} ${round2(-ry)} ${round2(rx * 0.96)} ${round2(-ry * 0.45)} ${round2(rx * 0.96)} ${round2(ry * 0.05)} ` +
    `L ${round2(rx * 1.12)} ${round2(ry * 0.22)} L ${round2(rx * 0.94)} ${round2(ry * 0.34)} ` +
    `L ${round2(rx * 1.04)} ${round2(ry * 0.50)} ` +
    `C ${round2(rx * 0.86)} ${round2(ry * 0.88)} ${round2(rx * 0.44)} ${round2(ry)} 0 ${round2(ry)} ` +
    `C ${round2(-rx * 0.44)} ${round2(ry)} ${round2(-rx * 0.86)} ${round2(ry * 0.88)} ${round2(-rx * 1.04)} ${round2(ry * 0.50)} ` +
    `L ${round2(-rx * 0.94)} ${round2(ry * 0.34)} L ${round2(-rx * 1.12)} ${round2(ry * 0.22)} ` +
    `L ${round2(-rx * 0.96)} ${round2(ry * 0.05)} ` +
    `C ${round2(-rx * 0.96)} ${round2(-ry * 0.45)} ${round2(-rx * 0.65)} ${round2(-ry)} 0 ${round2(-ry)} Z`;

  const headChildren = [];
  if (markings === 'calico') {
    headChildren.push(
      { type: 'ellipse', cx: round2(-rx * 0.58), cy: round2(-ry * 0.45), rx: round2(rx * 0.54), ry: round2(ry * 0.58), fill: '$furSpot' },
      { type: 'ellipse', cx: round2(rx * 0.64), cy: round2(-ry * 0.36), rx: round2(rx * 0.46), ry: round2(ry * 0.48), fill: '$furDark' },
    );
  } else if (markings === 'tuxedo') {
    headChildren.push({
      type: 'path',
      d: `M 0 ${round2(-ry * 0.05)} Q ${round2(rx * 0.52)} ${round2(ry * 0.28)} ${round2(rx * 0.85)} ${round2(ry * 0.95)} ` +
         `L ${round2(-rx * 0.85)} ${round2(ry * 0.95)} Q ${round2(-rx * 0.52)} ${round2(ry * 0.28)} 0 ${round2(-ry * 0.05)} Z`,
      fill: '$furBelly',
    });
  } else if (markings === 'tabby') {
    headChildren.push(
      { type: 'ellipse', cx: 0, cy: round2(-ry * 0.78), rx: round2(rx * 0.10), ry: round2(ry * 0.34), fill: '$furSpot' },
      { type: 'ellipse', cx: round2(-rx * 0.24), cy: round2(-ry * 0.74), rx: round2(rx * 0.09), ry: round2(ry * 0.28), rotation: -0.22, fill: '$furSpot' },
      { type: 'ellipse', cx: round2(rx * 0.24), cy: round2(-ry * 0.74), rx: round2(rx * 0.09), ry: round2(ry * 0.28), rotation: 0.22, fill: '$furSpot' },
      // Soft cream muzzle patch
      { type: 'ellipse', cx: 0, cy: round2(ry * 0.46), rx: round2(rx * 0.44), ry: round2(ry * 0.34), fill: '$furBelly', alpha: 0.92 },
    );
  }

  // Bottom crescent shadow + top highlight + rosy cheeks
  headChildren.push(
    {
      type: 'path',
      d: `M ${round2(-rx * 1.1)} ${round2(ry * 0.58)} Q 0 ${round2(ry * 0.92)} ${round2(rx * 1.1)} ${round2(ry * 0.42)} ` +
         `L ${round2(rx * 1.2)} ${round2(ry * 1.2)} L ${round2(-rx * 1.2)} ${round2(ry * 1.2)} Z`,
      fill: '$furShadow',
      alpha: 0.48,
    },
    { type: 'ellipse', cx: round2(-rx * 0.24), cy: round2(-ry * 0.52), rx: round2(rx * 0.32), ry: round2(ry * 0.14), rotation: -0.2, fill: '#ffffff', alpha: 0.32 },
    { type: 'ellipse', cx: round2(-rx * 0.52), cy: round2(ry * 0.32), rx: round2(rx * 0.18), ry: round2(ry * 0.11), fill: '$blush', alpha: 0.45 },
    { type: 'ellipse', cx: round2(rx * 0.52), cy: round2(ry * 0.32), rx: round2(rx * 0.18), ry: round2(ry * 0.11), fill: '$blush', alpha: 0.45 },
  );

  // Eyes
  const eyeX = rx * 0.36;
  const eyeY = ry * 0.06;
  const eyeNodes = [];
  if (eyeStyle === 'happy') {
    eyeNodes.push(mirrorGroup(0, [
      inkStroke({
        points: [[-eyeX - 7, eyeY + 2, 0.7], [-eyeX, eyeY - 4, 1.1], [-eyeX + 7, eyeY + 2, 0.7]],
        size: 3.0,
        taperStart: 0.3,
        taperEnd: 0.3,
        fill: '$line',
      }),
    ]));
  } else if (eyeStyle === 'bean') {
    eyeNodes.push(mirrorGroup(0, [
      { type: 'ellipse', cx: round2(-eyeX), cy: round2(eyeY), rx: round2(radius * 0.13), ry: round2(radius * 0.16), fill: '$eye' },
      { type: 'ellipse', cx: round2(-eyeX - 1.5), cy: round2(eyeY - 2.2), rx: round2(radius * 0.05), ry: round2(radius * 0.05), fill: '#ffffff' },
    ]));
  } else {
    // Expressive cel cat eyes with vertical slit pupils & sparkles
    eyeNodes.push(mirrorGroup(0, [
      celShape({
        base: { type: 'ellipse', cx: round2(-eyeX), cy: round2(eyeY), rx: round2(radius * 0.20), ry: round2(radius * 0.22) },
        fill: '$iris',
        outline: { color: '$line', width: 1.8 },
        children: [
          { type: 'ellipse', cx: round2(-eyeX), cy: round2(eyeY), rx: round2(radius * 0.07), ry: round2(radius * 0.16), fill: '$eye' },
          { type: 'ellipse', cx: round2(-eyeX - 2.6), cy: round2(eyeY - 3.2), rx: round2(radius * 0.075), ry: round2(radius * 0.065), fill: '#ffffff' },
          { type: 'ellipse', cx: round2(-eyeX + 2.4), cy: round2(eyeY + 3.0), rx: round2(radius * 0.035), ry: round2(radius * 0.035), fill: '#ffffff', alpha: 0.9 },
        ],
      }),
    ]));
  }

  // Cute pink triangular nose + ":3" cat mouth + whiskers
  const muzzleY = ry * 0.32;
  const faceDetails = [
    {
      type: 'path',
      d: `M -4 ${round2(muzzleY - 2)} L 4 ${round2(muzzleY - 2)} Q 0 ${round2(muzzleY + 4)} -4 ${round2(muzzleY - 2)} Z`,
      fill: '$earInner',
      stroke: { color: '$line', width: 1.2 },
    },
    inkStroke({
      points: [
        [-9.5, muzzleY + 5.5, 0.55],
        [-4.5, muzzleY + 9.2, 0.95],
        [0, muzzleY + 4.8, 0.85],
        [4.5, muzzleY + 9.2, 0.95],
        [9.5, muzzleY + 5.5, 0.55],
      ],
      size: 2.0,
      taperStart: 0.28,
      taperEnd: 0.28,
      fill: '$line',
    }),
    mirrorGroup(0, [
      inkStroke({ points: [[-rx * 0.68, muzzleY + 1, 0.8], [-rx * 1.16, muzzleY - 2, 0.25]], size: 1.5, fill: '$line', alpha: 0.78 }),
      inkStroke({ points: [[-rx * 0.68, muzzleY + 6, 0.8], [-rx * 1.14, muzzleY + 8, 0.25]], size: 1.5, fill: '$line', alpha: 0.78 }),
    ]),
  ];

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children: [
      ears,
      celShape({
        base: { type: 'path', d: headD },
        fill: '$fur',
        outline: { color: '$line', width: lineWidth },
        children: headChildren,
      }),
      ...eyeNodes,
      ...faceDetails,
    ],
  };
}

/**
 * Cute cel-shaded animal paw with soft toe-bean pads.
 */
export function animalPaw(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number(options.rotation) || 0;
  const showPads = options.showPads !== false;
  const pawD = 'M -13 6 C -15 -4 -10 -12 -4 -11 C -2 -14 2 -14 4 -11 C 10 -12 15 -4 13 6 C 11 13 -11 13 -13 6 Z';
  const children = [
    { type: 'path', d: 'M -15 3 L 15 3 L 15 15 L -15 15 Z', fill: '$furShadow', alpha: 0.42 },
  ];
  if (showPads) {
    children.push(
      { type: 'ellipse', cx: 0, cy: 4, rx: 6.2, ry: 4.4, fill: '$pawPad' },
      { type: 'ellipse', cx: -7.2, cy: -3.2, rx: 2.8, ry: 3.4, rotation: -0.3, fill: '$pawPad' },
      { type: 'ellipse', cx: 0, cy: -5.8, rx: 2.9, ry: 3.5, fill: '$pawPad' },
      { type: 'ellipse', cx: 7.2, cy: -3.2, rx: 2.8, ry: 3.4, rotation: 0.3, fill: '$pawPad' },
    );
  }
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX: scale,
    scaleY: scale,
    children: [
      celShape({
        base: { type: 'path', d: pawD },
        fill: options.fill || '$furBelly',
        outline: { color: '$line', width: 1.9 },
        children,
      }),
    ],
  };
}

/**
 * Curved organic animal tail built on `spineEnvelope`.
 */
export function animalTail(options = {}) {
  const start = options.start || [0, 0];
  const mid = options.mid || [start[0] + 28, start[1] - 18];
  const end = options.end || [start[0] + 46, start[1] - 54];
  const radius = Number.isFinite(options.radius) ? options.radius : 8.5;
  return spineEnvelope({
    start,
    mid,
    end,
    baseRadius: radius,
    profile: {
      upperOuter: [[0, 1.0], [0.5, 0.92], [1, 0.95]],
      upperInner: [[0, 1.0], [0.5, 0.92], [1, 0.95]],
      lowerOuter: [[0, 0.95], [0.65, 1.05], [1, 0.55]],
      lowerInner: [[0, 0.95], [0.65, 1.05], [1, 0.55]],
    },
    openStart: true,
    openEnd: false,
    fill: options.fill || '$fur',
    shadowColor: '$furShadow',
    shadow2Color: '$furDark',
    blushColor: null,
    lineColor: '$line',
    outlineWidth: 2.0,
    jointBlush: 0,
    showCrease: false,
    sssGlow: false,
    specular: false,
    band: options.striped ? { t: 0.55, width: 8, fill: '$furSpot', line: '$line' } : null,
  });
}

/**
 * Complete seated cel-shaded cute cat composite (`celAnimalHead` + body + `animalPaw` + `animalTail` + bell collar).
 */
export function celCat(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const markings = options.markings || 'tabby';
  const eyeStyle = options.eyeStyle || 'cat';

  const bodyD = 'M -24 -2 C -34 16 -36 46 -26 56 L 26 56 C 36 46 34 16 24 -2 Z';
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      animalTail({ start: [24, 42], mid: [52, 30], end: [56, -8], radius: 8.5, striped: markings === 'tabby' }),
      celShape({
        base: { type: 'path', d: bodyD },
        fill: '$fur',
        outline: { color: '$line', width: 2.1 },
        children: [
          { type: 'ellipse', cx: 0, cy: 32, rx: 18, ry: 24, fill: '$furBelly' },
          { type: 'path', d: 'M 14 -4 L 38 -4 L 38 60 L 12 60 Q 22 30 14 -4 Z', fill: '$furShadow', alpha: 0.52 },
        ],
      }),
      // Red collar & golden bell
      celShape({
        base: { type: 'path', d: 'M -22 -2 Q 0 8 22 -2 L 23 6 Q 0 16 -23 6 Z' },
        fill: '$collar',
        outline: { color: '$line', width: 1.7 },
      }),
      celShape({
        base: { type: 'ellipse', cx: 0, cy: 12, rx: 6.5, ry: 6.5 },
        fill: '$bell',
        outline: { color: '$line', width: 1.6 },
        children: [{ type: 'ellipse', cx: -2, cy: 10, rx: 2.0, ry: 1.5, fill: '#ffffff', alpha: 0.85 }],
      }),
      // Front paws resting nicely
      animalPaw({ cx: -14, cy: 54, scale: 0.82, showPads: false }),
      animalPaw({ cx: 14, cy: 54, scale: 0.82, showPads: false }),
      // Raised cute greeting paw showing pink toe beans!
      animalPaw({ cx: -32, cy: 26, scale: 0.88, rotation: -0.45, showPads: true }),
      // Head
      celAnimalHead({ cx: 0, cy: -30, radius: 34, markings, eyeStyle }),
    ],
  };
}

/**
 * 3-tier Ghibli-style cel-shaded tree (tapered trunk + 3 stacked billowy `fluffContour` canopy tiers).
 * Supports instant seasonal reskinning via `SEASON_PALETTES` (`spring`, `summer`, `sakura`, `autumn`).
 */
export function celTree(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const seed = options.seed ?? 0x51a7c3;
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 2.1;

  const trunkD =
    'M -14 0 C -12 -24 -10 -50 -14 -72 L -28 -88 L -18 -92 L -6 -76 L 6 -76 L 20 -94 L 28 -88 L 13 -70 ' +
    'C 10 -48 12 -22 16 0 Q 0 5 -14 0 Z';

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      // Ground shadow
      { type: 'ellipse', cx: 0, cy: 2, rx: 46, ry: 10, fill: '$leafShadow', alpha: 0.25 },
      // Trunk
      celShape({
        base: { type: 'path', d: trunkD },
        fill: '$trunk',
        outline: { color: '$line', width: lineWidth },
        children: [
          { type: 'path', d: 'M 2 -95 L 32 -95 L 32 6 L 4 6 Q 8 -40 2 -95 Z', fill: '$trunkShadow', alpha: 0.65 },
        ],
      }),
      // Tier 1 (Deep back/lower shadow canopy)
      fluffContour({
        cx: 0,
        cy: -92,
        rx: 56,
        ry: 34,
        lobes: 10,
        amplitude: 0.16,
        seed: seed + 1,
        fill: '$leafShadow',
        outline: { color: '$line', width: lineWidth },
      }),
      // Tier 2 (Mid primary foliage canopy)
      fluffContour({
        cx: -4,
        cy: -112,
        rx: 50,
        ry: 32,
        lobes: 9,
        amplitude: 0.18,
        seed: seed + 2,
        fill: '$leafMid',
        outline: { color: '$line', width: lineWidth },
        children: [
          { type: 'ellipse', cx: -12, cy: -124, rx: 36, ry: 18, fill: '$leaf', alpha: 0.85 },
        ],
      }),
      // Tier 3 (Sunlit crown highlight puffs)
      fluffContour({
        cx: -10,
        cy: -130,
        rx: 34,
        ry: 22,
        lobes: 7,
        amplitude: 0.16,
        seed: seed + 3,
        fill: '$leaf',
        outline: { color: '$line', width: lineWidth * 0.9 },
        children: [
          { type: 'ellipse', cx: -16, cy: -138, rx: 22, ry: 11, fill: '$leafHi', alpha: 0.78 },
        ],
      }),
    ],
  };
}

/**
 * Cel-shaded parametric flower (`sakura`, `sunflower`, `rose`) built with `radialCluster` + `taperBlade`.
 */
export function celFlower(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'sakura';
  const radius = Number.isFinite(options.radius) ? options.radius : 24;
  const rotation = Number(options.rotation) || 0;
  const fill = options.fill || '$flower';
  const shadow = options.shadow || '$flowerShadow';
  const centerFill = options.centerFill || '$flowerCenter';
  const lineColor = options.lineColor || '$line';

  const children = [];

  if (kind === 'sunflower') {
    children.push(
      radialCluster({
        cx: 0,
        cy: 0,
        count: 14,
        radius: radius * 0.36,
        buildItem({ angle, x, y, index }) {
          return taperBlade({
            root: [x, y],
            tip: [Math.cos(angle) * radius * 1.12, Math.sin(angle) * radius * 1.12],
            widthRoot: radius * 0.30,
            widthMid: radius * 0.34,
            tipShape: 'sharp',
            openRoot: true,
            fill: index % 2 === 0 ? fill : shadow,
            outlineColor: lineColor,
            outlineWidth: 1.35,
          });
        },
      }),
      celShape({
        base: { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.44), ry: round2(radius * 0.44) },
        fill: centerFill,
        outline: { color: lineColor, width: 1.7 },
        children: [
          { type: 'ellipse', cx: round2(-radius * 0.12), cy: round2(-radius * 0.12), rx: round2(radius * 0.24), ry: round2(radius * 0.18), fill: '#ffffff', alpha: 0.16 },
        ],
      }),
    );
  } else if (kind === 'rose') {
    children.push(
      radialCluster({
        cx: 0,
        cy: 0,
        count: 6,
        radius: radius * 0.22,
        buildItem({ angle, x, y }) {
          return taperBlade({
            root: [x, y],
            tip: [Math.cos(angle) * radius, Math.sin(angle) * radius],
            bend: radius * 0.14,
            widthRoot: radius * 0.48,
            widthMid: radius * 0.72,
            tipShape: 'round',
            openRoot: false,
            fill: shadow,
            outlineColor: lineColor,
            outlineWidth: 1.4,
          });
        },
      }),
      radialCluster({
        cx: 0,
        cy: 0,
        count: 5,
        startAngle: 0.3,
        radius: radius * 0.12,
        buildItem({ angle, x, y }) {
          return taperBlade({
            root: [x, y],
            tip: [Math.cos(angle) * radius * 0.68, Math.sin(angle) * radius * 0.68],
            bend: -radius * 0.1,
            widthRoot: radius * 0.36,
            widthMid: radius * 0.54,
            tipShape: 'round',
            openRoot: false,
            fill,
            outlineColor: lineColor,
            outlineWidth: 1.3,
          });
        },
      }),
      { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.22), ry: round2(radius * 0.20), fill: shadow, stroke: { color: lineColor, width: 1.3 } },
    );
  } else {
    // Classic 5-petal notched sakura blossom
    children.push(
      radialCluster({
        cx: 0,
        cy: 0,
        count: 5,
        radius: radius * 0.16,
        buildItem({ angle, x, y }) {
          return taperBlade({
            root: [x, y],
            tip: [Math.cos(angle) * radius, Math.sin(angle) * radius],
            widthRoot: radius * 0.34,
            widthMid: radius * 0.66,
            tipShape: 'notched',
            openRoot: true,
            fill: { type: 'linear', x0: 0, y0: 0, x1: 1, y1: 1, stops: [[0, '#ffffff'], [0.45, fill], [1, shadow]] },
            outlineColor: lineColor,
            outlineWidth: 1.4,
          });
        },
      }),
      { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.20), ry: round2(radius * 0.20), fill: centerFill, stroke: { color: lineColor, width: 1.2 } },
    );
  }

  return { type: 'group', x: round2(cx), y: round2(cy), rotation, children };
}

/**
 * Cel-shaded grass tuft cluster built with `taperBlade`.
 */
export function celGrassTuft(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const count = Math.max(3, Math.round(Number(options.count) || 5));
  const height = Number.isFinite(options.height) ? options.height : 32;
  const spread = Number.isFinite(options.spread) ? options.spread : 28;
  const fill = options.fill || '$grass';
  const shadow = options.shadow || '$grassShadow';
  const lineColor = options.lineColor || '$line';

  const children = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const lean = (t - 0.5) * 2;
    const bladeH = height * (0.72 + 0.35 * Math.sin(t * Math.PI));
    const rootX = lean * spread * 0.25;
    const tipX = lean * spread * 0.85;
    children.push(taperBlade({
      root: [rootX, 0],
      tip: [tipX, -bladeH],
      bend: -lean * 6,
      widthRoot: 7,
      widthMid: 6.5,
      tipShape: 'sharp',
      openRoot: true,
      fill: i % 2 === 0 ? fill : shadow,
      outlineColor: lineColor,
      outlineWidth: 1.5,
    }));
  }

  return { type: 'group', x: round2(cx), y: round2(cy), children };
}

/**
 * Flat-bottomed billowy Ghibli cel cloud built with `fluffContour`.
 */
export function celCloud(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Number.isFinite(options.width) ? options.width : 110;
  const height = Number.isFinite(options.height) ? options.height : 46;
  const seed = options.seed ?? 0x2c91e4;
  const rx = width * 0.5;
  const ry = height * 0.5;

  return fluffContour({
    cx,
    cy,
    rx,
    ry,
    lobes: 8,
    amplitude: 0.20,
    style: 'cloud',
    flatBottom: true,
    seed,
    fill: options.fill || '$cloud',
    outline: options.outline === false ? false : { color: options.lineColor || '$line', width: 1.8 },
    children: [
      {
        type: 'path',
        d: `M ${round2(cx - rx * 1.25)} ${round2(cy + ry * 0.14)} Q ${round2(cx)} ${round2(cy + ry * 0.42)} ${round2(cx + rx * 1.25)} ${round2(cy + ry * 0.10)} ` +
           `L ${round2(cx + rx * 1.3)} ${round2(cy + ry * 1.2)} L ${round2(cx - rx * 1.3)} ${round2(cy + ry * 1.2)} Z`,
        fill: options.shadow || '$cloudShadow',
        alpha: 0.78,
      },
      { type: 'ellipse', cx: round2(cx - rx * 0.22), cy: round2(cy - ry * 0.38), rx: round2(rx * 0.42), ry: round2(ry * 0.22), fill: '#ffffff', alpha: 0.75 },
    ],
  });
}

/**
 * Faceted cel-shaded boulder or mountain peak with lit top facet, shadow cliff plane, and crisp cracks.
 */
export function celRock(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Math.max(16, Number.isFinite(options.width) ? options.width : 72);
  const height = Math.max(12, Number.isFinite(options.height) ? options.height : 46);
  const variant = options.variant === 'peak' ? 'peak' : 'boulder';
  const fill = options.fill || '$rock';
  const shadow = options.shadow || '$rockShadow';
  const hi = options.highlight || '$rockHi';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 2.0;

  const hw = width * 0.5;
  let baseD;
  let shadowD;
  let hiD;
  let crackPts;

  if (variant === 'peak') {
    baseD =
      `M ${round2(-hw)} 0 L ${round2(-hw * 0.58)} ${round2(-height * 0.62)} ` +
      `L ${round2(-hw * 0.12)} ${round2(-height)} L ${round2(hw * 0.46)} ${round2(-height * 0.54)} ` +
      `L ${round2(hw)} 0 Z`;
    shadowD =
      `M ${round2(-hw * 0.12)} ${round2(-height)} L ${round2(hw * 0.46)} ${round2(-height * 0.54)} ` +
      `L ${round2(hw)} 0 L ${round2(hw * 0.08)} 0 L ${round2(-hw * 0.04)} ${round2(-height * 0.48)} Z`;
    hiD =
      `M ${round2(-hw * 0.12)} ${round2(-height)} L ${round2(-hw * 0.58)} ${round2(-height * 0.62)} ` +
      `L ${round2(-hw * 0.24)} ${round2(-height * 0.52)} Z`;
    crackPts = [[-hw * 0.04, -height * 0.48, 0.9], [hw * 0.12, -height * 0.22, 0.7], [hw * 0.04, -height * 0.04, 0.3]];
  } else {
    baseD =
      `M ${round2(-hw)} 0 L ${round2(-hw * 0.86)} ${round2(-height * 0.58)} ` +
      `L ${round2(-hw * 0.34)} ${round2(-height)} L ${round2(hw * 0.36)} ${round2(-height * 0.92)} ` +
      `L ${round2(hw * 0.88)} ${round2(-height * 0.44)} L ${round2(hw)} 0 Z`;
    shadowD =
      `M ${round2(hw * 0.10)} ${round2(-height * 0.96)} L ${round2(hw * 0.36)} ${round2(-height * 0.92)} ` +
      `L ${round2(hw * 0.88)} ${round2(-height * 0.44)} L ${round2(hw)} 0 L ${round2(hw * 0.06)} 0 ` +
      `L ${round2(hw * 0.24)} ${round2(-height * 0.48)} Z`;
    hiD =
      `M ${round2(-hw * 0.82)} ${round2(-height * 0.54)} L ${round2(-hw * 0.34)} ${round2(-height)} ` +
      `L ${round2(hw * 0.26)} ${round2(-height * 0.90)} L ${round2(-hw * 0.12)} ${round2(-height * 0.62)} Z`;
    crackPts = [[-hw * 0.14, -height * 0.62, 0.85], [hw * 0.08, -height * 0.34, 0.65], [hw * 0.04, -height * 0.1, 0.25]];
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children: [
      { type: 'ellipse', cx: 0, cy: 2, rx: round2(hw * 1.04), ry: round2(Math.max(4, height * 0.16)), fill: shadow, alpha: 0.24 },
      celShape({
        base: { type: 'path', d: baseD },
        fill,
        outline: { color: lineColor, width: lineWidth },
        children: [
          { type: 'path', d: hiD, fill: hi, alpha: 0.72 },
          { type: 'path', d: shadowD, fill: shadow, alpha: 0.82 },
          ...(options.snowCap
            ? [{
                type: 'path',
                d: `M ${round2(-hw * 0.52)} ${round2(-height * 0.68)} L ${round2(-hw * 0.12)} ${round2(-height * 1.02)} ` +
                   `L ${round2(hw * 0.38)} ${round2(-height * 0.62)} Q ${round2(hw * 0.12)} ${round2(-height * 0.56)} ${round2(-hw * 0.06)} ${round2(-height * 0.68)} ` +
                   `Q ${round2(-hw * 0.28)} ${round2(-height * 0.54)} ${round2(-hw * 0.52)} ${round2(-height * 0.68)} Z`,
                fill: '#ffffff',
                alpha: 0.94,
              }]
            : []),
        ],
        accents: lineWidth === 0 ? [] : [
          inkStroke({ points: crackPts, size: lineWidth * 0.85, taperStart: 0.25, taperEnd: 0.35, fill: lineColor, alpha: 0.75 }),
        ],
      }),
    ],
  };
}

/**
 * Multi-layer parallax rolling cel-shaded terrain hills with optional crisp grass crest highlight.
 */
export function celTerrain(options = {}) {
  const width = Math.max(80, Number.isFinite(options.width) ? options.width : 480);
  const height = Math.max(40, Number.isFinite(options.height) ? options.height : 140);
  const y = Number(options.y) || 0;
  const x = Number(options.x) || 0;
  const layersCount = Math.max(1, Math.min(3, Math.round(Number(options.layers) || 2)));
  const farColor = options.farColor || '$hillFar';
  const nearColor = options.nearColor || '$hillNear';
  const rimColor = options.rimColor || '$leafHi';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.8;

  const children = [];
  for (let i = 0; i < layersCount; i++) {
    const t = layersCount === 1 ? 1 : i / (layersCount - 1);
    const baseY = y + t * height * 0.34;
    const amp = height * (0.28 - t * 0.08);
    const phase = i * 1.35 + (Number(options.phase) || 0);
    const segs = 4;
    let d = `M ${round2(x)} ${round2(y + height)} L ${round2(x)} ${round2(baseY)} `;
    let crestD = `M ${round2(x)} ${round2(baseY)} `;
    for (let s = 0; s < segs; s++) {
      const x1 = x + ((s + 0.5) / segs) * width;
      const x2 = x + ((s + 1) / segs) * width;
      const cy1 = baseY - Math.sin((s + 0.5) * 1.7 + phase) * amp;
      const y2 = baseY - Math.sin((s + 1) * 1.7 + phase) * amp * 0.45;
      d += `Q ${round2(x1)} ${round2(cy1)} ${round2(x2)} ${round2(y2)} `;
      crestD += `Q ${round2(x1)} ${round2(cy1)} ${round2(x2)} ${round2(y2)} `;
    }
    d += `L ${round2(x + width)} ${round2(y + height)} Z`;
    const fill = i === layersCount - 1 ? nearColor : farColor;
    children.push(celShape({
      base: { type: 'path', d },
      fill,
      outline: null,
      children: i === layersCount - 1
        ? [{ type: 'path', d: crestD, fill: null, stroke: { color: rimColor, width: 6 }, alpha: 0.42 }]
        : [],
      accents: [
        { type: 'path', d: crestD, fill: null, stroke: { color: lineColor, width: lineWidth * (0.75 + t * 0.25) } },
      ],
    }));
  }

  return { type: 'group', children };
}

/**
 * Multi-spike organic animal fur tuft (usable for inner ear fluff, cheek tufts, chest fur, or collars)
 * with curved hand-drawn fur blades and optional seamless `openBase` contour.
 */
export function furTuft(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Number.isFinite(options.width) ? options.width : 42;
  const height = Number.isFinite(options.height) ? options.height : 34;
  const spikes = Math.max(3, Math.min(9, Math.round(Number(options.spikes) || 5)));
  const rotation = Number(options.rotation) || 0;
  const fill = options.fill || '$furBelly';
  const shadow = options.shadow || '$furShadow';
  const lineColor = options.lineColor || '$line';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.0;
  const openBase = Boolean(options.openBase);

  const halfW = width * 0.5;
  const baseY = height * 0.34;
  const startPt = [-halfW * 0.78, baseY];
  const endPt = [halfW * 0.78, baseY];

  const tips = [];
  const valleys = [];
  for (let i = 0; i < spikes; i++) {
    const t = spikes === 1 ? 0.5 : i / (spikes - 1);
    const angle = (t - 0.5) * Math.PI * 0.72;
    const arch = 1 - Math.abs(t - 0.5) * 0.42;
    // Gentle organic length alternation so tufts look like plush anime fur rather than sawteeth
    const jitter = i % 2 === 0 ? 1.04 : 0.9;
    const tipX = Math.sin(angle) * halfW * (1.02 + (i % 2 === 0 ? 0.04 : -0.02));
    const tipY = baseY - Math.cos(angle) * height * (0.64 + arch * 0.44) * jitter;
    tips.push([tipX, tipY]);
    if (i > 0) {
      const prevT = (i - 0.5) / (spikes - 1);
      const valAngle = (prevT - 0.5) * Math.PI * 0.72;
      const valX = Math.sin(valAngle) * halfW * 0.64;
      const valY = baseY - Math.cos(valAngle) * height * 0.54;
      valleys.push([valX, valY]);
    }
  }

  // Build curved organic fur silhouette from startPt across every tip & valley to endPt
  let topCurve = `M ${round2(startPt[0])} ${round2(startPt[1])}`;
  let cur = startPt;
  for (let i = 0; i < spikes; i++) {
    const tip = tips[i];
    // Outward curved leading edge into pointed fur tip
    const ctrlInX = (cur[0] + tip[0]) * 0.5 + (tip[0] - cur[0]) * 0.14 - (tip[1] - cur[1]) * 0.08;
    const ctrlInY = (cur[1] + tip[1]) * 0.5 + (tip[1] - cur[1]) * 0.14;
    topCurve += ` Q ${round2(ctrlInX)} ${round2(ctrlInY)} ${round2(tip[0])} ${round2(tip[1])}`;
    const next = i < spikes - 1 ? valleys[i] : endPt;
    const ctrlOutX = (tip[0] + next[0]) * 0.5 + (next[0] - tip[0]) * 0.06;
    const ctrlOutY = (tip[1] + next[1]) * 0.5 - Math.abs(next[0] - tip[0]) * 0.08;
    topCurve += ` Q ${round2(ctrlOutX)} ${round2(ctrlOutY)} ${round2(next[0])} ${round2(next[1])}`;
    cur = next;
  }

  const fillD = `${topCurve} Q 0 ${round2(baseY + height * 0.34)} ${round2(startPt[0])} ${round2(startPt[1])} Z`;

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    children: [
      celShape({
        base: { type: 'path', d: fillD },
        fill,
        outline: !openBase && outlineWidth > 0 ? { color: lineColor, width: outlineWidth, lineJoin: 'round' } : null,
        children: [
          softGlow({
            cx: 0,
            cy: round2(baseY + height * 0.06),
            rx: round2(halfW * 0.85),
            ry: round2(height * 0.34),
            color: shadow,
            alpha: 0.28,
          }),
        ],
        accents: openBase && outlineWidth > 0
          ? [{
              type: 'path',
              d: topCurve,
              fill: null,
              stroke: { color: lineColor, width: outlineWidth, lineCap: 'round', lineJoin: 'round' },
            }]
          : [],
      }),
    ],
  };
}

/**
 * Detailed cel-shaded animal ear (`cat`, `fox`, `rabbit`, `dog`) with outer fur notches,
 * soft recessed inner ear depth, rim light, lush double-layer `furTuft` cloud (`furDensity`),
 * optional seamless `openBase`, and tapered `inkStroke` tip accent.
 */
export function fluffyEar(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'cat';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const scaleX = Number.isFinite(options.scaleX) ? options.scaleX : scale;
  const scaleY = Number.isFinite(options.scaleY) ? options.scaleY : scale;
  const rotation = Number(options.rotation) || 0;
  const fill = options.fill || '$fur';
  const innerFill = options.innerFill || '$earInner';
  const tuftFill = options.tuftFill || '$furBelly';
  const rimFill = options.rimFill || '#ffffff';
  const lineColor = options.lineColor || '$line';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.3;
  const furDensity = Number.isFinite(options.furDensity) ? Math.max(0.5, Math.min(1.5, options.furDensity)) : 1;
  const openBase = Boolean(options.openBase);

  let outerD;
  let outerOpenStrokeD;
  let innerD;
  let tipPts;
  let tuftOpts;

  if (kind === 'fox') {
    outerD = 'M -30 24 Q -26 -10 -18 -34 L -23 -32 Q -14 -56 -2 -74 Q 2 -80 6 -72 Q 20 -42 26 -10 L 31 -6 Q 31 10 32 26 Q 0 36 -30 24 Z';
    outerOpenStrokeD = 'M -30 24 Q -26 -10 -18 -34 L -23 -32 Q -14 -56 -2 -74 Q 2 -80 6 -72 Q 20 -42 26 -10 L 31 -6 Q 31 10 32 26';
    innerD = 'M -19 22 Q -13 -16 1 -54 Q 15 -14 19 22 Z';
    tipPts = [[-18, -14, 0.7], [1, -74, 1.3], [18, -12, 0.7]];
    tuftOpts = { cx: 0, cy: 6, width: 42 * furDensity, height: 42 * furDensity, spikes: 6 };
  } else if (kind === 'rabbit') {
    outerD = 'M -20 26 C -30 -18 -24 -76 -4 -96 C 6 -104 18 -92 22 -70 C 28 -30 26 6 20 26 Q 0 34 -20 26 Z';
    outerOpenStrokeD = 'M -20 26 C -30 -18 -24 -76 -4 -96 C 6 -104 18 -92 22 -70 C 28 -30 26 6 20 26';
    innerD = 'M -10 20 C -16 -18 -12 -64 -2 -78 C 8 -74 14 -26 10 20 Z';
    tipPts = [[-14, -42, 0.65], [1, -94, 1.15], [16, -42, 0.65]];
    tuftOpts = { cx: 0, cy: 14, width: 28 * furDensity, height: 22 * furDensity, spikes: 4 };
  } else if (kind === 'dog') {
    outerD = 'M -24 -10 C -36 12 -38 46 -22 64 C -6 74 16 62 22 40 C 28 16 24 -4 14 -14 Q -4 -22 -24 -10 Z';
    outerOpenStrokeD = 'M -24 -10 C -36 12 -38 46 -22 64 C -6 74 16 62 22 40 C 28 16 24 -4 14 -14';
    innerD = 'M -14 0 C -22 18 -22 42 -10 52 C 2 56 12 44 14 26 Z';
    tipPts = [[-26, 22, 0.7], [-20, 62, 1.15], [12, 54, 0.7]];
    tuftOpts = { cx: -4, cy: 4, width: 28 * furDensity, height: 20 * furDensity, spikes: 4 };
  } else {
    // 'cat': organic outer silhouette with subtle fluffy cheek fur notch + lush inner ear cavity
    outerD = 'M -34 26 Q -31 2 -24 -18 L -28 -16 Q -18 -40 -4 -58 Q 2 -64 6 -56 Q 22 -30 30 -2 L 34 2 Q 35 16 36 28 Q 4 38 -34 26 Z';
    outerOpenStrokeD = 'M -34 26 Q -31 2 -24 -18 L -28 -16 Q -18 -40 -4 -58 Q 2 -64 6 -56 Q 22 -30 30 -2 L 34 2 Q 35 16 36 28';
    innerD = 'M -23 24 Q -15 -12 1 -43 Q 17 -10 24 24 Z';
    tipPts = [[-22, -6, 0.65], [-1, -57, 1.25], [22, -4, 0.65]];
    tuftOpts = { cx: -2, cy: 10, width: 38 * furDensity, height: 32 * furDensity, spikes: 5 };
  }

  // Lush double-layer inner ear fluff: soft shaded backing cloud + bright overflowing foreground tuft
  const backTuft = furTuft({
    cx: tuftOpts.cx + 2,
    cy: tuftOpts.cy - 4,
    width: tuftOpts.width * 1.05,
    height: tuftOpts.height * 1.05,
    spikes: Math.max(4, tuftOpts.spikes - 1),
    rotation: 0.14,
    fill: tuftFill,
    shadow: '$furShadow',
    lineColor,
    outlineWidth: 0,
    openBase: true,
  });
  backTuft.alpha = 0.58;

  const frontTuft = furTuft({
    ...tuftOpts,
    rotation: -0.08,
    fill: tuftFill,
    shadow: '$furShadow',
    lineColor,
    outlineWidth: Math.max(0.6, outlineWidth * 0.52),
    openBase: true,
  });

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX,
    scaleY,
    children: [
      celShape({
        base: { type: 'path', d: outerD },
        fill,
        outline: !openBase && outlineWidth > 0 ? { color: lineColor, width: outlineWidth, lineJoin: 'round' } : null,
        children: [
          { type: 'path', d: innerD, fill: innerFill, alpha: 0.78 },
          softGlow({
            cx: 1,
            cy: kind === 'dog' ? 24 : -24,
            rx: 14,
            ry: 16,
            color: '$furShadow',
            alpha: 0.34,
          }),
          {
            type: 'path',
            d: kind === 'dog'
              ? 'M 10 -12 C 22 4 24 32 14 52 L 6 50 C 16 32 14 6 4 -10 Z'
              : 'M 4 -52 Q 24 -12 32 24 L 24 26 Q 16 -8 2 -42 Z',
            fill: rimFill,
            alpha: 0.36,
          },
        ],
        accents: openBase && outlineWidth > 0
          ? [{
              type: 'path',
              d: outerOpenStrokeD,
              fill: null,
              stroke: { color: lineColor, width: outlineWidth, lineCap: 'round', lineJoin: 'round' },
            }]
          : [],
      }),
      // Lush cream fur cloud overflowing softly across the inner ear cavity
      backTuft,
      frontTuft,
      ...(outlineWidth === 0 ? [] : [inkStroke({
        points: tipPts,
        size: outlineWidth * 1.1,
        fill: lineColor,
        alpha: 0.58,
      })]),
    ],
  };
}

/**
 * Lush multi-tuft fluffy animal tail (fox / fluffy cat / squirrel) with curved core,
 * cel shadow, fluffy outer notches, and optional contrasting pale tip.
 */
export function fluffyTail(options = {}) {
  const start = options.start || [0, 0];
  const mid = options.mid || [start[0] + 44, start[1] - 24];
  const end = options.end || [start[0] + 74, start[1] - 78];
  const radius = Number.isFinite(options.radius) ? options.radius : 18;
  const fluffiness = Number.isFinite(options.fluffiness) ? Math.max(0.1, Math.min(1, options.fluffiness)) : 0.55;
  const fill = options.fill || '$fur';
  const shadow = options.shadow || '$furShadow';
  const tipColor = options.tipColor || null;
  const lineColor = options.lineColor || '$line';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.5;

  const steps = 16;
  const leftPts = [];
  const rightPts = [];
  const spinePts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const omt = 1 - t;
    const x = omt * omt * start[0] + 2 * omt * t * mid[0] + t * t * end[0];
    const y = omt * omt * start[1] + 2 * omt * t * mid[1] + t * t * end[1];
    const tx = 2 * omt * (mid[0] - start[0]) + 2 * t * (end[0] - mid[0]);
    const ty = 2 * omt * (mid[1] - start[1]) + 2 * t * (end[1] - mid[1]);
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const baseProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * 1.15 + (1 - t) * 0.35;
    const tuftWave = (i > 1 && i < steps - 1 && i % 2 === 1) ? 1 + fluffiness * 0.34 : 1;
    const r = Math.max(1.2, radius * baseProfile * tuftWave);
    spinePts.push([x, y]);
    leftPts.push([round2(x + nx * r), round2(y + ny * r)]);
    rightPts.push([round2(x - nx * r), round2(y - ny * r)]);
  }

  let d = `M ${leftPts[0][0]} ${leftPts[0][1]}`;
  for (let i = 1; i < leftPts.length; i++) d += ` L ${leftPts[i][0]} ${leftPts[i][1]}`;
  d += ` L ${round2(end[0])} ${round2(end[1])}`;
  for (let i = rightPts.length - 1; i >= 0; i--) d += ` L ${rightPts[i][0]} ${rightPts[i][1]}`;
  d += ' Z';

  let shD = `M ${round2(spinePts[0][0])} ${round2(spinePts[0][1])}`;
  for (let i = 1; i < spinePts.length; i++) shD += ` L ${round2(spinePts[i][0])} ${round2(spinePts[i][1])}`;
  for (let i = rightPts.length - 1; i >= 0; i--) shD += ` L ${rightPts[i][0]} ${rightPts[i][1]}`;
  shD += ' Z';

  const children = [
    { type: 'path', d: shD, fill: shadow, alpha: 0.45 },
  ];

  if (tipColor) {
    const cut = Math.floor(steps * 0.68);
    let tipD = `M ${leftPts[cut][0]} ${leftPts[cut][1]}`;
    for (let i = cut + 1; i < leftPts.length; i++) tipD += ` L ${leftPts[i][0]} ${leftPts[i][1]}`;
    tipD += ` L ${round2(end[0])} ${round2(end[1])}`;
    for (let i = rightPts.length - 1; i >= cut; i--) tipD += ` L ${rightPts[i][0]} ${rightPts[i][1]}`;
    const midCut = spinePts[Math.min(steps, cut + 1)];
    tipD += ` L ${round2(midCut[0])} ${round2(midCut[1])} Z`;
    children.push({ type: 'path', d: tipD, fill: tipColor });
  }

  return celShape({
    base: { type: 'path', d },
    fill,
    outline: { color: lineColor, width: outlineWidth },
    children,
  });
}
