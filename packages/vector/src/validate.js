// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Structural and token validator for Layer 1 FizzJS Vector Safe-Subset documents.

const VALID_NODE_TYPES = new Set(['group', 'path', 'ellipse', 'ink', 'cel', 'mask', 'hatch', 'screentone']);
const VALID_PATH_CMD_RE = /^[mMlLhHvVcCsSqQtTaAzZ0-9.,+\-\sEe]+$/;

function checkColorRef(value, palette, pathLabel, issues) {
  if (typeof value === 'string') {
    if (value.startsWith('$') && (!palette || !Object.hasOwn(palette, value))) {
      issues.push({ path: pathLabel, code: 'UNKNOWN_TOKEN', message: `Unknown palette token "${value}"` });
    }
    return;
  }
  if (value && typeof value === 'object') {
    if (value.type !== 'linear' && value.type !== 'radial') {
      issues.push({ path: pathLabel, code: 'INVALID_PAINT', message: `Unsupported paint type "${value.type}"` });
      return;
    }
    if (!Array.isArray(value.stops) || value.stops.length === 0) {
      issues.push({ path: pathLabel, code: 'EMPTY_STOPS', message: 'Gradient paint requires at least one stop' });
      return;
    }
    for (let i = 0; i < value.stops.length; i++) {
      const stop = value.stops[i];
      if (!Array.isArray(stop) || !Number.isFinite(stop[0])) {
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
    if (!Number.isFinite(shape.cx) || !Number.isFinite(shape.cy) ||
        !Number.isFinite(shape.rx) || !Number.isFinite(shape.ry) || shape.rx <= 0 || shape.ry <= 0) {
      issues.push({ path: pathLabel, code: 'INVALID_ELLIPSE', message: 'Ellipse requires finite cx, cy and positive rx, ry' });
    }
    return;
  }
  if (shape.type === 'path') {
    if (typeof shape.d !== 'string' || shape.d.trim().length === 0 || !VALID_PATH_CMD_RE.test(shape.d)) {
      issues.push({ path: `${pathLabel}.d`, code: 'INVALID_PATH', message: 'Path requires a valid SVG d command string' });
    }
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

  if (node.fill) checkColorRef(node.fill, palette, `${pathLabel}.fill`, issues);
  if (node.stroke) {
    const strokeColor = typeof node.stroke === 'object' ? node.stroke.color : node.stroke;
    if (strokeColor) checkColorRef(strokeColor, palette, `${pathLabel}.stroke`, issues);
  }
  if (node.outline) {
    const outlineColor = typeof node.outline === 'object' ? node.outline.color : node.outline;
    if (outlineColor) checkColorRef(outlineColor, palette, `${pathLabel}.outline`, issues);
  }
  if (node.color) checkColorRef(node.color, palette, `${pathLabel}.color`, issues);

  if (node.type === 'path' || node.type === 'ellipse') {
    checkShape(node, pathLabel, issues);
  } else if (node.type === 'ink') {
    if (!Array.isArray(node.points) || node.points.length < 2) {
      issues.push({ path: `${pathLabel}.points`, code: 'INVALID_INK', message: 'Ink node requires at least 2 control points' });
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
