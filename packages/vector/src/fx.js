// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// @tinyfizz/fizzjs-vector/fx — Layer 1.5 Fractal Jagged Path & Layer 2 Weather, Atmosphere & Particle Stamp Factories.
// Bake stamps once via `bakeVectorDoc` and feed directly into `@tinyfizz/fizzjs-effects` `SpriteParticlePool` / `ScreenFX2D`.

import { createRng } from 'fizzjs/core';
import { celShape, inkStroke } from './index.js';
import { taperBlade, fluffContour, radialCluster } from './organic.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

export const WEATHER_PALETTES = Object.freeze({
  sunny: Object.freeze({
    $skyTop: '#56b4f5',
    $skyBot: '#d9f3ff',
    $sun: '#ffe066',
    $sunGlow: '#fff4b8',
    $cloud: '#ffffff',
    $cloudShadow: '#c7dff5',
    $fog: '#eef8ff',
    $rain: '#7cc8ff',
    $rainHi: '#ffffff',
    $snow: '#ffffff',
    $snowShadow: '#cfe8ff',
    $bolt: '#ffffff',
    $boltGlow: '#7dd3fc',
    $wind: '#ffffff',
    $flameOuter: '#ff5938',
    $flameMid: '#ffb703',
    $flameCore: '#fff9cc',
    $smoke: '#e2e8f0',
    $smokeShadow: '#94a3b8',
    $magic: '#38bdf8',
    $magicGlow: '#bae6fd',
    $line: '#28405c',
  }),
  sunset: Object.freeze({
    $skyTop: '#5c3b78',
    $skyBot: '#ff9a6b',
    $sun: '#ffcf5c',
    $sunGlow: '#ff8a5b',
    $cloud: '#ffe0d4',
    $cloudShadow: '#b8768c',
    $fog: '#ffd9cc',
    $rain: '#f7b2a6',
    $rainHi: '#fff5f0',
    $snow: '#fff2ed',
    $snowShadow: '#deb3bf',
    $bolt: '#fff5cc',
    $boltGlow: '#fb923c',
    $wind: '#ffe8d6',
    $flameOuter: '#ff4d2e',
    $flameMid: '#ffae2b',
    $flameCore: '#fff8c4',
    $smoke: '#d6b8c4',
    $smokeShadow: '#8c667a',
    $magic: '#f59e0b',
    $magicGlow: '#fde68a',
    $line: '#3d2238',
  }),
  night: Object.freeze({
    $skyTop: '#0f172a',
    $skyBot: '#29355c',
    $sun: '#fef08a',
    $sunGlow: '#93c5fd',
    $cloud: '#47557a',
    $cloudShadow: '#232c47',
    $fog: '#64749c',
    $rain: '#93c5fd',
    $rainHi: '#e0f2fe',
    $snow: '#e2e8f0',
    $snowShadow: '#94a3b8',
    $bolt: '#ffffff',
    $boltGlow: '#818cf8',
    $wind: '#cbd5e1',
    $flameOuter: '#f97316',
    $flameMid: '#facc15',
    $flameCore: '#ffffff',
    $smoke: '#64748b',
    $smokeShadow: '#334155',
    $magic: '#a78bfa',
    $magicGlow: '#ddd6fe',
    $line: '#0b1120',
  }),
  rainy: Object.freeze({
    $skyTop: '#4c5c75',
    $skyBot: '#94a7bd',
    $sun: '#e2e8f0',
    $sunGlow: '#cbd5e1',
    $cloud: '#8596ad',
    $cloudShadow: '#526178',
    $fog: '#cbd5e1',
    $rain: '#bae6fd',
    $rainHi: '#ffffff',
    $snow: '#f1f5f9',
    $snowShadow: '#94a3b8',
    $bolt: '#ffffff',
    $boltGlow: '#38bdf8',
    $wind: '#e2e8f0',
    $flameOuter: '#fb7185',
    $flameMid: '#fbbf24',
    $flameCore: '#ffffff',
    $smoke: '#cbd5e1',
    $smokeShadow: '#64748b',
    $magic: '#38bdf8',
    $magicGlow: '#e0f2fe',
    $line: '#1e293b',
  }),
  storm: Object.freeze({
    $skyTop: '#1e2236',
    $skyBot: '#434c69',
    $sun: '#cbd5e1',
    $sunGlow: '#94a3b8',
    $cloud: '#4a526e',
    $cloudShadow: '#23283d',
    $fog: '#647091',
    $rain: '#bae6fd',
    $rainHi: '#ffffff',
    $snow: '#e2e8f0',
    $snowShadow: '#94a3b8',
    $bolt: '#ffffff',
    $boltGlow: '#60a5fa',
    $wind: '#cbd5e1',
    $flameOuter: '#f97316',
    $flameMid: '#fde047',
    $flameCore: '#ffffff',
    $smoke: '#64748b',
    $smokeShadow: '#334155',
    $magic: '#60a5fa',
    $magicGlow: '#dbeafe',
    $line: '#111424',
  }),
  snow: Object.freeze({
    $skyTop: '#7ea2c9',
    $skyBot: '#e3f0fc',
    $sun: '#fffbeb',
    $sunGlow: '#ffffff',
    $cloud: '#f8fbff',
    $cloudShadow: '#bfd4eb',
    $fog: '#ffffff',
    $rain: '#bae6fd',
    $rainHi: '#ffffff',
    $snow: '#ffffff',
    $snowShadow: '#b8d7f5',
    $bolt: '#ffffff',
    $boltGlow: '#7dd3fc',
    $wind: '#ffffff',
    $flameOuter: '#f97316',
    $flameMid: '#facc15',
    $flameCore: '#ffffff',
    $smoke: '#f1f5f9',
    $smokeShadow: '#94a3b8',
    $magic: '#7dd3fc',
    $magicGlow: '#ffffff',
    $line: '#334d6e',
  }),
});

/**
 * Deterministic seeded fractal jagged polyline generator (powers lightning bolts, rock cracks, ice fractures, and jagged edges).
 * Returns `{ points: Array<[number, number]>, d: string }`.
 */
export function jaggedPath(start, end, options = {}) {
  const s = Array.isArray(start) ? start : [0, 0];
  const e = Array.isArray(end) ? end : [0, 100];
  const segments = Math.max(2, Math.min(32, Math.round(Number(options.segments) || 8)));
  const jaggedness = Number.isFinite(options.jaggedness) ? options.jaggedness : 16;
  const rng = options.rng || createRng(options.seed ?? 0x7a4c21);
  const nextRand = () => (typeof rng.next === 'function' ? rng.next() : 0.5);

  const dx = e[0] - s[0];
  const dy = e[1] - s[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const points = [[round2(s[0]), round2(s[1])]];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const jitter = (nextRand() * 2 - 1) * jaggedness * (0.45 + 0.55 * envelope);
    const px = s[0] + dx * t + nx * jitter;
    const py = s[1] + dy * t + ny * jitter;
    points.push([round2(px), round2(py)]);
  }
  points.push([round2(e[0]), round2(e[1])]);

  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i][0]} ${points[i][1]}`;
  }
  return { points, d };
}

/**
 * Stylized cel sun, crescent moon, or full moon with soft atmospheric glow halo.
 */
export function celSunMoon(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Math.max(8, Number.isFinite(options.radius) ? options.radius : 26);
  const kind = options.kind || 'sun';
  const fill = options.fill || '$sun';
  const glow = options.glow || '$sunGlow';
  const lineColor = options.lineColor || '$line';
  const children = [
    {
      type: 'ellipse',
      cx: 0,
      cy: 0,
      rx: round2(radius * 2.1),
      ry: round2(radius * 2.1),
      fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, glow, 0.72], [0.55, glow, 0.25], [1, glow, 0]] },
    },
  ];

  if (kind === 'sun') {
    if (options.rays !== false) {
      children.push(radialCluster({
        cx: 0,
        cy: 0,
        count: 10,
        radius: radius * 1.16,
        buildItem({ angle, x, y, index }) {
          const rayLen = index % 2 === 0 ? radius * 0.55 : radius * 0.34;
          return taperBlade({
            root: [x, y],
            tip: [x + Math.cos(angle) * rayLen, y + Math.sin(angle) * rayLen],
            widthRoot: radius * 0.22,
            widthMid: radius * 0.16,
            tipShape: 'sharp',
            openRoot: true,
            fill,
            outlineColor: lineColor,
            outlineWidth: 1.2,
          });
        },
      }));
    }
    children.push(celShape({
      base: { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius), ry: round2(radius) },
      fill,
      outline: { color: lineColor, width: 1.7 },
      children: [{ type: 'ellipse', cx: round2(-radius * 0.24), cy: round2(-radius * 0.24), rx: round2(radius * 0.45), ry: round2(radius * 0.32), fill: '#ffffff', alpha: 0.55 }],
    }));
  } else if (kind === 'crescent') {
    const r = radius;
    const d =
      `M ${round2(r * 0.25)} ${round2(-r * 0.96)} ` +
      `A ${round2(r)} ${round2(r)} 0 1 0 ${round2(r * 0.25)} ${round2(r * 0.96)} ` +
      `A ${round2(r * 0.84)} ${round2(r * 0.84)} 0 0 1 ${round2(r * 0.25)} ${round2(-r * 0.96)} Z`;
    children.push(celShape({
      base: { type: 'path', d },
      fill,
      outline: { color: lineColor, width: 1.6 },
      children: [{ type: 'ellipse', cx: round2(-r * 0.45), cy: round2(-r * 0.18), rx: round2(r * 0.26), ry: round2(r * 0.46), fill: '#ffffff', alpha: 0.45 }],
    }));
  } else {
    children.push(celShape({
      base: { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius), ry: round2(radius) },
      fill,
      outline: { color: lineColor, width: 1.6 },
      children: [
        { type: 'ellipse', cx: round2(-radius * 0.28), cy: round2(-radius * 0.18), rx: round2(radius * 0.20), ry: round2(radius * 0.17), fill: glow, alpha: 0.45 },
        { type: 'ellipse', cx: round2(radius * 0.26), cy: round2(radius * 0.22), rx: round2(radius * 0.16), ry: round2(radius * 0.13), fill: glow, alpha: 0.4 },
        { type: 'ellipse', cx: round2(radius * 0.12), cy: round2(-radius * 0.36), rx: round2(radius * 0.11), ry: round2(radius * 0.09), fill: glow, alpha: 0.36 },
      ],
    }));
  }

  return { type: 'group', x: round2(cx), y: round2(cy), children };
}

/**
 * Translucent stylized multi-band rainbow arc.
 */
export function celRainbow(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Math.max(30, Number.isFinite(options.radius) ? options.radius : 120);
  const bandWidth = Number.isFinite(options.bandWidth) ? options.bandWidth : 7;
  const alpha = Number.isFinite(options.alpha) ? options.alpha : 0.45;
  const colors = options.colors || ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'];
  const children = [];

  for (let i = 0; i < colors.length; i++) {
    const r = radius - i * (bandWidth * 0.92);
    if (r <= 4) break;
    children.push({
      type: 'path',
      d: `M ${round2(cx - r)} ${round2(cy)} A ${round2(r)} ${round2(r)} 0 0 1 ${round2(cx + r)} ${round2(cy)}`,
      fill: null,
      stroke: { color: colors[i], width: bandWidth },
      alpha,
    });
  }
  return { type: 'group', children };
}

/**
 * Soft billowy mist/fog bank built on `fluffContour` for parallax weather depth.
 */
export function celFogBand(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Math.max(40, Number.isFinite(options.width) ? options.width : 180);
  const height = Math.max(16, Number.isFinite(options.height) ? options.height : 40);
  const alpha = Number.isFinite(options.alpha) ? options.alpha : 0.55;
  return fluffContour({
    cx,
    cy,
    rx: width * 0.5,
    ry: height * 0.5,
    lobes: 9,
    amplitude: 0.22,
    style: 'cloud',
    flatBottom: true,
    seed: options.seed ?? 0x4b12f9,
    fill: {
      type: 'linear',
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 1,
      stops: [[0, options.fill || '$fog', alpha], [1, options.fill || '$fog', alpha * 0.12]],
    },
    outline: false,
  });
}

/**
 * Deterministic branching lightning bolt (outer electric glow + white core + tapered sub-branches).
 */
export function celLightning(options = {}) {
  const start = options.start || [0, 0];
  const end = options.end || [10, 140];
  const seed = options.seed ?? 0x5c3e19;
  const rng = options.rng || createRng(seed);
  const segments = Math.max(4, Math.round(Number(options.segments) || 9));
  const jaggedness = Number.isFinite(options.jaggedness) ? options.jaggedness : 18;
  const width = Number.isFinite(options.width) ? options.width : 6;
  const coreColor = options.coreColor || '$bolt';
  const glowColor = options.glowColor || '$boltGlow';

  const main = jaggedPath(start, end, { segments, jaggedness, rng });
  const mainWeighted = main.points.map((pt, idx) => [pt[0], pt[1], 1.15 - (idx / (main.points.length - 1)) * 0.8]);

  const children = [
    inkStroke({ points: mainWeighted, size: width * 2.8, taperStart: 0.05, taperEnd: 0.35, fill: glowColor, alpha: 0.34 }),
    inkStroke({ points: mainWeighted, size: width * 1.55, taperStart: 0.05, taperEnd: 0.35, fill: glowColor, alpha: 0.72 }),
    inkStroke({ points: mainWeighted, size: width * 0.82, taperStart: 0.05, taperEnd: 0.38, fill: coreColor, alpha: 0.98 }),
  ];

  // Deterministic forked sub-branches
  const branchCount = Math.max(0, Math.min(4, Math.round(Number.isFinite(options.branches) ? options.branches : 2)));
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const len = Math.hypot(dx, dy) || 1;
  for (let b = 0; b < branchCount; b++) {
    const idx = Math.max(1, Math.min(main.points.length - 2, Math.floor(((b + 1) / (branchCount + 1)) * main.points.length)));
    const origin = main.points[idx];
    const side = b % 2 === 0 ? 1 : -1;
    const bLen = len * (0.28 + (typeof rng.next === 'function' ? rng.next() * 0.16 : 0.08));
    const ang = Math.atan2(dy, dx) + side * (0.48 + (typeof rng.next === 'function' ? rng.next() * 0.25 : 0.12));
    const bEnd = [origin[0] + Math.cos(ang) * bLen, origin[1] + Math.sin(ang) * bLen];
    const sub = jaggedPath(origin, bEnd, { segments: 4, jaggedness: jaggedness * 0.5, rng });
    const subWeighted = sub.points.map((pt, i) => [pt[0], pt[1], 0.85 - (i / (sub.points.length - 1)) * 0.72]);
    children.push(
      inkStroke({ points: subWeighted, size: width * 1.1, taperStart: 0.08, taperEnd: 0.45, fill: glowColor, alpha: 0.55 }),
      inkStroke({ points: subWeighted, size: width * 0.48, taperStart: 0.08, taperEnd: 0.45, fill: coreColor, alpha: 0.95 }),
    );
  }

  return { type: 'group', children };
}

/**
 * Sweeping curled cel-shaded wind gust ribbon.
 */
export function windRibbon(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Number.isFinite(options.width) ? options.width : 110;
  const color = options.color || '$wind';
  const alpha = Number.isFinite(options.alpha) ? options.alpha : 0.8;
  const hw = width * 0.5;

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children: [
      inkStroke({
        points: [
          [-hw, 6, 0.2],
          [-hw * 0.25, -4, 0.95],
          [hw * 0.42, 4, 1.0],
          [hw * 0.86, -8, 0.75],
          [hw * 0.68, -22, 0.55],
          [hw * 0.44, -14, 0.2],
        ],
        size: 4.5,
        taperStart: 0.35,
        taperEnd: 0.35,
        fill: color,
        alpha,
      }),
      inkStroke({
        points: [
          [-hw * 0.65, 16, 0.15],
          [0, 12, 0.85],
          [hw * 0.55, 18, 0.2],
        ],
        size: 2.8,
        taperStart: 0.4,
        taperEnd: 0.4,
        fill: color,
        alpha: alpha * 0.72,
      }),
    ],
  };
}

/**
 * Particle stamp: glossy cel raindrop or angled rain streak (bake once for `SpriteParticlePool`).
 */
export function rainDropStamp(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const variant = options.variant === 'streak' ? 'streak' : 'drop';
  const fill = options.fill || '$rain';
  const hi = options.highlight || '$rainHi';
  const lineColor = options.lineColor || '$line';

  if (variant === 'streak') {
    return {
      type: 'group',
      x: round2(cx),
      y: round2(cy),
      scaleX: scale,
      scaleY: scale,
      rotation: Number.isFinite(options.rotation) ? options.rotation : 0.24,
      children: [
        inkStroke({ points: [[0, -18, 0.15], [0, 4, 0.85], [0, 18, 1.05]], size: 3.2, taperStart: 0.55, taperEnd: 0.12, fill, alpha: 0.82 }),
        inkStroke({ points: [[-0.5, -6, 0.2], [-0.5, 12, 0.8]], size: 1.2, taperStart: 0.4, taperEnd: 0.2, fill: hi, alpha: 0.85 }),
      ],
    };
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      celShape({
        base: { type: 'path', d: 'M 0 -13 C 4 -5 8 2 8 6 C 8 11 4.4 14 0 14 C -4.4 14 -8 11 -8 6 C -8 2 -4 -5 0 -13 Z' },
        fill,
        outline: { color: lineColor, width: 1.3 },
        children: [{ type: 'ellipse', cx: -2.4, cy: 5, rx: 1.8, ry: 3.2, rotation: -0.2, fill: hi, alpha: 0.9 }],
      }),
    ],
  };
}

/**
 * Particle stamp: 6-fold crystalline snowflake (`radialCluster`) or soft snow puff.
 */
export function snowFlakeStamp(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Math.max(6, Number.isFinite(options.radius) ? options.radius : 14);
  const variant = options.variant === 'puff' ? 'puff' : 'crystal';
  const fill = options.fill || '$snow';
  const shadow = options.shadow || '$snowShadow';

  if (variant === 'puff') {
    return {
      type: 'group',
      x: round2(cx),
      y: round2(cy),
      children: [
        {
          type: 'ellipse',
          cx: 0,
          cy: 0,
          rx: round2(radius),
          ry: round2(radius),
          fill: { type: 'radial', cx: 0.4, cy: 0.4, r: 0.6, stops: [[0, fill, 0.98], [0.7, shadow, 0.65], [1, shadow, 0]] },
        },
      ],
    };
  }

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    children: [
      {
        type: 'ellipse',
        cx: 0,
        cy: 0,
        rx: round2(radius * 1.15),
        ry: round2(radius * 1.15),
        fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, shadow, 0.42], [1, shadow, 0]] },
      },
      radialCluster({
        cx: 0,
        cy: 0,
        count: 6,
        radius: 0,
        buildItem({ angle }) {
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const ex = cosA * radius;
          const ey = sinA * radius;
          const bx = cosA * radius * 0.58;
          const by = sinA * radius * 0.58;
          const b1x = bx + Math.cos(angle + 0.72) * radius * 0.34;
          const b1y = by + Math.sin(angle + 0.72) * radius * 0.34;
          const b2x = bx + Math.cos(angle - 0.72) * radius * 0.34;
          const b2y = by + Math.sin(angle - 0.72) * radius * 0.34;
          return {
            type: 'path',
            d: `M 0 0 L ${round2(ex)} ${round2(ey)} M ${round2(b1x)} ${round2(b1y)} L ${round2(bx)} ${round2(by)} L ${round2(b2x)} ${round2(b2y)}`,
            fill: null,
            stroke: { color: fill, width: Math.max(1.5, radius * 0.14) },
          };
        },
      }),
      { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.22), ry: round2(radius * 0.22), fill },
    ],
  };
}

/**
 * Particle stamp: drifting stylized leaf or petal (`leaf`, `sakura`, `autumn`).
 */
export function leafPetalStamp(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const kind = options.kind || 'leaf';
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number(options.rotation) || 0;
  const fill = options.fill || (kind === 'sakura' ? '#ffb7cf' : (kind === 'autumn' ? '#eb6e34' : '#68bf4b'));
  const lineColor = options.lineColor || '$line';

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX: scale,
    scaleY: scale,
    children: [
      taperBlade({
        root: [0, 14],
        tip: [0, -14],
        bend: kind === 'sakura' ? 2 : 4,
        widthRoot: kind === 'sakura' ? 8 : 5,
        widthMid: kind === 'sakura' ? 16 : 14,
        tipShape: kind === 'sakura' ? 'notched' : 'sharp',
        openRoot: false,
        fill,
        outlineColor: lineColor,
        outlineWidth: 1.4,
        vein: kind !== 'sakura',
      }),
    ],
  };
}

/**
 * Particle stamp: layered cel-shaded stylized flame tongue.
 */
export function flameStamp(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const outer = options.outerColor || '$flameOuter';
  const mid = options.midColor || '$flameMid';
  const core = options.coreColor || '$flameCore';
  const lineColor = options.lineColor || '$line';

  const outerD = 'M 0 -24 C 8 -14 16 -4 14 8 C 12 18 6 22 0 22 C -6 22 -12 18 -14 8 C -16 -4 -8 -14 0 -24 Z';
  const midD = 'M 0 -12 C 6 -4 10 3 9 11 C 8 17 4 20 0 20 C -4 20 -8 17 -9 11 C -10 3 -6 -4 0 -12 Z';
  const coreD = 'M 0 -2 C 3 3 5 8 4.5 13 C 4 17 2 18.5 0 18.5 C -2 18.5 -4 17 -4.5 13 C -5 8 -3 3 0 -2 Z';

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      celShape({
        base: { type: 'path', d: outerD },
        fill: outer,
        outline: { color: lineColor, width: 1.6 },
        children: [
          { type: 'path', d: midD, fill: mid },
          { type: 'path', d: coreD, fill: core },
        ],
      }),
    ],
  };
}

/**
 * Particle stamp: soft billowy cel smoke/dust/explosion puff.
 */
export function smokePuffStamp(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Math.max(8, Number.isFinite(options.radius) ? options.radius : 18);
  const fill = options.fill || '$smoke';
  const shadow = options.shadow || '$smokeShadow';
  const lineColor = options.lineColor || '$line';

  return fluffContour({
    cx,
    cy,
    rx: radius,
    ry: radius * 0.88,
    lobes: 7,
    amplitude: 0.20,
    style: 'cloud',
    seed: options.seed ?? 0x82c41e,
    fill,
    outline: options.outline === false ? false : { color: lineColor, width: 1.5 },
    children: [
      { type: 'ellipse', cx: round2(cx + radius * 0.25), cy: round2(cy + radius * 0.26), rx: round2(radius * 0.9), ry: round2(radius * 0.65), fill: shadow, alpha: 0.55 },
      { type: 'ellipse', cx: round2(cx - radius * 0.24), cy: round2(cy - radius * 0.24), rx: round2(radius * 0.36), ry: round2(radius * 0.22), fill: '#ffffff', alpha: 0.55 },
    ],
  });
}

/**
 * Particle stamp: water drop impact splash crown & droplets.
 */
export function splashStamp(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const fill = options.fill || '$rain';
  const hi = options.highlight || '$rainHi';

  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      { type: 'ellipse', cx: 0, cy: 6, rx: 14, ry: 4.2, fill: null, stroke: { color: hi, width: 1.8 }, alpha: 0.85 },
      taperBlade({ root: [-6, 4], tip: [-13, -10], bend: -2, widthRoot: 4, widthMid: 3.5, openRoot: true, fill, outline: false }),
      taperBlade({ root: [0, 3], tip: [0, -14], widthRoot: 4.5, widthMid: 3.5, openRoot: true, fill: hi, outline: false }),
      taperBlade({ root: [6, 4], tip: [13, -10], bend: 2, widthRoot: 4, widthMid: 3.5, openRoot: true, fill, outline: false }),
    ],
  };
}

/**
 * Arcane rotatable geometric magic circle (`radialCluster` runes + concentric rings + star polygon).
 */
export function magicCircle(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const radius = Math.max(18, Number.isFinite(options.radius) ? options.radius : 56);
  const points = Math.max(3, Math.min(8, Math.round(Number(options.points) || 6)));
  const color = options.color || '$magic';
  const glow = options.glow || '$magicGlow';

  const buildStar = (count, rad, phase) => {
    let d = '';
    for (let i = 0; i < count; i++) {
      const a = phase + (i / count) * Math.PI * 2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      d += (i === 0 ? `M ${round2(px)} ${round2(py)}` : ` L ${round2(px)} ${round2(py)}`);
    }
    return d + ' Z';
  };

  const innerR = radius * 0.78;
  const children = [
    {
      type: 'ellipse',
      cx: 0,
      cy: 0,
      rx: round2(radius * 1.18),
      ry: round2(radius * 1.18),
      fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, glow, 0.28], [0.7, color, 0.14], [1, color, 0]] },
    },
    { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius), ry: round2(radius), fill: null, stroke: { color, width: 2.2 } },
    { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.84), ry: round2(radius * 0.84), fill: null, stroke: { color: glow, width: 1.4 } },
    { type: 'path', d: buildStar(Math.max(3, Math.floor(points / 2)), innerR, -Math.PI * 0.5), fill: null, stroke: { color, width: 1.6 } },
    { type: 'path', d: buildStar(Math.max(3, Math.floor(points / 2)), innerR, Math.PI * 0.5), fill: null, stroke: { color, width: 1.6 } },
    radialCluster({
      cx: 0,
      cy: 0,
      count: points * 2,
      radius: radius * 0.92,
      buildItem({ x, y, index }) {
        return {
          type: 'ellipse',
          cx: round2(x),
          cy: round2(y),
          rx: index % 2 === 0 ? 2.4 : 1.5,
          ry: index % 2 === 0 ? 2.4 : 1.5,
          fill: glow,
        };
      },
    }),
    { type: 'ellipse', cx: 0, cy: 0, rx: round2(radius * 0.28), ry: round2(radius * 0.28), fill: null, stroke: { color: glow, width: 1.6 } },
  ];

  return { type: 'group', x: round2(cx), y: round2(cy), rotation: Number(options.rotation) || 0, children };
}

/**
 * Wrap any centered FX/particle stamp node into a tight, ready-to-bake `VectorDoc`
 * so `bakeVectorDoc(host, createStampDoc(snowFlakeStamp()))` feeds directly into `SpriteParticlePool`.
 */
export function createStampDoc(stampNode, options = {}) {
  const size = Math.max(16, Number.isFinite(options.size) ? options.size : 48);
  const half = size * 0.5;
  const palette = options.palette || WEATHER_PALETTES.sunny;
  return {
    viewBox: [size, size],
    pivot: [half, half],
    palette,
    layers: [
      {
        type: 'group',
        x: half,
        y: half,
        children: stampNode ? [stampNode] : [],
      },
    ],
  };
}
