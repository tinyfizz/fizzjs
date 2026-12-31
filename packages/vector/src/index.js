// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// @tinyfizz/fizzjs-vector default entry — Layer 1 Safe-Subset Core Renderer, Baker, Validator & Primitives.

export { parseSvgPath, traceParsedPath, computeParsedBounds, flattenParsedPath } from './path-parser.js';
export { buildInkPolygon, polygonToSvgPath, traceInkPolygon } from './ink-ribbon.js';
export { hachureFill, shapeToRings, computeShapeHatchSegments, buildScreentoneDots } from './hatching.js';
export { resolveColorToken, bakeVectorDoc, createVectorSprite } from './renderer-canvas.js';
export { compileVectorDocToSvg } from './renderer-svg.js';
export { validateVectorDoc } from './validate.js';

/** Create a contract-safe cel-shaded layer node (base fill + interior source-atop shading + outline). */
export function celShape(options) {
  if (!options?.base) throw new TypeError('celShape requires base');
  return {
    type: 'cel',
    visible: options.visible,
    skipOutline: options.skipOutline,
    outlinePath: options.outlinePath,
    base: options.base,
    fill: options.fill,
    outline: options.outline ?? null,
    children: options.children || [],
    accents: options.accents || [],
    alpha: options.alpha ?? 1,
  };
}

/** Create a variable-width tapered ink stroke node. */
export function inkStroke(options) {
  if (!options?.points) throw new TypeError('inkStroke requires points');
  return {
    type: 'ink',
    visible: options.visible,
    stepsPerSeg: options.stepsPerSeg,
    points: options.points || [],
    size: options.size ?? 3.5,
    taperStart: options.taperStart ?? 0.28,
    taperEnd: options.taperEnd ?? 0.28,
    minTip: options.minTip ?? 0.04,
    fill: options.fill || '$line',
    alpha: options.alpha ?? 1,
  };
}

/** Create a bilateral symmetry group mirrored across `axisX`. */
export function mirrorGroup(axisX, children = []) {
  return { type: 'group', mirrorX: axisX, children };
}

/**
 * Create a two-pass unified-silhouette group:
 * Pass 1 strokes all filled child silhouettes at 2x outline width behind the group,
 * Pass 2 renders child fills/shading on top (erasing all overlapping interior seams),
 * Pass 3 renders optional selective `creases` on top for clean anime line hierarchy.
 */
export function outlineGroup(options = {}) {
  return {
    type: 'group',
    visible: options.visible,
    skipOutline: options.skipOutline,
    mirrorX: options.mirrorX,
    x: options.x,
    y: options.y,
    rotation: options.rotation,
    scaleX: options.scaleX,
    scaleY: options.scaleY,
    alpha: options.alpha,
    outline: options.outline === undefined ? { color: '$line', width: 1.4 } : options.outline,
    children: options.children || [],
    creases: options.creases || [],
  };
}

/** Create a clipped manga parallel or cross-hatching node inside `shape`. */
export function hatchRegion(options) {
  if (!options?.shape) throw new TypeError('hatchRegion requires shape');
  return {
    type: 'hatch',
    visible: options.visible,
    shape: options.shape,
    angle: options.angle ?? -45,
    gap: options.gap ?? 4.5,
    crossHatch: Boolean(options.crossHatch),
    crossAngle: options.crossAngle,
    crossGap: options.crossGap,
    lineWidth: options.lineWidth ?? 1.1,
    taper: options.taper !== false,
    color: options.color || '$line',
    alpha: options.alpha ?? 1,
  };
}

/** Create a manga dot-matrix screentone node clipped to `shape`. */
export function screentoneRegion(options) {
  if (!options?.shape) throw new TypeError('screentoneRegion requires shape');
  return {
    type: 'screentone',
    visible: options.visible,
    shape: options.shape,
    spacing: options.spacing ?? 5.5,
    dotRadius: options.dotRadius,
    angle: options.angle ?? 45,
    fade: options.fade || null,
    color: options.color || '$line',
    alpha: options.alpha ?? 1,
  };
}

/**
 * Soft multi-stop radial airbrush primitive for anime blush, ambient-occlusion shadows,
 * hair sheen halos, and glowing VFX (100% zero-DOM Canvas 2D radial gradient).
 */
export function softGlow(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const rx = Math.max(0.5, Number.isFinite(options.rx) ? options.rx : (Number.isFinite(options.radius) ? options.radius : 18));
  const ry = Math.max(0.5, Number.isFinite(options.ry) ? options.ry : rx);
  const color = options.color || '#ffffff';
  const alpha = Number.isFinite(options.alpha) ? Math.max(0, Math.min(1, options.alpha)) : 0.45;
  const rotation = Number(options.rotation) || 0;
  return {
    type: 'ellipse',
    cx,
    cy,
    rx,
    ry,
    rotation,
    fill: {
      type: 'radial',
      cx: 0.5,
      cy: 0.5,
      r: 0.5,
      stops: [
        [0, color, alpha],
        [0.45, color, Math.round(alpha * 550) / 1000],
        [0.78, color, Math.round(alpha * 160) / 1000],
        [1, color, 0],
      ],
    },
  };
}

function darkenTintHex(hex, darkness, hueShift) {
  let clean = hex.slice(1);
  if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) * 0.5;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const nh = (((h + hueShift) % 360) + 360) % 360;
  const ns = Math.min(0.62, Math.max(0.08, s + 0.06));
  const nl = Math.max(0.16, Math.min(0.58, l * (1 - darkness)));
  const c = (1 - Math.abs(2 * nl - 1)) * ns;
  const x = c * (1 - Math.abs(((nh / 60) % 2) - 1));
  const m = nl - c * 0.5;
  let nr = 0;
  let ng = 0;
  let nb = 0;
  if (nh < 60) [nr, ng, nb] = [c, x, 0];
  else if (nh < 120) [nr, ng, nb] = [x, c, 0];
  else if (nh < 180) [nr, ng, nb] = [0, c, x];
  else if (nh < 240) [nr, ng, nb] = [0, x, c];
  else if (nh < 300) [nr, ng, nb] = [x, 0, c];
  else [nr, ng, nb] = [c, 0, x];
  const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

/**
 * Derive a soft, colored thin lineart `StrokeSpec` from a base hex fill color (or `$token`),
 * avoiding harsh uniform dark borders in anime/cel art.
 */
export function tintedOutline(baseColor, options = {}) {
  const width = Number.isFinite(options.width) ? options.width : 1.15;
  const darkness = Number.isFinite(options.darkness) ? options.darkness : 0.48;
  const hueShift = Number.isFinite(options.hueShift) ? options.hueShift : 12;
  const color = typeof baseColor === 'string' && baseColor.startsWith('#')
    ? darkenTintHex(baseColor, darkness, hueShift)
    : (typeof baseColor === 'string' ? baseColor : '$line');
  return {
    color,
    width,
    lineCap: options.lineCap || 'round',
    lineJoin: options.lineJoin || 'round',
  };
}
