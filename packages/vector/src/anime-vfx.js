// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Reusable Japanese anime VFX, manga speech bubbles, action speed lines, and emotion symbols.

import { createRng } from 'fizzjs/core';
import { celShape, inkStroke } from './index.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

/** Classic 4-point concave anime "kirakira" sparkle star. */
export function sparkleStar(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const rx = Number.isFinite(options.rx) ? options.rx : 10;
  const ry = Number.isFinite(options.ry) ? options.ry : 12;
  const inner = Number.isFinite(options.inner) ? options.inner : 0.22;
  const fill = options.fill || '#fff7c2';
  const glow = options.glow === undefined ? '#ffd86b' : options.glow;
  const alpha = options.alpha ?? 1;

  const ix = rx * inner;
  const iy = ry * inner;
  const d =
    `M ${round2(cx)} ${round2(cy - ry)} ` +
    `Q ${round2(cx + ix * 0.5)} ${round2(cy - iy * 0.5)} ${round2(cx + rx)} ${round2(cy)} ` +
    `Q ${round2(cx + ix * 0.5)} ${round2(cy + iy * 0.5)} ${round2(cx)} ${round2(cy + ry)} ` +
    `Q ${round2(cx - ix * 0.5)} ${round2(cy + iy * 0.5)} ${round2(cx - rx)} ${round2(cy)} ` +
    `Q ${round2(cx - ix * 0.5)} ${round2(cy - iy * 0.5)} ${round2(cx)} ${round2(cy - ry)} Z`;

  const children = [];
  if (glow) {
    children.push({
      type: 'ellipse',
      cx: round2(cx),
      cy: round2(cy),
      rx: round2(rx * 1.45),
      ry: round2(ry * 1.45),
      fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, glow, 0.55], [1, glow, 0]] },
    });
  }
  children.push({ type: 'path', d, fill });
  return { type: 'group', alpha, children };
}

/** Drifting cel-shaded anime rose petal. */
export function rosePetal(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number(options.rotation) || 0;
  const fill = options.fill || '#e63963';
  const shadow = options.shadow || '#8c1438';
  const hi = options.hi || '#ffacc2';
  const alpha = options.alpha ?? 0.95;
  const d = 'M 0 -10 C 6 -12 12 -6 10 1 C 8 7 3 11 -2 12 C -5 8 -10 4 -9 -3 C -8 -9 -3 -12 0 -10 Z';
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX: scale,
    scaleY: scale,
    alpha,
    children: [
      celShape({
        base: { type: 'path', d },
        fill: { type: 'linear', x0: 0, y0: 0, x1: 1, y1: 1, stops: [[0, hi], [0.42, fill], [1, shadow]] },
        outline: { color: shadow, width: 0.9 },
        children: [
          { type: 'path', d: 'M -8 -3 C -5 -9 3 -10 8 -5 C 4 -4 -2 -2 -6 2 Z', fill: hi, alpha: 0.55 },
          { type: 'path', d: 'M 10 1 C 8 7 3 11 -2 12 C 2 7 6 3 7 -2 Z', fill: shadow, alpha: 0.45 },
        ],
      }),
    ],
  };
}

/** Glossy anime floating heart pop. */
export function heartPop(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const rotation = Number(options.rotation) || 0;
  const fill = options.fill || '#ff5c8a';
  const hi = options.hi || '#ffd1e0';
  const line = options.line || '#9e1f4a';
  const alpha = options.alpha ?? 0.95;
  const d = 'M 0 -4 C 0 -10 -10 -11 -10 -3 C -10 4 0 10 0 12 C 0 10 10 4 10 -3 C 10 -11 0 -10 0 -4 Z';
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    rotation,
    scaleX: scale,
    scaleY: scale,
    alpha,
    children: [
      celShape({
        base: { type: 'path', d },
        fill: { type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, hi], [0.35, fill], [1, line]] },
        outline: { color: line, width: 1.2 },
        children: [{ type: 'ellipse', cx: -4, cy: -4.2, rx: 2.3, ry: 1.4, rotation: -0.5, fill: '#ffffff', alpha: 0.85 }],
      }),
    ],
  };
}

/** Classic glossy anime sweat drop. */
export function sweatDrop(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const d = 'M 0 -12 C 3 -4 8 2 8 7 C 8 12 4.5 15 0 15 C -4.5 15 -8 12 -8 7 C -8 2 -3 -4 0 -12 Z';
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      celShape({
        base: { type: 'path', d },
        fill: { type: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, '#ffffff'], [0.45, '#bfe9ff'], [1, '#58b4f0']] },
        outline: { color: '#2b5885', width: 1.4 },
        children: [{ type: 'ellipse', cx: -2.4, cy: 5.5, rx: 1.8, ry: 3.4, rotation: -0.2, fill: '#ffffff', alpha: 0.9 }],
      }),
    ],
  };
}

/** High-contrast manga popping anger vein with crisp white rim. */
export function angerVein(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const scale = Number.isFinite(options.scale) ? options.scale : 1;
  const color = options.color || '#ff385c';
  const rim = options.rim || '#ffffff';
  const arc = (sx, sy, size, col) => ({
    type: 'group',
    scaleX: sx,
    scaleY: sy,
    children: [
      inkStroke({
        points: [[2.8, 10, 0.72], [3.6, 3.6, 1.0], [10, 2.8, 0.72]],
        size,
        taperStart: 0.32,
        taperEnd: 0.32,
        fill: col,
      }),
    ],
  });
  return {
    type: 'group',
    x: round2(cx),
    y: round2(cy),
    scaleX: scale,
    scaleY: scale,
    children: [
      arc(1, 1, 5.4, rim),
      arc(-1, 1, 5.4, rim),
      arc(1, -1, 5.4, rim),
      arc(-1, -1, 5.4, rim),
      arc(1, 1, 3.0, color),
      arc(-1, 1, 3.0, color),
      arc(1, -1, 3.0, color),
      arc(-1, -1, 3.0, color),
    ],
  };
}

/** Vertical forehead gloom/shock shadow lines. */
export function gloomLines(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const width = Number.isFinite(options.width) ? options.width : 82;
  const height = Number.isFinite(options.height) ? options.height : 38;
  const count = Math.max(2, Math.round(Number(options.count) || 9));
  const color = options.color || '#2b2448';
  const children = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = cx - width * 0.5 + t * width;
    const h = height * (0.65 + 0.35 * Math.sin(t * Math.PI));
    children.push(inkStroke({
      points: [[x, cy - h * 0.4, 0.9], [x, cy + h * 0.6, 0.25]],
      size: 2.1,
      taperStart: 0.15,
      taperEnd: 0.5,
      fill: color,
      alpha: 0.65,
    }));
  }
  return { type: 'group', children };
}

/** Anime shock lightning bolts around head. */
export function shockBolts(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const color = options.color || '#ffe652';
  const line = options.line || '#2e1a3d';
  const bolt = (x, y, sx, rot, sc) => ({
    type: 'group',
    x: round2(x),
    y: round2(y),
    rotation: rot,
    scaleX: sx * sc,
    scaleY: sc,
    children: [
      {
        type: 'path',
        d: 'M -10 -20 L 3 -5 L -4 -2 L 10 17 L -5 3 L 2 0 Z',
        fill: color,
        stroke: { color: line, width: 1.5 },
      },
    ],
  });
  return {
    type: 'group',
    children: [
      bolt(cx - 72, cy - 30, 1, -0.45, 1.3),
      bolt(cx + 74, cy - 28, -1, 0.45, 1.3),
    ],
  };
}

/** Sweeping anime energy slash aura. */
export function energySlashAura(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const color = options.color || '#a78bfa';
  const glow = options.glow || '#c4b5fd';
  const hi = options.hi || '#ffffff';
  return {
    type: 'group',
    children: [
      {
        type: 'ellipse',
        cx: round2(cx),
        cy: round2(cy),
        rx: 95,
        ry: 95,
        fill: { type: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, glow, 0.28], [0.65, color, 0.12], [1, color, 0]] },
      },
      inkStroke({
        points: [
          [cx - 86, cy + 56, 0.2],
          [cx - 72, cy - 18, 0.85],
          [cx - 12, cy - 82, 1.15],
          [cx + 62, cy - 72, 0.65],
          [cx + 92, cy - 28, 0.15],
        ],
        size: 8.5,
        taperStart: 0.35,
        taperEnd: 0.4,
        fill: color,
        alpha: 0.72,
      }),
      inkStroke({
        points: [
          [cx - 82, cy + 48, 0.15],
          [cx - 68, cy - 16, 0.75],
          [cx - 12, cy - 78, 1.0],
          [cx + 58, cy - 68, 0.5],
        ],
        size: 3.4,
        taperStart: 0.3,
        taperEnd: 0.4,
        fill: hi,
        alpha: 0.88,
      }),
    ],
  };
}

/** Foreground sweeping anime energy ribbon. */
export function foregroundEnergySlash(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const color = options.color || '#a78bfa';
  const hi = options.hi || '#ffffff';
  return {
    type: 'group',
    children: [
      inkStroke({
        points: [
          [cx - 96, cy + 78, 0.12],
          [cx - 54, cy + 92, 0.75],
          [cx + 12, cy + 72, 1.15],
          [cx + 74, cy + 16, 0.85],
          [cx + 102, cy - 52, 0.15],
        ],
        size: 9.5,
        taperStart: 0.35,
        taperEnd: 0.4,
        fill: color,
        alpha: 0.72,
      }),
      inkStroke({
        points: [
          [cx - 88, cy + 80, 0.1],
          [cx - 48, cy + 90, 0.65],
          [cx + 14, cy + 70, 1.0],
          [cx + 72, cy + 16, 0.68],
          [cx + 98, cy - 46, 0.1],
        ],
        size: 3.4,
        taperStart: 0.3,
        taperEnd: 0.38,
        fill: hi,
        alpha: 0.92,
      }),
    ],
  };
}

/**
 * Manga speech bubble (`oval`, `shout`, `thought`) with directional pointer tail.
 */
export function speechBubble(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const rx = Number.isFinite(options.rx) ? options.rx : 52;
  const ry = Number.isFinite(options.ry) ? options.ry : 32;
  const style = options.style || 'oval';
  const tail = Array.isArray(options.tail) ? options.tail : [cx - rx * 0.65, cy + ry * 1.45];
  const fill = options.fill || '#ffffff';
  const strokeColor = options.strokeColor || '$line';
  const strokeWidth = Number.isFinite(options.strokeWidth) ? options.strokeWidth : 2.2;

  if (style === 'shout') {
    const spikes = Math.max(10, Math.round(Number(options.spikes) || 16));
    let d = '';
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i / (spikes * 2)) * Math.PI * 2;
      const mul = i % 2 === 0 ? 1.18 : 0.82;
      const px = cx + Math.cos(ang) * rx * mul;
      const py = cy + Math.sin(ang) * ry * mul;
      d += (i === 0 ? `M ${round2(px)} ${round2(py)}` : ` L ${round2(px)} ${round2(py)}`);
    }
    d += ' Z';
    return {
      type: 'group',
      children: [{ type: 'path', d, fill, stroke: { color: strokeColor, width: strokeWidth } }],
    };
  }

  if (style === 'thought') {
    const dx = tail[0] - cx;
    const dy = tail[1] - cy;
    return {
      type: 'group',
      children: [
        { type: 'ellipse', cx: round2(cx), cy: round2(cy), rx: round2(rx), ry: round2(ry), fill, stroke: { color: strokeColor, width: strokeWidth } },
        { type: 'ellipse', cx: round2(cx + dx * 0.68), cy: round2(cy + dy * 0.68), rx: 7, ry: 5.5, fill, stroke: { color: strokeColor, width: strokeWidth * 0.85 } },
        { type: 'ellipse', cx: round2(tail[0]), cy: round2(tail[1]), rx: 3.8, ry: 3.2, fill, stroke: { color: strokeColor, width: strokeWidth * 0.8 } },
      ],
    };
  }

  // Oval speech bubble with unified tail
  const dx = tail[0] - cx;
  const dy = tail[1] - cy;
  const tailAng = Math.atan2(dy / ry, dx / rx);
  const spread = 0.24;
  const a1 = tailAng - spread;
  const a2 = tailAng + spread;
  const t1 = [cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry];
  const t2 = [cx + Math.cos(a2) * rx, cy + Math.sin(a2) * ry];

  return {
    type: 'group',
    children: [
      { type: 'ellipse', cx: round2(cx), cy: round2(cy), rx: round2(rx), ry: round2(ry), fill, stroke: { color: strokeColor, width: strokeWidth } },
      {
        type: 'path',
        d: `M ${round2(t1[0])} ${round2(t1[1])} Q ${round2((t1[0] + tail[0]) * 0.5)} ${round2((t1[1] + tail[1]) * 0.5)} ${round2(tail[0])} ${round2(tail[1])} ` +
           `Q ${round2((t2[0] + tail[0]) * 0.5)} ${round2((t2[1] + tail[1]) * 0.5)} ${round2(t2[0])} ${round2(t2[1])} Z`,
        fill,
        stroke: { color: strokeColor, width: strokeWidth },
      },
      // Cover inner ellipse seam at tail base
      { type: 'ellipse', cx: round2(cx), cy: round2(cy), rx: round2(rx - strokeWidth * 0.7), ry: round2(ry - strokeWidth * 0.7), fill },
    ],
  };
}

/**
 * Manga action speed lines VFX (radial focus burst around `(cx, cy)` or directional parallel streaks).
 */
export function speedLinesVfx(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const mode = options.mode === 'directional' ? 'directional' : 'radial';
  const count = Math.max(6, Math.round(Number(options.count) || 36));
  const innerRadius = Number.isFinite(options.innerRadius) ? options.innerRadius : 75;
  const outerRadius = Number.isFinite(options.outerRadius) ? options.outerRadius : 190;
  const color = options.color || '$line';
  const alpha = options.alpha ?? 0.9;
  const rng = options.rng || createRng(options.seed ?? 0x91e4a7);
  const nextRand = () => (typeof rng.next === 'function' ? rng.next() : 0.5);

  const children = [];
  if (mode === 'directional') {
    const angle = Number.isFinite(options.angle) ? options.angle : 0;
    const span = Number.isFinite(options.span) ? options.span : 220;
    const len = Number.isFinite(options.length) ? options.length : 180;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const nx = -sinA;
    const ny = cosA;
    for (let i = 0; i < count; i++) {
      const offset = ((i / (count - 1)) - 0.5) * span + (nextRand() - 0.5) * 8;
      const shift = (nextRand() - 0.5) * len * 0.35;
      const halfL = len * (0.35 + nextRand() * 0.35);
      const bx = cx + nx * offset + cosA * shift;
      const by = cy + ny * offset + sinA * shift;
      children.push(inkStroke({
        points: [
          [bx - cosA * halfL, by - sinA * halfL, 0.2],
          [bx, by, 1.0],
          [bx + cosA * halfL, by + sinA * halfL, 0.2],
        ],
        size: 1.2 + nextRand() * 2.4,
        taperStart: 0.4,
        taperEnd: 0.4,
        fill: color,
        alpha,
      }));
    }
    return { type: 'group', children };
  }

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (nextRand() - 0.5) * 0.08;
    const r0 = innerRadius * (0.85 + nextRand() * 0.35);
    const r1 = outerRadius * (0.9 + nextRand() * 0.25);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    children.push(inkStroke({
      points: [
        [cx + cosA * r0, cy + sinA * r0, 0.08],
        [cx + cosA * (r0 + (r1 - r0) * 0.55), cy + sinA * (r0 + (r1 - r0) * 0.55), 0.72],
        [cx + cosA * r1, cy + sinA * r1, 1.15],
      ],
      size: 1.4 + nextRand() * 2.6,
      taperStart: 0.48,
      taperEnd: 0.06,
      fill: color,
      alpha,
    }));
  }
  return { type: 'group', children };
}
