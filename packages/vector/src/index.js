// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// @tinyfizz/fizzjs-vector default entry — Layer 1 Safe-Subset Core Renderer, Baker, Validator & Primitives.

export { parseSvgPath, traceParsedPath, computeParsedBounds, flattenParsedPath } from './path-parser.js';
export { buildInkPolygon, polygonToSvgPath, traceInkPolygon } from './ink-ribbon.js';
export { hachureFill, shapeToRings, computeShapeHatchSegments, buildScreentoneDots } from './hatching.js';
export { resolveColorToken, bakeVectorDoc, createVectorSprite } from './renderer-canvas.js';
export { compileVectorDocToSvg } from './renderer-svg.js';
export { validateVectorDoc } from './validate.js';

/** Create a contract-safe cel-shaded layer node (base fill + interior source-atop shading + outline). */
export function celShape(options = {}) {
  return {
    type: 'cel',
    base: options.base,
    fill: options.fill,
    outline: options.outline ?? null,
    children: options.children || [],
    accents: options.accents || [],
    alpha: options.alpha ?? 1,
  };
}

/** Create a variable-width tapered ink stroke node. */
export function inkStroke(options = {}) {
  return {
    type: 'ink',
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

/** Create a clipped manga parallel or cross-hatching node inside `shape`. */
export function hatchRegion(options = {}) {
  return {
    type: 'hatch',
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
export function screentoneRegion(options = {}) {
  return {
    type: 'screentone',
    shape: options.shape,
    spacing: options.spacing ?? 5.5,
    dotRadius: options.dotRadius,
    angle: options.angle ?? 45,
    fade: options.fade || null,
    color: options.color || '$line',
    alpha: options.alpha ?? 1,
  };
}
