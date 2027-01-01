// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Structural and token validator for Layer 1 FizzJS Vector Safe-Subset documents.

import { parseSvgPath } from './path-parser.js';

const VALID_NODE_TYPES = new Set(['group', 'path', 'ellipse', 'ink', 'cel', 'mask', 'hatch', 'screentone']);
function unit(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function checkPath(d, path, issues) {
  try {
    parseSvgPath(d);
  } catch (error) {
    issues.push({ path, code: 'INVALID_PATH', message: error.message });
  }
}

function checkColorRef(value, palette, pathLabel, issues) {
  if (typeof value === 'string') {
    if (!value.trim()) issues.push({ path: pathLabel, code: 'INVALID_COLOR', message: 'Expected a color' });
    if (value.startsWith('$') && (!palette || !Object.hasOwn(palette, value) || typeof palette[value] !== 'string' || !palette[value].trim())) {
      issues.push({ path: pathLabel, code: 'UNKNOWN_TOKEN', message: `Unknown palette token "${value}"` });
    }
    return;
  }
  if (value && typeof value === 'object') {
    if (value.type !== 'linear' && value.type !== 'radial') {
      issues.push({ path: pathLabel, code: 'INVALID_PAINT', message: `Unsupported paint type "${value.type}"` });
      return;
    }
    for (const key of value.type === 'linear' ? ['x0', 'y0', 'x1', 'y1'] : ['cx', 'cy', 'r']) {
      if (value[key] !== undefined && (!Number.isFinite(value[key]) || (key === 'r' && value.r <= 0))) {
        issues.push({ path: pathLabel + '.' + key, code: 'INVALID_PAINT', message: 'Invalid gradient geometry' });
      }
    }
    if (!Array.isArray(value.stops) || value.stops.length === 0) {
      issues.push({ path: pathLabel, code: 'EMPTY_STOPS', message: 'Gradient paint requires at least one stop' });
      return;
    }
    for (let i = 0; i < value.stops.length; i++) {
      const stop = value.stops[i];
      if (!Array.isArray(stop) || !unit(stop[0]) || typeof stop[1] !== 'string' || !stop[1] ||
          stop.length > 3 || (stop.length === 3 && !unit(stop[2]))) {
        issues.push({ path: `${pathLabel}.stops[${i}]`, code: 'INVALID_STOP', message: 'Gradient stop must be [offset, color, alpha?]' });
      } else {
        checkColorRef(stop[1], palette, `${pathLabel}.stops[${i}][1]`, issues);
      }
    }
  }
}

function checkShape(shape, pathLabel, issues) {
  if (!shape || typeof shape !== 'object') {
    issues.push({ path: pathLabel, code: 'MISSING_SHAPE', message: 'Expected a path or ellipse shape object' });
    return;
  }
  if (shape.type === 'ellipse') {
    if ((shape.rotation !== undefined && !Number.isFinite(shape.rotation)) ||
        !Number.isFinite(shape.cx) || !Number.isFinite(shape.cy) ||
        !Number.isFinite(shape.rx) || !Number.isFinite(shape.ry) || shape.rx <= 0 || shape.ry <= 0) {
      issues.push({ path: pathLabel, code: 'INVALID_ELLIPSE', message: 'Ellipse requires finite cx, cy and positive rx, ry' });
    }
    return;
  }
  if (shape.type === 'path') {
    checkPath(shape.d, pathLabel + '.d', issues);
    return;
  }
  issues.push({ path: pathLabel, code: 'INVALID_SHAPE_TYPE', message: `Expected "path" or "ellipse", got "${shape.type}"` });
}

function checkNode(node, palette, pathLabel, issues) {
  if (!node || typeof node !== 'object') {
    issues.push({ path: pathLabel, code: 'INVALID_NODE', message: 'Layer node must be an object' });
    return;
  }
  if (!VALID_NODE_TYPES.has(node.type)) {
    issues.push({ path: pathLabel, code: 'UNKNOWN_NODE_TYPE', message: `Unsupported node type "${node.type}"` });
    return;
  }

  const invalid = (key) => issues.push({
    path: pathLabel + '.' + key, code: 'INVALID_FIELD', message: 'Invalid ' + key,
  });
  for (const spec of [node, node.stroke, node.outline]) {
    if (spec?.lineCap !== undefined && !['round', 'butt', 'square'].includes(spec.lineCap)) invalid('lineCap');
    if (spec?.lineJoin !== undefined && !['round', 'bevel', 'miter'].includes(spec.lineJoin)) invalid('lineJoin');
  }
  if (node.alpha !== undefined && !unit(node.alpha)) invalid('alpha');
  for (const key of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'mirrorX', 'angle', 'crossAngle', 'strokeWidth']) {
    if (node[key] !== undefined && !Number.isFinite(node[key])) invalid(key);
  }
  for (const key of ['spacing', 'gap', 'crossGap', 'dotRadius', 'lineWidth', 'size']) {
    if (node[key] !== undefined && (!Number.isFinite(node[key]) || node[key] <= 0)) invalid(key);
  }
  for (const key of ['taperStart', 'taperEnd', 'minTip']) {
    if (node[key] !== undefined && !unit(node[key])) invalid(key);
  }
  for (const key of ['children', 'accents', 'creases']) {
    if (node[key] !== undefined && !Array.isArray(node[key])) invalid(key);
  }
  for (const key of ['visible', 'skipOutline', 'crossHatch', 'taper']) {
    if (node[key] !== undefined && typeof node[key] !== 'boolean') invalid(key);
  }
  for (const key of ['stroke', 'outline']) {
    const spec = node[key];
    if (spec != null && typeof spec !== 'string' && (typeof spec.color !== 'string' ||
        (spec.width !== undefined && !Number.isFinite(spec.width)))) invalid(key);
  }
  if (node.stepsPerSeg !== undefined && (!Number.isSafeInteger(node.stepsPerSeg) || node.stepsPerSeg < 1)) invalid('stepsPerSeg');
  if (node.type === 'ink' && (node.points?.length - 1) * Math.max(2, node.stepsPerSeg ?? 10) > 65536) {
    invalid('stepsPerSeg');
  }
  if (node.fade != null && !['top-to-bottom', 'bottom-to-top'].includes(node.fade)) invalid('fade');
  if (node.outlinePath != null) checkPath(node.outlinePath, pathLabel + '.outlinePath', issues);
  if (node.fill != null && typeof node.fill !== 'string' && typeof node.fill !== 'object') invalid('fill');
  if (node.color != null && typeof node.color !== 'string') invalid('color');
  if (node.type === 'ink' && !node.fill) checkColorRef('$line', palette, pathLabel + '.fill', issues);
  if (node.fill != null) checkColorRef(node.fill, palette, `${pathLabel}.fill`, issues);
  if (node.stroke) {
    const strokeColor = typeof node.stroke === 'object' ? node.stroke.color : node.stroke;
    if (strokeColor) checkColorRef(strokeColor, palette, `${pathLabel}.stroke`, issues);
  }
  if (node.outline) {
    const outlineColor = typeof node.outline === 'object' ? node.outline.color : node.outline;
    if (outlineColor) checkColorRef(outlineColor, palette, `${pathLabel}.outline`, issues);
  }
  if (node.color != null) checkColorRef(node.color, palette, `${pathLabel}.color`, issues);

  if (node.type === 'path' || node.type === 'ellipse') {
    checkShape(node, pathLabel, issues);
  } else if (node.type === 'ink') {
    if (!Array.isArray(node.points) || node.points.length < 2 ||
        node.points.some(point => !Array.isArray(point) || ![2, 3].includes(point.length) || !point.every(Number.isFinite))) {
      issues.push({ path: `${pathLabel}.points`, code: 'INVALID_INK', message: 'Ink node requires at least 2 finite control points' });
    }
  } else if (node.type === 'cel') {
    checkShape(node.base, `${pathLabel}.base`, issues);
    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i++) checkNode(node.children[i], palette, `${pathLabel}.children[${i}]`, issues);
    }
    if (Array.isArray(node.accents)) {
      for (let i = 0; i < node.accents.length; i++) checkNode(node.accents[i], palette, `${pathLabel}.accents[${i}]`, issues);
    }
  } else if (node.type === 'mask') {
    checkShape(node.mask, `${pathLabel}.mask`, issues);
    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i++) checkNode(node.children[i], palette, `${pathLabel}.children[${i}]`, issues);
    }
  } else if (node.type === 'group') {
    if (Array.isArray(node.children)) {
      for (let i = 0; i < node.children.length; i++) checkNode(node.children[i], palette, `${pathLabel}.children[${i}]`, issues);
    }
    if (Array.isArray(node.creases)) {
      for (let i = 0; i < node.creases.length; i++) checkNode(node.creases[i], palette, `${pathLabel}.creases[${i}]`, issues);
    }
  } else if (node.type === 'hatch' || node.type === 'screentone') {
    checkShape(node.shape, `${pathLabel}.shape`, issues);
  }
}

/**
 * Validate a FizzJS VectorDoc against the Layer 1 safe-subset contract.
 * Returns `{ valid: boolean, issues: Array<{ path, code, message }> }`.
 */
export function validateVectorDoc(doc, options = {}) {
  const issues = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, issues: [{ path: '', code: 'INVALID_DOC', message: 'Vector document must be an object' }] };
  }
  if (!Array.isArray(doc.viewBox) || doc.viewBox.length !== 2 ||
      !Number.isFinite(doc.viewBox[0]) || !Number.isFinite(doc.viewBox[1]) ||
      doc.viewBox[0] <= 0 || doc.viewBox[1] <= 0) {
    issues.push({ path: 'viewBox', code: 'INVALID_VIEWBOX', message: 'viewBox must be [positiveWidth, positiveHeight]' });
  }
  if (doc.pivot !== undefined && (!Array.isArray(doc.pivot) || doc.pivot.length !== 2 ||
      !Number.isFinite(doc.pivot[0]) || !Number.isFinite(doc.pivot[1]))) {
    issues.push({ path: 'pivot', code: 'INVALID_PIVOT', message: 'pivot must be [x, y]' });
  }
  if (!Array.isArray(doc.layers)) {
    issues.push({ path: 'layers', code: 'MISSING_LAYERS', message: 'layers must be an array' });
  } else {
    const palette = { ...(doc.palette || {}), ...(options.paletteOverrides || {}) };
    for (let i = 0; i < doc.layers.length; i++) {
      checkNode(doc.layers[i], palette, `layers[${i}]`, issues);
    }
  }
  return { valid: issues.length === 0, issues };
}

export function assertVectorDoc(doc, options) {
  const [issue] = validateVectorDoc(doc, options).issues;
  if (issue) throw new Error(`Vector ${issue.path}: ${issue.message}`);
  if (options.scale !== undefined && (!Number.isFinite(options.scale) || options.scale <= 0)) {
    throw new Error('Expected a positive finite scale');
  }
}
