// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Multi-style anime/manga facial feature components (`moe`, `glamour`, `manga`).

import { celShape, inkStroke, hatchRegion, softGlow } from './index.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Multi-style parametric anime eye (`moe`, `glamour`, `manga`).
 * Modes: `normal`, `allure`, `cool`, `wink`, `starry`, `cat`, `shock`, `shy`, `angry`.
 */
export function animeEye(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const side = options.side === 1 ? 1 : -1;
  const style = options.style || 'moe';
  const mode = options.mode || (style === 'glamour' ? 'allure' : 'normal');
  const openness = Number.isFinite(options.openness) ? options.openness : 1;
  const lookX = Number(options.lookX) || 0;
  const lookY = Number(options.lookY) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const yawScaleX = Number.isFinite(options.yawScaleX) ? options.yawScaleX : 1;

  const isManga = style === 'manga';
  const isGlamour = style === 'glamour' || style === 'sharp';
  const isWink = mode === 'wink' || openness <= 0.16;
  const isAllure = mode === 'allure';
  const isShock = mode === 'shock';
  const isAngry = mode === 'angry';
  const isStarry = mode === 'starry';
  const isCat = mode === 'cat';
  const isShy = mode === 'shy';

  const s = side;
  const layers = [];

  if (isWink) {
    layers.push(inkStroke({
      points: [
        [-s * 14, 2.5, 0.55],
        [-s * 3, -4.2, 1.15],
        [s * 8, -2.5, 1.0],
        [s * 16, 1.6, 0.5],
      ],
      size: 4.5,
      taperStart: 0.25,
      taperEnd: 0.28,
      fill: '$lash',
    }));
    layers.push(inkStroke({
      points: [
        [s * 10.5, -0.4, 0.85],
        [s * 18, -3.8, 0.3],
      ],
      size: 2.5,
      taperStart: 0.2,
      taperEnd: 0.5,
      fill: '$lash',
    }));
    return { type: 'group', x: round2(cx), y: round2(cy), scaleX: scale * yawScaleX, scaleY: scale, children: layers };
  }

  const w = isManga ? 15.8 : (isGlamour ? 17.2 : 16.0);
  const baseH = isManga ? 8.8 : (isGlamour ? (isAllure ? 9.8 : (isAngry ? 9.2 : (isShock ? 13.5 : 11.4))) : 14.4);
  const h = baseH * Math.max(0.18, Math.min(1.15, openness));
  const wingLift = isGlamour ? (isAllure ? 4.4 : (isAngry ? 3.8 : (isShy ? -0.8 : 2.6))) : (isManga ? 2.4 : 1.0);

  const innerX = -s * (w * 0.90);
  const outerX = s * (w * 1.0);
  const topPeakY = -h * (isAllure ? 0.82 : 0.98);
  const botPeakY = h * (isGlamour || isManga ? 0.80 : 0.88);

  const scleraD =
    `M ${round2(innerX)} ${round2(h * 0.14)} ` +
    `Q ${round2(-s * w * 0.2)} ${round2(topPeakY - h * 0.16)} ${round2(outerX)} ${round2(-wingLift * 0.5)} ` +
    `Q ${round2(s * w * 0.4)} ${round2(botPeakY + h * 0.08)} 0 ${round2(botPeakY)} ` +
    `Q ${round2(-s * w * 0.52)} ${round2(botPeakY)} ${round2(innerX)} ${round2(h * 0.14)} Z`;

  layers.push({ type: 'path', d: scleraD, fill: '$sclera' });

  const ix = lookX;
  const iy = (isAllure ? 0.8 : 0.6) + lookY;
  const irx = isShock ? 4.0 : (isManga ? 6.8 : (isStarry ? 9.8 : (isGlamour ? 9.2 : 9.7)));
  const iry = isShock ? 4.6 : (isManga ? 7.2 : (isStarry ? 10.6 : (isGlamour ? 9.8 : 11.5)));

  let irisChildren;
  if (isShock) {
    irisChildren = [
      celShape({
        base: { type: 'ellipse', cx: round2(ix), cy: round2(iy), rx: irx, ry: iry },
        fill: '$iris',
        outline: { color: '$lash', width: 1.5 },
        children: [{ type: 'ellipse', cx: round2(ix), cy: round2(iy), rx: 1.7, ry: 1.9, fill: '$irisPupil' }],
      }),
    ];
  } else if (isManga) {
    // High-contrast shonen manga eye: sharp iris ring, dense radial/upper ink, crisp catchlight
    irisChildren = [
      celShape({
        base: { type: 'ellipse', cx: round2(ix), cy: round2(iy), rx: irx, ry: iry },
        fill: '$iris',
        outline: { color: '$lash', width: 2.0 },
        children: [
          { type: 'ellipse', cx: round2(ix), cy: round2(iy - iry * 0.45), rx: irx * 1.1, ry: iry * 0.65, fill: '$irisDark', alpha: 0.9 },
          { type: 'ellipse', cx: round2(ix), cy: round2(iy), rx: irx * 0.42, ry: iry * 0.46, fill: '$irisPupil' },
          { type: 'ellipse', cx: round2(ix - 2.6), cy: round2(iy - 2.4), rx: 2.1, ry: 1.8, fill: '#ffffff' },
          { type: 'ellipse', cx: round2(ix + 2.4), cy: round2(iy + 2.5), rx: 1.1, ry: 1.1, fill: '#ffffff' },
        ],
      }),
    ];
  } else {
    const pupilNode = isStarry
      ? {
          type: 'path',
          d: `M ${round2(ix)} ${round2(iy - 5.4)} Q ${round2(ix + 1.2)} ${round2(iy - 1.2)} ${round2(ix + 5.2)} ${round2(iy)} ` +
             `Q ${round2(ix + 1.2)} ${round2(iy + 1.2)} ${round2(ix)} ${round2(iy + 5.4)} ` +
             `Q ${round2(ix - 1.2)} ${round2(iy + 1.2)} ${round2(ix - 5.2)} ${round2(iy)} ` +
             `Q ${round2(ix - 1.2)} ${round2(iy - 1.2)} ${round2(ix)} ${round2(iy - 5.4)} Z`,
          fill: '#fffbe0',
        }
      : isCat
        ? {
            type: 'ellipse',
            cx: round2(ix),
            cy: round2(iy + 0.3),
            rx: round2(irx * 0.20),
            ry: round2(iry * 0.64),
            fill: '$irisPupil',
          }
        : {
            type: 'ellipse',
            cx: round2(ix),
            cy: round2(iy + 0.3),
            rx: round2(irx * 0.37),
            ry: round2(iry * 0.41),
            fill: '$irisPupil',
          };

    irisChildren = [
      {
        type: 'path',
        d: `M ${round2(-w * 1.3)} ${round2(-h * 1.4)} L ${round2(w * 1.3)} ${round2(-h * 1.4)} ` +
           `L ${round2(w * 1.3)} ${round2(-h * 0.14)} Q 0 ${round2(-h * 0.32)} ${round2(-w * 1.3)} ${round2(-h * 0.10)} Z`,
        fill: '$scleraShadow',
        alpha: 0.75,
      },
      celShape({
        base: { type: 'ellipse', cx: round2(ix), cy: round2(iy), rx: irx, ry: iry },
        fill: {
          type: 'linear',
          x0: 0,
          y0: 0,
          x1: 0,
          y1: 1,
          stops: [[0, '$irisDark'], [0.42, '$iris'], [0.80, '$irisGlow'], [1, '$irisBounce']],
        },
        outline: { color: '$lash', width: 1.25 },
        children: [
          { type: 'ellipse', cx: round2(ix), cy: round2(iy - iry * 0.56), rx: irx * 1.15, ry: iry * 0.68, fill: '$irisDark', alpha: 0.78 },
          { type: 'ellipse', cx: round2(ix), cy: round2(iy + iry * 0.56), rx: irx * 0.76, ry: iry * 0.42, fill: '$irisBounce', alpha: 0.88 },
          pupilNode,
        ],
      }),
      { type: 'ellipse', cx: round2(ix - 3.8), cy: round2(iy - 3.8), rx: 3.0, ry: 2.3, rotation: -0.35, fill: '#ffffff' },
      { type: 'ellipse', cx: round2(ix + 3.6), cy: round2(iy + 3.6), rx: 1.4, ry: 1.4, fill: '#ffffff', alpha: 0.92 },
      ...(isShy ? [{ type: 'ellipse', cx: round2(ix - 2.6), cy: round2(iy + 5.0), rx: 2.6, ry: 1.3, fill: '#ffffff', alpha: 0.85 }] : []),
    ];
  }

  layers.push({ type: 'mask', mask: { type: 'path', d: scleraD }, children: irisChildren });

  // Upper lash (G-pen heavy ink for manga, winged cat-eye for glamour, arched for moe)
  layers.push(inkStroke({
    points: [
      [innerX - s * 1.2, h * 0.12, 0.42],
      [-s * w * 0.35, topPeakY - h * 0.02, 1.05],
      [s * w * 0.35, topPeakY + h * 0.04, 1.2],
      [outerX + s * 1.5, -wingLift * 0.45, 1.0],
      [outerX + s * (isGlamour ? 5.8 : 4.0), -wingLift * 1.15, 0.26],
    ],
    size: isManga ? 4.4 : (isGlamour ? 5.1 : 4.9),
    taperStart: 0.22,
    taperEnd: 0.28,
    fill: '$lash',
  }));

  if (isGlamour && (isAllure || mode === 'cool' || isStarry)) {
    layers.push(inkStroke({
      points: [
        [outerX - s * 1.0, -wingLift * 0.28, 0.7],
        [outerX + s * 5.0, -wingLift * 0.65, 0.22],
      ],
      size: 2.3,
      taperStart: 0.2,
      taperEnd: 0.5,
      fill: '$lash',
    }));
  }

  // Eyelid crease
  layers.push(inkStroke({
    points: [
      [-s * w * 0.65, topPeakY - 2.8, 0.45],
      [s * w * 0.08, topPeakY - 4.6, 0.95],
      [s * w * 0.82, topPeakY - 2.4 - wingLift * 0.25, 0.4],
    ],
    size: isManga ? 1.5 : 1.35,
    taperStart: 0.35,
    taperEnd: 0.35,
    fill: isManga ? '$lash' : '$skinLine',
    alpha: isManga ? 0.9 : 0.74,
  }));

  // Lower lash accent
  layers.push(inkStroke({
    points: [
      [-s * w * 0.14, botPeakY + 0.5, 0.42],
      [s * w * 0.55, botPeakY - 0.5, 0.88],
      [outerX - s * 0.6, h * 0.25, 0.45],
    ],
    size: isManga ? 2.1 : 1.65,
    taperStart: 0.35,
    taperEnd: 0.35,
    fill: '$lash',
    alpha: 0.85,
  }));

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale * yawScaleX,
    scaleY: scale,
    children: layers,
  };
}

/**
 * Multi-style expressive anime eyebrow (drawn over bangs for clear emotion readability).
 */
export function animeEyebrow(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const side = options.side === 1 ? 1 : -1;
  const style = options.style || 'moe';
  const mood = options.mood || (style === 'manga' ? 'fierce' : 'neutral');
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const offsetY = Number(options.offsetY) || 0;
  const s = side;

  let pts;
  if (mood === 'angry' || mood === 'fierce') {
    pts = [[-s * 12, -16, 1.0], [0, -21, 1.1], [s * 14, -26, 0.5]];
  } else if (mood === 'shy') {
    pts = [[-s * 11, -24.5, 0.7], [0, -21.5, 0.95], [s * 13, -18.5, 0.55]];
  } else if (mood === 'shock') {
    pts = [[-s * 11, -24, 0.6], [0, -29.5, 0.95], [s * 13, -25, 0.5]];
  } else if (mood === 'smug') {
    const lift = s === 1 ? -3.4 : 1.0;
    pts = [[-s * 11, -19.5 + lift * 0.4, 0.7], [s * 2, -24.8 + lift, 1.05], [s * 14, -20.5 + lift * 0.5, 0.5]];
  } else if (mood === 'allure') {
    pts = [[-s * 11.5, -19.5, 0.7], [s * 2.5, -24.5, 1.0], [s * 14.5, -20.8, 0.48]];
  } else {
    pts = [[-s * 11, -21.5, 0.65], [0, -24.8, 1.0], [s * 13, -21.8, 0.55]];
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy + offsetY),
    scaleX: scale,
    scaleY: scale,
    children: [
      inkStroke({
        points: pts,
        size: style === 'manga' ? 3.8 : 2.25,
        taperStart: 0.25,
        taperEnd: 0.35,
        fill: style === 'manga' ? '$lash' : '$hairLine',
        alpha: style === 'manga' ? 0.96 : 0.84,
      }),
    ],
  };
}

/**
 * Multi-style anime/manga nose (`moe`: subtle dot/shadow, `glamour`: sculpted bridge, `manga`: crisp inked 3D bridge & shadow).
 */
export function animeNose(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const style = options.style || 'moe';
  const yaw = Number(options.yaw) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const dir = yaw >= 0 ? 1 : -1;

  const children = [];
  if (style === 'manga') {
    // Sculpted 3D shonen manga nose: crisp bridge ink + nostril shadow + small hatch shadow
    const shadowD = `M ${round2(dir * 0.5)} -7 L ${round2(dir * 5.2)} 2.5 L ${round2(-dir * 1.2)} 4.5 Z`;
    children.push(
      { type: 'path', d: shadowD, fill: '$skinShadow', alpha: 0.9 },
      hatchRegion({ shape: { type: 'path', d: shadowD }, angle: -55, gap: 2.2, lineWidth: 0.85, color: '$skinLine' }),
      inkStroke({
        points: [[0, -8.5, 0.45], [dir * 1.6, -1.5, 0.75], [dir * 4.2, 2.2, 1.05], [dir * 0.6, 3.8, 0.55]],
        size: 1.9,
        taperStart: 0.3,
        taperEnd: 0.35,
        fill: '$skinLine',
      }),
      { type: 'ellipse', cx: round2(-dir * 1.6), cy: 3.4, rx: 1.2, ry: 0.65, fill: '$skinLine' },
    );
  } else if (style === 'glamour') {
    children.push(
      {
        type: 'path',
        d: `M 0 -5 L ${round2(dir * 2.8)} 2.2 L 0 3.6 Z`,
        fill: '$skinShadow',
        alpha: 0.7,
      },
      inkStroke({
        points: [[0, -3.5, 0.4], [dir * 1.6, 1.8, 0.9], [0.2, 3.0, 0.4]],
        size: 1.35,
        taperStart: 0.35,
        taperEnd: 0.35,
        fill: '$skinLine',
        alpha: 0.78,
      }),
      { type: 'ellipse', cx: round2(-dir * 0.8), cy: 0.4, rx: 0.9, ry: 2.0, fill: '#ffffff', alpha: 0.65 },
    );
  } else {
    // Classic moe dot + soft shadow
    children.push(
      { type: 'ellipse', cx: round2(dir * 1.0), cy: 0.8, rx: 1.6, ry: 2.2, fill: '$skinShadow', alpha: 0.65 },
      inkStroke({
        points: [[0, -1.4, 0.5], [dir * 0.9, 1.2, 0.9]],
        size: 1.35,
        taperStart: 0.3,
        taperEnd: 0.3,
        fill: '$skinLine',
        alpha: 0.78,
      }),
    );
  }

  return { type: 'group', x: round2(cx), y: round2(cy), scaleX: scale, scaleY: scale, children };
}

/**
 * Expressive anime/manga mouth covering moe, glamour (glossy lips, fang, cat mouth), and shonen manga grins/shouts.
 */
export function animeMouth(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const expression = options.expression || 'smile';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const layers = [];

  if (expression === 'mangaGrin') {
    // Iconic shonen manga clenched toothy grin with vertical tooth dividers!
    const d = 'M -15 -3 Q 0 1 15 -4 C 15 9 9 13 0 13 C -9 13 -15 9 -15 -3 Z';
    layers.push(celShape({
      base: { type: 'path', d },
      fill: '#ffffff',
      outline: { color: '$skinLine', width: 2.1 },
      children: [
        { type: 'path', d: 'M -15 4.2 Q 0 6.5 15 3.6', fill: null, stroke: { color: '$skinLine', width: 1.4 } },
        { type: 'path', d: 'M -8 -1.8 L -7.5 12 M -2.5 -0.8 L -2.2 13 M 3.2 -1.0 L 3.4 13 M 8.8 -2.2 L 8.4 12', fill: null, stroke: { color: '$skinLine', width: 1.1 }, alpha: 0.85 },
      ],
    }));
  } else if (expression === 'mangaShout') {
    const d = 'M -14 -4 Q 0 -7 14 -4 C 17 8 11 16 0 16 C -11 16 -17 8 -14 -4 Z';
    layers.push(celShape({
      base: { type: 'path', d },
      fill: '$mouthInner',
      outline: { color: '$skinLine', width: 2.2 },
      children: [
        { type: 'path', d: 'M -12 -4 L 12 -4 L 10 1.2 L -10 1.2 Z', fill: '#ffffff', stroke: { color: '$skinLine', width: 1.1 } },
        { type: 'ellipse', cx: 0, cy: 12, rx: 9.5, ry: 5.5, fill: '$tongue' },
      ],
    }));
  } else if (expression === 'glossySmirk') {
    layers.push(
      {
        type: 'path',
        d: 'M -10.5 -0.5 Q -4 -4.2 0 -2.4 Q 4 -4.2 10.5 -0.5 Q 0 7.2 -10.5 -0.5 Z',
        fill: { type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, '$lip', 0.72], [0.55, '$lip', 0.9], [1, '$lipDark', 0.65]] },
      },
      inkStroke({
        points: [[-10.8, -0.4, 0.5], [-2, 1.4, 1.0], [6, 0.6, 0.95], [11.5, -1.6, 0.45]],
        size: 1.9,
        taperStart: 0.3,
        taperEnd: 0.3,
        fill: '$skinLine',
      }),
      { type: 'ellipse', cx: -2.4, cy: 3.0, rx: 3.0, ry: 1.15, fill: '#ffffff', alpha: 0.85 },
      { type: 'ellipse', cx: 2.8, cy: 2.7, rx: 1.2, ry: 0.75, fill: '#ffffff', alpha: 0.72 },
    );
  } else if (expression === 'teasingFang' || expression === 'starryLaugh' || expression === 'happy') {
    const h = expression === 'starryLaugh' ? 11.5 : (expression === 'happy' ? 9.2 : 8.5);
    const w = expression === 'starryLaugh' ? 11.5 : (expression === 'happy' ? 9.2 : 10.2);
    const d = `M ${round2(-w)} -1.8 Q 0 0.4 ${round2(w)} -2.0 C ${round2(w * 0.92)} ${round2(h)} ${round2(-w * 0.92)} ${round2(h)} ${round2(-w)} -1.8 Z`;
    layers.push(
      { type: 'ellipse', cx: 0, cy: round2(h * 0.92), rx: round2(w * 0.6), ry: 2.0, fill: '$lip', alpha: 0.42 },
      celShape({
        base: { type: 'path', d },
        fill: '$mouthInner',
        outline: { color: '$skinLine', width: 1.75 },
        children: [
          { type: 'ellipse', cx: 0, cy: round2(h * 0.76), rx: round2(w * 0.78), ry: round2(h * 0.52), fill: '$tongue' },
          {
            type: 'path',
            d: expression === 'teasingFang'
              ? `M ${round2(-w + 1.5)} -2 L ${round2(w - 1.5)} -2.4 L ${round2(w - 3.4)} 0.4 L 5.6 3.4 L 3.2 0.5 L ${round2(-w + 3.0)} 0.6 Z`
              : `M ${round2(-w + 1.5)} -2 L ${round2(w - 1.5)} -2.2 L ${round2(w - 2.6)} 1.0 L ${round2(-w + 2.6)} 1.0 Z`,
            fill: '#ffffff',
          },
        ],
      }),
    );
  } else if (expression === 'smugCat') {
    layers.push(
      { type: 'ellipse', cx: 0, cy: 2.4, rx: 7.4, ry: 3.2, fill: '$lip', alpha: 0.38 },
      inkStroke({
        points: [[-10.5, -0.6, 0.5], [-5, 2.6, 0.95], [0, -0.2, 0.85], [5, 2.6, 0.95], [11.2, -1.4, 0.5]],
        size: 2.0,
        taperStart: 0.28,
        taperEnd: 0.28,
        fill: '$skinLine',
      }),
    );
  } else if (expression === 'shyWaver') {
    layers.push(
      { type: 'ellipse', cx: 0, cy: 1.8, rx: 6.2, ry: 2.6, fill: '$lip', alpha: 0.48 },
      inkStroke({
        points: [[-7.5, 1.4, 0.5], [-2.5, -0.4, 0.9], [2.5, 1.4, 0.9], [7.5, -0.2, 0.5]],
        size: 1.8,
        taperStart: 0.3,
        taperEnd: 0.3,
        fill: '$skinLine',
      }),
      { type: 'ellipse', cx: -1.5, cy: 2.6, rx: 1.8, ry: 0.7, fill: '#ffffff', alpha: 0.75 },
    );
  } else if (expression === 'angryPout') {
    layers.push(celShape({
      base: { type: 'path', d: 'M -8.5 3.2 Q 0 -3.6 8.5 3.2 Q 0 6.5 -8.5 3.2 Z' },
      fill: '$mouthInner',
      outline: { color: '$skinLine', width: 1.75 },
      children: [{ type: 'ellipse', cx: 0, cy: 5.2, rx: 6.5, ry: 2.8, fill: '$tongue' }],
    }));
  } else if (expression === 'surprised' || expression === 'shockOpen') {
    layers.push(celShape({
      base: { type: 'ellipse', cx: 0, cy: 1.5, rx: expression === 'shockOpen' ? 6.8 : 4.4, ry: expression === 'shockOpen' ? 6.4 : 5.4 },
      fill: '$mouthInner',
      outline: { color: '$skinLine', width: 1.75 },
      children: [{ type: 'ellipse', cx: 0, cy: 4.8, rx: 4.5, ry: 2.8, fill: '$tongue' }],
    }));
  } else {
    layers.push(
      inkStroke({
        points: [[-7.5, -0.8, 0.55], [0, 2.4, 1.0], [7.5, -0.8, 0.55]],
        size: 1.9,
        taperStart: 0.35,
        taperEnd: 0.35,
        fill: '$skinLine',
      }),
      { type: 'ellipse', cx: 0, cy: 4.3, rx: 3.2, ry: 1.1, fill: '$blush', alpha: 0.35 },
    );
  }

  return { type: 'group', x: round2(cx), y: round2(cy), scaleX: scale, scaleY: scale, children: layers };
}

/**
 * Parametric anime ear supporting `human`, `cat` (with fluffy inner ear tufts!), and `elf`.
 */
export function animeEar(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const side = options.side === 1 ? 1 : -1;
  const kind = options.kind || 'human';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number(options.rotation) || 0;
  const layers = [];

  if (kind === 'cat') {
    // Kemonomimi cat ear with outer hair tone, soft pink inner triangle, and fluffy white inner fur tufts!
    const outerD = 'M -16 6 C -20 -12 -10 -32 0 -38 C 12 -28 22 -8 18 10 Q 2 14 -16 6 Z';
    const innerD = 'M -9 4 C -11 -9 -5 -22 0 -27 C 7 -19 13 -5 10 6 Q 0 9 -9 4 Z';
    const tuftD = 'M -8 5 Q -2 -4 1 3 Q 5 -5 10 4 Q 1 10 -8 5 Z';
    layers.push(
      celShape({
        base: { type: 'path', d: outerD },
        fill: options.fill || '$hair',
        outline: { color: options.lineColor || '$hairLine', width: 1.9 },
        children: [
          { type: 'path', d: 'M 4 -36 L 22 10 L 6 12 Z', fill: '$hairShadow', alpha: 0.55 },
          celShape({
            base: { type: 'path', d: innerD },
            fill: options.innerColor || '$blush',
            outline: null,
            children: [
              { type: 'ellipse', cx: 0, cy: -6, rx: 8, ry: 12, fill: '$skin', alpha: 0.38 },
            ],
          }),
          // Fluffy inner ear fur tufts
          { type: 'path', d: tuftD, fill: '#ffffff', alpha: 0.9, stroke: { color: '$hairLine', width: 1.0 } },
        ],
      }),
    );
  } else if (kind === 'elf') {
    const elfD = 'M 0 -8 C -10 -14 -28 -18 -34 -12 C -26 -2 -16 10 0 12 Z';
    layers.push(celShape({
      base: { type: 'path', d: elfD },
      fill: options.fill || '$skin',
      outline: { color: options.lineColor || '$skinLine', width: 1.7 },
      children: [{ type: 'path', d: 'M -4 -4 Q -16 -8 -24 -8 Q -14 2 -4 4 Z', fill: '$skinShadow', alpha: 0.6 }],
    }));
  } else {
    const humanD = 'M 2 -11 C -10 -13 -11 11 2 13 Z';
    layers.push(celShape({
      base: { type: 'path', d: humanD },
      fill: options.fill || '$skin',
      outline: { color: options.lineColor || '$skinLine', width: 1.75 },
      children: [{ type: 'ellipse', cx: -3, cy: 1, rx: 3.4, ry: 5.2, fill: '$skinShadow' }],
    }));
    if (options.earring) {
      layers.push(
        inkStroke({ points: [[-3, 12, 0.8], [-3.5, 20, 0.8]], size: 1.2, taperStart: 0.1, taperEnd: 0.1, fill: '$acc' }),
        celShape({
          base: { type: 'path', d: 'M -3.5 19 L 0 25 L -3.5 30 L -7 25 Z' },
          fill: '$acc',
          outline: { color: '$hairLine', width: 1.0 },
        }),
      );
    }
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX: scale * (side === 1 ? -1 : 1),
    scaleY: scale,
    children: layers,
  };
}

/**
 * Parametric moe/glamour anime head contour with 3/4 yaw, soft airbrush cheek/nose blush (`softGlow`),
 * forehead hair shadow, and returned landmark anchors for eyes, brows, nose, mouth, ears, and neck.
 */
export function animeHead(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Number.isFinite(options.width) ? options.width : 124;
  const height = Number.isFinite(options.height) ? options.height : 120;
  const yaw = Math.max(-0.5, Math.min(0.5, Number.isFinite(options.yaw) ? options.yaw : 0));
  const chinPoint = Math.max(0.2, Math.min(1, Number.isFinite(options.chinPoint) ? options.chinPoint : 0.65));
  const blush = Number.isFinite(options.blush) ? Math.max(0, Math.min(1, options.blush)) : 0.42;
  const blushHatch = options.blushHatch !== false;
  const hairShadow = options.hairShadow !== false;
  const fill = options.fill || '$skin';
  const shadowColor = options.shadowColor || '$skinShadow';
  const blushColor = options.blushColor || '$blush';
  const lineColor = options.lineColor || '$skinLine';
  const outlineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.2;

  const hw = width * 0.5;
  const hh = height * 0.5;
  const shift = yaw * hw * 0.28;
  const chinX = shift * 1.15;
  const chinY = hh * (0.94 + chinPoint * 0.08);
  const topY = -hh * 0.42;
  const jawY = hh * 0.56;

  const faceD =
    `M ${round2(-hw)} ${round2(topY)} ` +
    `Q ${round2(-hw * 1.03)} ${round2(hh * 0.24)} ${round2(-hw * 0.74 + shift * 0.3)} ${round2(jawY)} ` +
    `Q ${round2(-hw * 0.34 + shift * 0.7)} ${round2(chinY * 0.96)} ${round2(chinX)} ${round2(chinY)} ` +
    `Q ${round2(hw * 0.34 + shift * 0.7)} ${round2(chinY * 0.96)} ${round2(hw * 0.74 + shift * 0.3)} ${round2(jawY)} ` +
    `Q ${round2(hw * 1.03)} ${round2(hh * 0.24)} ${round2(hw)} ${round2(topY)} ` +
    `Q 0 ${round2(-hh * 0.85)} ${round2(-hw)} ${round2(topY)} Z`;

  const eyeY = hh * 0.14;
  const browY = -hh * 0.18;
  const noseY = hh * 0.36;
  const mouthY = hh * 0.62;
  const eyeSpan = hw * 0.48;
  const eyeL = [round2(shift - eyeSpan * (1 - yaw * 0.25)), round2(eyeY)];
  const eyeR = [round2(shift + eyeSpan * (1 + yaw * 0.25)), round2(eyeY)];

  const inner = [];
  if (blush > 0) {
    inner.push(
      softGlow({ cx: round2(eyeL[0] - hw * 0.12), cy: round2(eyeY + hh * 0.22), rx: round2(hw * 0.36), ry: round2(hh * 0.2), color: blushColor, alpha: blush }),
      softGlow({ cx: round2(eyeR[0] + hw * 0.12), cy: round2(eyeY + hh * 0.22), rx: round2(hw * 0.36), ry: round2(hh * 0.2), color: blushColor, alpha: blush }),
      softGlow({ cx: round2(shift), cy: round2(noseY - hh * 0.04), rx: round2(hw * 0.24), ry: round2(hh * 0.12), color: blushColor, alpha: blush * 0.35 }),
    );
    if (blushHatch) {
      const lx = eyeL[0] - hw * 0.18;
      const rx = eyeR[0] + hw * 0.06;
      const by = eyeY + hh * 0.24;
      inner.push(
        {
          type: 'path',
          d: `M ${round2(lx)} ${round2(by)} L ${round2(lx + 4)} ${round2(by - 5)} M ${round2(lx + 6)} ${round2(by + 1)} L ${round2(lx + 10)} ${round2(by - 4)}`,
          stroke: { color: blushColor, width: 0.9, lineCap: 'round' },
          alpha: Math.min(0.75, blush * 1.1),
        },
        {
          type: 'path',
          d: `M ${round2(rx)} ${round2(by)} L ${round2(rx + 4)} ${round2(by - 5)} M ${round2(rx + 6)} ${round2(by + 1)} L ${round2(rx + 10)} ${round2(by - 4)}`,
          stroke: { color: blushColor, width: 0.9, lineCap: 'round' },
          alpha: Math.min(0.75, blush * 1.1),
        },
      );
    }
  }
  if (hairShadow) {
    inner.push({
      type: 'path',
      d: `M ${round2(-hw * 1.04)} ${round2(topY)} Q 0 ${round2(topY + hh * 0.28)} ${round2(hw * 1.04)} ${round2(topY)} ` +
         `L ${round2(hw * 1.04)} ${round2(topY + hh * 0.34)} Q 0 ${round2(topY + hh * 0.56)} ${round2(-hw * 1.04)} ${round2(topY + hh * 0.34)} Z`,
      fill: shadowColor,
      alpha: 0.28,
    });
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children: [
      celShape({
        base: { type: 'path', d: faceD },
        fill,
        outline: { color: lineColor, width: outlineWidth },
        children: inner,
      }),
    ],
    anchors: {
      eyeL: [round2(cx + eyeL[0]), round2(cy + eyeL[1])],
      eyeR: [round2(cx + eyeR[0]), round2(cy + eyeR[1])],
      browL: [round2(cx + eyeL[0]), round2(cy + browY)],
      browR: [round2(cx + eyeR[0]), round2(cy + browY)],
      nose: [round2(cx + shift), round2(cy + noseY)],
      mouth: [round2(cx + shift), round2(cy + mouthY)],
      chin: [round2(cx + chinX), round2(cy + chinY)],
      crown: [round2(cx), round2(cy - hh * 0.92)],
      earL: [round2(cx - hw * 0.96), round2(cy + hh * 0.16)],
      earR: [round2(cx + hw * 0.96), round2(cy + hh * 0.16)],
      neck: [round2(cx + shift * 0.25), round2(cy + chinY - 4)],
    },
  };
}
