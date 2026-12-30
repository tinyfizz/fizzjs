// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Layer 1 Safe-Subset Canvas 2D Offscreen Baker & VectorSprite integration.
// Strictly FizzJS contract-compliant: ZERO DOM, ZERO Path2D, ZERO ctx.clip(), ZERO roundRect.

import { Sprite } from 'fizzjs/2d';
import { parseSvgPath, traceParsedPath, computeParsedBounds } from './path-parser.js';
import { buildInkPolygon, traceInkPolygon } from './ink-ribbon.js';
import { computeShapeHatchSegments, buildScreentoneDots } from './hatching.js';

function hexToRgba(color, alpha = 1) {
  if (alpha >= 1) return color;
  if (typeof color !== 'string' || !color.startsWith('#')) return color;
  let hex = color.slice(1);
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Resolve a `$token` palette reference or pass through a literal CSS color.
 */
export function resolveColorToken(value, palette) {
  if (typeof value !== 'string') return value;
  if (value.startsWith('$') && palette && Object.hasOwn(palette, value)) {
    return palette[value];
  }
  return value;
}

function mulMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function buildPaint(ctx, paint, bounds, palette) {
  if (!paint) return null;
  if (typeof paint === 'string') return resolveColorToken(paint, palette);
  if (paint.type === 'linear') {
    const x0 = bounds.x + bounds.width * (paint.x0 ?? 0);
    const y0 = bounds.y + bounds.height * (paint.y0 ?? 0);
    const x1 = bounds.x + bounds.width * (paint.x1 ?? 0);
    const y1 = bounds.y + bounds.height * (paint.y1 ?? 1);
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < (paint.stops || []).length; i++) {
      const stop = paint.stops[i];
      const col = resolveColorToken(stop[1], palette);
      grad.addColorStop(stop[0], stop[2] !== undefined ? hexToRgba(col, stop[2]) : col);
    }
    return grad;
  }
  if (paint.type === 'radial') {
    if (typeof ctx.createRadialGradient === 'function') {
      const cx = bounds.x + bounds.width * (paint.cx ?? 0.5);
      const cy = bounds.y + bounds.height * (paint.cy ?? 0.5);
      const radius = Math.max(1, Math.max(bounds.width, bounds.height) * (paint.r ?? 0.5));
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      for (let i = 0; i < (paint.stops || []).length; i++) {
        const stop = paint.stops[i];
        const col = resolveColorToken(stop[1], palette);
        grad.addColorStop(stop[0], stop[2] !== undefined ? hexToRgba(col, stop[2]) : col);
      }
      return grad;
    }
    const first = paint.stops && paint.stops[0];
    return first ? resolveColorToken(first[1], palette) : null;
  }
  return null;
}

function traceEllipse(ctx, cx, cy, rx, ry, rotation) {
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, cy, rx, ry, rotation || 0, 0, Math.PI * 2);
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    if (rotation) ctx.rotate(rotation);
    ctx.scale(rx, ry);
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.restore();
  }
}

function traceShape(ctx, shape) {
  if (shape.type === 'ellipse') {
    traceEllipse(ctx, shape.cx, shape.cy, shape.rx, shape.ry, shape.rotation || 0);
    return {
      x: shape.cx - shape.rx,
      y: shape.cy - shape.ry,
      width: shape.rx * 2,
      height: shape.ry * 2,
    };
  }
  const parsed = parseSvgPath(shape.d);
  traceParsedPath(ctx, parsed);
  return computeParsedBounds(parsed);
}

function applyStroke(ctx, strokeSpec, palette) {
  if (!strokeSpec) return;
  const color = typeof strokeSpec === 'string'
    ? resolveColorToken(strokeSpec, palette)
    : resolveColorToken(strokeSpec.color, palette);
  const width = typeof strokeSpec === 'object' ? (strokeSpec.width ?? 2) : 2;
  if (!color || width <= 0) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = (typeof strokeSpec === 'object' && strokeSpec.lineCap) || 'round';
  ctx.lineJoin = (typeof strokeSpec === 'object' && strokeSpec.lineJoin) || 'round';
  ctx.stroke();
}

function drawShapeFillAndStroke(ctx, node, palette) {
  const bounds = traceShape(ctx, node);
  if (node.fill) {
    const paint = buildPaint(ctx, node.fill, bounds, palette);
    if (paint) {
      ctx.fillStyle = paint;
      ctx.fill();
    }
  }
  if (node.stroke) {
    const strokeSpec = typeof node.stroke === 'object'
      ? node.stroke
      : { color: node.stroke, width: node.strokeWidth ?? 2, lineCap: node.lineCap, lineJoin: node.lineJoin };
    applyStroke(ctx, strokeSpec, palette);
  }
}

function drawHatchNode(ctx, node, palette) {
  const segments = computeShapeHatchSegments(node.shape, node);
  if (segments.length === 0) return;
  const color = resolveColorToken(node.color || node.fill || '#111111', palette);
  const width = Number.isFinite(node.lineWidth) ? node.lineWidth : 1.1;
  const tapered = node.taper !== false;
  if (tapered) {
    ctx.fillStyle = color;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const mx = (seg[0][0] + seg[1][0]) * 0.5;
      const my = (seg[0][1] + seg[1][1]) * 0.5;
      const poly = buildInkPolygon([
        [seg[0][0], seg[0][1], 0.55],
        [mx, my, 1.0],
        [seg[1][0], seg[1][1], 0.55],
      ], { size: width, taperStart: 0.25, taperEnd: 0.25, stepsPerSeg: 3 });
      if (poly.length >= 3) {
        traceInkPolygon(ctx, poly);
        ctx.fill();
      }
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      ctx.moveTo(seg[0][0], seg[0][1]);
      ctx.lineTo(seg[1][0], seg[1][1]);
    }
    ctx.stroke();
  }
}

function drawScreentoneDots(ctx, node, bounds, palette) {
  const dots = buildScreentoneDots(bounds, node);
  if (dots.length === 0) return;
  ctx.fillStyle = resolveColorToken(node.color || node.fill || '#111111', palette);
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    ctx.beginPath();
    ctx.arc(dot[0], dot[1], dot[2], 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOutlinePass(ctx, node, strokeSpec, palette) {
  if (!node || node.visible === false || node.skipOutline) return;
  ctx.save();
  try {
    if (node.type === 'group') {
      if (node.x || node.y) ctx.translate(node.x || 0, node.y || 0);
      if (node.rotation) ctx.rotate(node.rotation);
      if (node.scaleX !== undefined || node.scaleY !== undefined) {
        ctx.scale(node.scaleX ?? 1, node.scaleY ?? 1);
      }
      const children = node.children || [];
      if (node.mirrorX !== undefined) {
        for (let i = 0; i < children.length; i++) drawOutlinePass(ctx, children[i], strokeSpec, palette);
        ctx.save();
        ctx.translate(node.mirrorX * 2, 0);
        ctx.scale(-1, 1);
        for (let i = 0; i < children.length; i++) drawOutlinePass(ctx, children[i], strokeSpec, palette);
        ctx.restore();
      } else {
        for (let i = 0; i < children.length; i++) drawOutlinePass(ctx, children[i], strokeSpec, palette);
      }
      return;
    }
    if (node.type === 'cel' && node.base) {
      if (node.outlinePath) {
        traceParsedPath(ctx, parseSvgPath(node.outlinePath));
      } else {
        traceShape(ctx, node.base);
      }
      applyStroke(ctx, strokeSpec, palette);
      return;
    }
    if ((node.type === 'path' || node.type === 'ellipse') && node.fill) {
      if (node.outlinePath) {
        traceParsedPath(ctx, parseSvgPath(node.outlinePath));
      } else {
        traceShape(ctx, node);
      }
      applyStroke(ctx, strokeSpec, palette);
    }
  } finally {
    ctx.restore();
  }
}

function drawNode(ctx, node, state, matrix) {
  if (!node || node.visible === false) return;
  const { palette, width, height, acquireScratch, releaseScratch } = state;

  ctx.save();
  try {
    if (node.alpha !== undefined && node.alpha < 1) ctx.globalAlpha *= node.alpha;

    if (node.type === 'group') {
      let localMatrix = matrix;
      if (node.x || node.y) {
        ctx.translate(node.x || 0, node.y || 0);
        localMatrix = mulMatrix(localMatrix, [1, 0, 0, 1, node.x || 0, node.y || 0]);
      }
      if (node.rotation) {
        ctx.rotate(node.rotation);
        const c = Math.cos(node.rotation);
        const s = Math.sin(node.rotation);
        localMatrix = mulMatrix(localMatrix, [c, s, -s, c, 0, 0]);
      }
      if (node.scaleX !== undefined || node.scaleY !== undefined) {
        const sx = node.scaleX ?? 1;
        const sy = node.scaleY ?? 1;
        ctx.scale(sx, sy);
        localMatrix = mulMatrix(localMatrix, [sx, 0, 0, sy, 0, 0]);
      }
      const children = node.children || [];
      const creases = Array.isArray(node.creases) ? node.creases : null;
      const runGroupContent = (mat) => {
        if (node.outline) {
          const baseSpec = typeof node.outline === 'object'
            ? node.outline
            : { color: node.outline, width: 1.5 };
          const w = Number.isFinite(baseSpec.width) ? baseSpec.width : 1.5;
          if (w > 0) {
            const doubleSpec = {
              color: baseSpec.color,
              width: w * 2,
              lineCap: baseSpec.lineCap || 'round',
              lineJoin: baseSpec.lineJoin || 'round',
            };
            for (let i = 0; i < children.length; i++) {
              drawOutlinePass(ctx, children[i], doubleSpec, palette);
            }
          }
        }
        for (let i = 0; i < children.length; i++) drawNode(ctx, children[i], state, mat);
        if (creases) {
          for (let i = 0; i < creases.length; i++) drawNode(ctx, creases[i], state, mat);
        }
      };

      if (node.mirrorX !== undefined) {
        runGroupContent(localMatrix);
        ctx.save();
        ctx.translate(node.mirrorX * 2, 0);
        ctx.scale(-1, 1);
        const mirrorMatrix = mulMatrix(localMatrix, [-1, 0, 0, 1, node.mirrorX * 2, 0]);
        runGroupContent(mirrorMatrix);
        ctx.restore();
      } else {
        runGroupContent(localMatrix);
      }
      return;
    }

    if (node.type === 'path' || node.type === 'ellipse') {
      drawShapeFillAndStroke(ctx, node, palette);
      return;
    }

    if (node.type === 'ink') {
      const poly = buildInkPolygon(node.points, node);
      if (poly.length >= 3) {
        traceInkPolygon(ctx, poly);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < poly.length; i++) {
          const px = poly[i][0];
          const py = poly[i][1];
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
        const bounds = { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
        ctx.fillStyle = buildPaint(ctx, node.fill || '$line', bounds, palette);
        ctx.fill();
      }
      return;
    }

    if (node.type === 'hatch') {
      drawHatchNode(ctx, node, palette);
      return;
    }

    if (node.type === 'screentone') {
      const scratch = acquireScratch();
      if (!scratch) {
        const bounds = traceShape(ctx, node.shape);
        drawScreentoneDots(ctx, node, bounds, palette);
        return;
      }
      const sctx = scratch.ctx;
      sctx.save();
      try {
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'source-over';
        sctx.clearRect(0, 0, width, height);
        sctx.setTransform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);

        const bounds = traceShape(sctx, node.shape);
        sctx.fillStyle = '#000000';
        sctx.fill();
        sctx.globalCompositeOperation = 'source-in';
        drawScreentoneDots(sctx, node, bounds, palette);
      } finally {
        sctx.restore();
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(scratch.canvas, 0, 0);
      ctx.restore();
      releaseScratch(scratch);
      return;
    }

    if (node.type === 'cel') {
      const scratch = acquireScratch();
      if (!scratch) {
        // Safe fallback when host lacks createOffscreenCanvas (never calls ctx.clip())
        const bounds = traceShape(ctx, node.base);
        if (node.fill) {
          ctx.fillStyle = buildPaint(ctx, node.fill, bounds, palette);
          ctx.fill();
        }
        if (node.outline) {
          traceShape(ctx, node.base);
          applyStroke(ctx, node.outline, palette);
        }
        if (Array.isArray(node.accents)) {
          for (let i = 0; i < node.accents.length; i++) drawNode(ctx, node.accents[i], state, matrix);
        }
        return;
      }
      const sctx = scratch.ctx;
      sctx.save();
      try {
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'source-over';
        sctx.clearRect(0, 0, width, height);
        sctx.setTransform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);

        const bounds = traceShape(sctx, node.base);
        if (node.fill) {
          sctx.fillStyle = buildPaint(sctx, node.fill, bounds, palette);
          sctx.fill();
        }
        if (Array.isArray(node.children) && node.children.length > 0) {
          sctx.globalCompositeOperation = 'source-atop';
          for (let i = 0; i < node.children.length; i++) drawNode(sctx, node.children[i], state, matrix);
          sctx.globalCompositeOperation = 'source-over';
        }
        if (node.outline) {
          traceShape(sctx, node.base);
          applyStroke(sctx, node.outline, palette);
        }
        if (Array.isArray(node.accents)) {
          for (let i = 0; i < node.accents.length; i++) drawNode(sctx, node.accents[i], state, matrix);
        }
      } finally {
        sctx.restore();
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(scratch.canvas, 0, 0);
      ctx.restore();
      releaseScratch(scratch);
      return;
    }

    if (node.type === 'mask') {
      const scratch = acquireScratch();
      if (!scratch) {
        for (let i = 0; i < (node.children || []).length; i++) drawNode(ctx, node.children[i], state, matrix);
        return;
      }
      const sctx = scratch.ctx;
      sctx.save();
      try {
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'source-over';
        sctx.clearRect(0, 0, width, height);
        sctx.setTransform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);

        for (let i = 0; i < (node.children || []).length; i++) drawNode(sctx, node.children[i], state, matrix);

        sctx.globalCompositeOperation = 'destination-in';
        traceShape(sctx, node.mask);
        sctx.fillStyle = '#000000';
        sctx.fill();
      } finally {
        sctx.restore();
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(scratch.canvas, 0, 0);
      ctx.restore();
      releaseScratch(scratch);
    }
  } finally {
    ctx.restore();
  }
}

/**
 * Bake a Layer 1 VectorDoc onto an offscreen canvas using `host.createOffscreenCanvas(w, h)`.
 * Uses a reusable scratch pool and disposes scratch buffers immediately after baking.
 */
export function bakeVectorDoc(host, doc, options = {}) {
  if (!host || typeof host.createOffscreenCanvas !== 'function') {
    throw new Error('FizzJS Vector: bakeVectorDoc requires host.createOffscreenCanvas(width, height)');
  }
  const scale = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 2;
  const viewBox = Array.isArray(doc?.viewBox) ? doc.viewBox : [220, 220];
  const designWidth = Math.max(1, Number(viewBox[0]) || 220);
  const designHeight = Math.max(1, Number(viewBox[1]) || 220);
  const width = Math.max(1, Math.round(designWidth * scale));
  const height = Math.max(1, Math.round(designHeight * scale));

  const targetCanvas = options.targetCanvas || host.createOffscreenCanvas(width, height);
  if (!targetCanvas || typeof targetCanvas.getContext !== 'function') {
    throw new Error('FizzJS Vector: host.createOffscreenCanvas returned an invalid canvas');
  }
  if (targetCanvas.width !== width) targetCanvas.width = width;
  if (targetCanvas.height !== height) targetCanvas.height = height;

  const ctx = targetCanvas.getContext('2d');
  if (!ctx) throw new Error('FizzJS Vector: failed to acquire 2d context for offscreen vector bake');

  const pool = [];
  const acquireScratch = () => {
    if (pool.length > 0) return pool.pop();
    const canvas = host.createOffscreenCanvas(width, height);
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    const scratchCtx = canvas.getContext('2d');
    return scratchCtx ? { canvas, ctx: scratchCtx } : null;
  };
  const releaseScratch = (item) => {
    if (item) pool.push(item);
  };

  const palette = { ...(doc?.palette || {}), ...(options.paletteOverrides || {}) };
  const baseMatrix = [scale, 0, 0, scale, 0, 0];

  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const state = { palette, width, height, acquireScratch, releaseScratch };
    const layers = Array.isArray(doc?.layers) ? doc.layers : [];
    for (let i = 0; i < layers.length; i++) {
      drawNode(ctx, layers[i], state, baseMatrix);
    }
  } finally {
    ctx.restore();
    for (let i = 0; i < pool.length; i++) {
      pool[i].canvas.width = 0;
      pool[i].canvas.height = 0;
    }
    pool.length = 0;
  }

  const pivot = Array.isArray(doc?.pivot) && doc.pivot.length === 2
    ? doc.pivot
    : [designWidth * 0.5, designHeight * 0.5];

  return {
    canvas: targetCanvas,
    width,
    height,
    designWidth,
    designHeight,
    anchor: [pivot[0] / designWidth, pivot[1] / designHeight],
    dispose() {
      targetCanvas.width = 0;
      targetCanvas.height = 0;
    },
  };
}

/**
 * Bake a VectorDoc into a ready-to-attach FizzJS `Sprite` with normalized anchor from `doc.pivot`,
 * plus `.rebake(nextDocOrOverrides)` for runtime palette/expression swaps and `.dispose()`.
 */
export function createVectorSprite(host, doc, options = {}) {
  let currentDoc = doc;
  let currentOverrides = options.paletteOverrides || null;
  const scale = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 2;
  let baked = bakeVectorDoc(host, currentDoc, { scale, paletteOverrides: currentOverrides });

  const sprite = new Sprite({
    texture: baked.canvas,
    width: options.width ?? baked.designWidth,
    height: options.height ?? baked.designHeight,
    anchor: options.anchor ?? baked.anchor,
    x: options.x || 0,
    y: options.y || 0,
    zIndex: options.zIndex || 0,
    interactive: options.interactive ?? false,
  });

  return {
    sprite,
    get baked() {
      return baked;
    },
    rebake(nextOptions = {}) {
      if (nextOptions.doc) currentDoc = nextOptions.doc;
      if (nextOptions.paletteOverrides !== undefined) currentOverrides = nextOptions.paletteOverrides;
      baked = bakeVectorDoc(host, currentDoc, {
        scale,
        paletteOverrides: currentOverrides,
        targetCanvas: baked.canvas,
      });
      sprite.texture = baked.canvas;
      if (options.width === undefined) sprite.width = baked.designWidth;
      if (options.height === undefined) sprite.height = baked.designHeight;
      if (options.anchor === undefined) sprite.anchor = baked.anchor;
      return baked;
    },
    dispose() {
      baked.dispose();
      sprite.texture = null;
    },
  };
}
