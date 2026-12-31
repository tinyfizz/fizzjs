// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Layer 1 Safe-Subset Canvas 2D Offscreen Baker & VectorSprite integration.
// Strictly FizzJS contract-compliant: ZERO DOM, ZERO Path2D, ZERO ctx.clip(), ZERO roundRect.

import { assertVectorDoc } from './validate.js';
import { Sprite } from 'fizzjs/2d';
import { parseSvgPath, parseSvgPathForCanvas, traceParsedPath, computeParsedBounds } from './path-parser.js';
import { buildInkPolygon, traceInkPolygon } from './ink-ribbon.js';
import { computeShapeHatchSegments, buildScreentoneDots } from './hatching.js';

function hexToRgba(color, alpha = 1) {
  if (alpha >= 1) return color;
  if (!/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(color)) {
    throw new Error('Gradient stop opacity requires an RGB hex color');
  }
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

function buildPaint(ctx, paint, bounds, palette, recording) {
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
    if (recording && Array.isArray(ctx.ops)) {
      ctx.ops.push({ op: 'radialGradient', args: [paint, bounds] });
      return paint;
    }
    throw new Error('Missing createRadialGradient');
  }
  return null;
}

function traceEllipse(ctx, cx, cy, rx, ry, rotation) {
  ctx.beginPath();
  if (typeof ctx.ellipse === 'function') {
    ctx.ellipse(cx, cy, rx, ry, rotation || 0, 0, Math.PI * 2);
  } else {
    ctx.save();
    try {
      ctx.translate(cx, cy);
      if (rotation) ctx.rotate(rotation);
      ctx.scale(rx, ry);
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
    } finally {
      ctx.restore();
    }
  }
}

function canvasPathCommands(ctx, path, parsed = parseSvgPath(path)) {
  const nativeEllipse = typeof ctx.ellipse === 'function';
  const transformedArc = ['arc', 'save', 'restore', 'translate', 'rotate', 'scale']
    .every((method) => typeof ctx[method] === 'function');
  return /[Aa]/.test(path) && (nativeEllipse || transformedArc) ? parseSvgPathForCanvas(path) : parsed;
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
  traceParsedPath(ctx, canvasPathCommands(ctx, shape.d, parsed));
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

function drawShapeFillAndStroke(ctx, node, palette, recording) {
  const bounds = traceShape(ctx, node);
  if (node.fill) {
    const paint = buildPaint(ctx, node.fill, bounds, palette, recording);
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

function drawScreentoneDots(ctx, node, dots, palette) {
  ctx.beginPath();
  ctx.fillStyle = resolveColorToken(node.color || node.fill || '#111111', palette);
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    ctx.moveTo(dot[0] + dot[2], dot[1]);
    ctx.arc(dot[0], dot[1], dot[2], 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawOutlinePass(ctx, node, strokeSpec, palette) {
  if (!node || node.visible === false || node.alpha === 0 || node.skipOutline) return;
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
        try {
          ctx.translate(node.mirrorX * 2, 0);
          ctx.scale(-1, 1);
          for (let i = 0; i < children.length; i++) drawOutlinePass(ctx, children[i], strokeSpec, palette);
        } finally {
          ctx.restore();
        }
      } else {
        for (let i = 0; i < children.length; i++) drawOutlinePass(ctx, children[i], strokeSpec, palette);
      }
      return;
    }
    if (node.type === 'cel' && node.base) {
      if (node.outlinePath) {
        traceParsedPath(ctx, canvasPathCommands(ctx, node.outlinePath));
      } else {
        traceShape(ctx, node.base);
      }
      applyStroke(ctx, strokeSpec, palette);
      return;
    }
    if ((node.type === 'path' || node.type === 'ellipse') && node.fill) {
      if (node.outlinePath) {
        traceParsedPath(ctx, canvasPathCommands(ctx, node.outlinePath));
      } else {
        traceShape(ctx, node);
      }
      applyStroke(ctx, strokeSpec, palette);
    }
  } finally {
    ctx.restore();
  }
}

function setComposite(ctx, mode) {
  ctx.globalCompositeOperation = mode;
  if (ctx.globalCompositeOperation !== mode) throw new Error('Unsupported composite mode ' + mode);
}

function prepare(ctx, width, height, matrix) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  setComposite(ctx, 'source-over');
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(...matrix);
}

function drawNode(ctx, node, state, matrix, path) {
  if (!node || node.visible === false) return;
  if (node.alpha === 0) return;
  const { palette, width, height, recording, pool, allocate } = state;

  ctx.save();
  try {
    if (node.alpha !== undefined && node.alpha < 1) ctx.globalAlpha *= node.alpha;

    if (node.type === 'group' && !(node.alpha < 1)) {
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
        for (let i = 0; i < children.length; i++) drawNode(ctx, children[i], state, mat, `${path}.children[${i}]`);
        if (creases) {
          for (let i = 0; i < creases.length; i++) drawNode(ctx, creases[i], state, mat, `${path}.creases[${i}]`);
        }
      };

      if (node.mirrorX !== undefined) {
        runGroupContent(localMatrix);
        ctx.save();
        try {
          ctx.translate(node.mirrorX * 2, 0);
          ctx.scale(-1, 1);
          const mirrorMatrix = mulMatrix(localMatrix, [-1, 0, 0, 1, node.mirrorX * 2, 0]);
          runGroupContent(mirrorMatrix);
        } finally {
          ctx.restore();
        }
      } else {
        runGroupContent(localMatrix);
      }
      return;
    }

    if (node.type === 'path' || node.type === 'ellipse') {
      drawShapeFillAndStroke(ctx, node, palette, recording);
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
        ctx.fillStyle = buildPaint(ctx, node.fill || '$line', bounds, palette, recording);
        ctx.fill();
      }
      return;
    }

    if (node.type === 'hatch') {
      drawHatchNode(ctx, node, palette);
      return;
    }

    // Each active isolation level owns a distinct, full-size surface.
    const scratch = pool.pop() ?? allocate('scratch');
    const sctx = scratch.ctx;
    const drawList = (key) => {
      const nodes = node[key] ?? [];
      for (let i = 0; i < nodes.length; i++) drawNode(sctx, nodes[i], state, matrix, `${path}.${key}[${i}]`);
    };
    sctx.save();
    try {
      prepare(sctx, width, height, matrix);
      if (node.type === 'group') {
        drawNode(sctx, { ...node, alpha: 1 }, state, matrix, path);
      } else if (node.type === 'screentone') {
        const bounds = traceShape(sctx, node.shape);
        const dots = buildScreentoneDots(bounds, node);
        if (!dots.length) {
          pool.push(scratch);
          return;
        }
        sctx.fillStyle = '#000000';
        sctx.fill();
        setComposite(sctx, 'source-in');
        drawScreentoneDots(sctx, node, dots, palette);
      } else if (node.type === 'cel') {
        const bounds = traceShape(sctx, node.base);
        if (node.fill) {
          sctx.fillStyle = buildPaint(sctx, node.fill, bounds, palette, recording);
          sctx.fill();
        }
        if (node.children?.length) {
          setComposite(sctx, 'source-atop');
          drawList('children');
          setComposite(sctx, 'source-over');
        }
        if (node.outline) {
          traceShape(sctx, node.base);
          applyStroke(sctx, node.outline, palette);
        }
        drawList('accents');
      } else {
        drawList('children');
        setComposite(sctx, 'destination-in');
        traceShape(sctx, node.mask);
        sctx.fillStyle = '#000000';
        sctx.fill();
      }
    } finally {
      sctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(scratch.canvas, 0, 0);
    pool.push(scratch);
  } catch (cause) {
    throw new Error(`Vector draw ${path}: ${cause?.message ?? cause}`, { cause });
  } finally {
    ctx.restore();
  }
}

function release(canvas) {
  const errors = [];
  try { canvas.width = 0; } catch (error) { errors.push(error); }
  try { canvas.height = 0; } catch (error) { errors.push(error); }
  if (errors.length) throw new AggregateError(errors, 'Vector canvas release failed', { cause: errors[0] });
}

function releaseAll(canvases, errors) {
  for (const canvas of canvases) {
    try { release(canvas); } catch (error) { errors.push(error); }
  }
}

function failure(primary, errors, message) {
  if (!errors.length) return primary;
  return new AggregateError([primary, ...errors], message, { cause: primary });
}


function surface(canvas, width, height) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  if (canvas.width !== width || canvas.height !== height) throw new Error('Invalid canvas dimensions');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Missing 2d context');
  return { canvas, ctx };
}

function bake(host, doc, options, live) {
  assertVectorDoc(doc, options);
  if (typeof host?.createOffscreenCanvas !== 'function') {
    throw new Error('Vector bake requires host.createOffscreenCanvas(width, height)');
  }
  const scale = options.scale ?? 2;
  const [designWidth, designHeight] = doc.viewBox;
  const width = Math.max(1, Math.round(designWidth * scale));
  const height = Math.max(1, Math.round(designHeight * scale));
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) throw new Error('Invalid bake dimensions');
  const owned = new Set();
  const allocate = (stage) => {
    try {
      const canvas = host.createOffscreenCanvas(width, height);
      if (!canvas || typeof canvas !== 'object' || canvas === live || canvas === options.targetCanvas || owned.has(canvas)) {
        throw new Error('Missing or aliased offscreen canvas');
      }
      owned.add(canvas);
      return surface(canvas, width, height);
    } catch (cause) {
      throw new Error(`Vector ${stage}: ${cause?.message ?? cause}`, { cause });
    }
  };

  let result;
  let failed = false;
  let primary;
  try {
    const { canvas, ctx } = options.targetCanvas != null
      ? surface(options.targetCanvas, width, height)
      : allocate('target');
    const palette = { ...doc.palette, ...options.paletteOverrides };
    const recording = typeof host.simulateTap === 'function' && Array.isArray(host.ctx?.ops);
    const state = { palette, width, height, recording, allocate, pool: [] };
    const matrix = [scale, 0, 0, scale, 0, 0];
    ctx.save();
    try {
      prepare(ctx, width, height, matrix);
      for (let i = 0; i < doc.layers.length; i++) {
        drawNode(ctx, doc.layers[i], state, matrix, `layers[${i}]`);
      }
    } finally {
      ctx.restore();
    }
    const pivot = doc.pivot ?? [designWidth / 2, designHeight / 2];
    let owner = owned.has(canvas);
    result = {
      canvas,
      width,
      height,
      designWidth,
      designHeight,
      anchor: [pivot[0] / designWidth, pivot[1] / designHeight],
      dispose() {
        if (!owner) return;
        owner = false;
        release(canvas);
      },
    };
    owned.delete(canvas);
  } catch (error) {
    failed = true;
    primary = error;
  }
  const errors = [];
  releaseAll(owned, errors);
  if (failed || errors.length) {
    if (result && result.canvas !== options.targetCanvas) {
      try { result.dispose(); } catch (error) { errors.push(error); }
    }
    if (failed) throw failure(primary, errors, 'Vector bake and cleanup failed');
    throw new AggregateError(errors, 'Vector bake cleanup failed', { cause: errors[0] });
  }
  return result;
}

export function bakeVectorDoc(host, doc, options = {}) {
  return bake(host, doc, options);
}

// A single copy replaces transparent pixels too. Keep a backup for late write failures.
function copyFrame(ctx, source) {
  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    setComposite(ctx, 'copy');
    ctx.drawImage(source, 0, 0);
  } finally {
    ctx.restore();
  }
}

function commitFrame(host, live, staged) {
  const backup = host.createOffscreenCanvas(live.width, live.height);
  if (!backup || typeof backup !== 'object' || backup === live || backup === staged) throw new Error('Invalid backup canvas');
  try {
    const { ctx } = surface(backup, live.width, live.height);
    copyFrame(ctx, live);
    const target = live.getContext('2d');
    if (!target) throw new Error('Missing 2d context');
    try {
      copyFrame(target, staged);
    } catch (cause) {
      try {
        copyFrame(target, backup);
      } catch (rollback) {
        throw new AggregateError([cause, rollback], 'Vector rollback failed: ' + (cause?.message ?? cause), { cause });
      }
      throw cause;
    }
    return backup;
  } catch (cause) {
    const errors = [];
    releaseAll([backup], errors);
    throw failure(cause, errors, 'Vector commit and cleanup failed');
  }
}

function borrowedView(baked) {
  return { ...baked, anchor: [...baked.anchor], dispose() {} };
}

export function createVectorSprite(host, doc, options = {}) {
  const { scale, width, height, anchor } = options;
  if (options.onCleanupError !== undefined && typeof options.onCleanupError !== 'function') {
    throw new TypeError('onCleanupError must be a function');
  }
  let paletteOverrides = options.paletteOverrides;
  let owner = bake(host, doc, { scale, paletteOverrides });
  let view = borrowedView(owner);
  let disposed = false;
  let busy = false;
  let sprite;
  try {
    sprite = new Sprite({
      texture: owner.canvas,
      width: width ?? owner.designWidth,
      height: height ?? owner.designHeight,
      anchor: anchor ?? owner.anchor,
      x: options.x ?? 0,
      y: options.y ?? 0,
      zIndex: options.zIndex ?? 0,
      interactive: options.interactive ?? false,
    });
  } catch (cause) {
    const errors = [];
    try { owner.dispose(); } catch (error) { errors.push(error); }
    throw failure(cause, errors, 'Vector sprite creation and cleanup failed');
  }
  return {
    sprite,
    get baked() {
      return view;
    },
    rebake(nextOptions = {}) {
      if (disposed) throw new Error('Vector sprite is disposed');
      if (busy) throw new Error('Vector rebake in progress');
      busy = true;
      try {
        let staged;
        let backup;
        let oldOwner;
        let committed = false;
        let failed = false;
        let primary;
        let result;
        try {
          const { doc: nextDoc = doc, paletteOverrides: nextPalette = paletteOverrides } = nextOptions;
          staged = bake(host, nextDoc, { scale, paletteOverrides: nextPalette }, owner.canvas);
          if (owner.width === staged.width && owner.height === staged.height) {
            backup = commitFrame(host, owner.canvas, staged.canvas);
            owner = { ...staged, canvas: owner.canvas, dispose: owner.dispose };
          } else {
            oldOwner = owner;
            owner = staged;
            staged = null;
          }
          doc = nextDoc;
          paletteOverrides = nextPalette;
          sprite.texture = owner.canvas;
          if (width === undefined) sprite.width = owner.designWidth;
          if (height === undefined) sprite.height = owner.designHeight;
          if (anchor === undefined) sprite.anchor = owner.anchor;
          view = borrowedView(owner);
          result = view;
          committed = true;
        } catch (error) {
          failed = true;
          primary = error;
        }
        const errors = [];
        if (backup) releaseAll([backup], errors);
        if (staged) {
          try { staged.dispose(); } catch (error) { errors.push(error); }
        }
        if (oldOwner) {
          try { oldOwner.dispose(); } catch (error) { errors.push(error); }
        }
        if (failed) throw failure(primary, errors, 'Vector rebake and cleanup failed');
        if (errors.length) {
          const error = new AggregateError(errors, 'Vector rebake committed with cleanup failures', { cause: errors[0] });
          error.committed = committed;
          if (options.onCleanupError) {
            try { options.onCleanupError(error); } catch (cause) {
              const reported = new AggregateError([error, cause], 'Vector cleanup error callback failed', { cause });
              reported.committed = true;
              throw reported;
            }
          } else throw error;
        }
        return result;
      } finally {
        busy = false;
      }
    },
    dispose() {
      if (disposed) return;
      if (busy) throw new Error('Vector rebake in progress');
      disposed = true;
      sprite.texture = null;
      owner.dispose();
    },
  };
}
