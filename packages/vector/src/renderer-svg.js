// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Layer 1 Safe-Subset SVG Compiler (for build-time PNG baking and AI visual inspection).

import { assertVectorDoc } from './validate.js';
import { parseSvgPath, computeParsedBounds } from './path-parser.js';
import { buildInkPolygon, polygonToSvgPath } from './ink-ribbon.js';
import { computeShapeHatchSegments, buildScreentoneDots } from './hatching.js';
import { resolveColorToken } from './renderer-canvas.js';

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function shapeTag(shape, attrs = '') {
  if (shape.type === 'ellipse') {
    const rot = shape.rotation
      ? ` transform="rotate(${((shape.rotation * 180) / Math.PI).toFixed(2)} ${shape.cx} ${shape.cy})"`
      : '';
    return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}"${rot}${attrs}/>`;
  }
  return `<path d="${escapeXml(shape.d)}"${attrs}/>`;
}

function shapeBounds(shape) {
  if (shape.type === 'ellipse') {
    return { x: shape.cx - shape.rx, y: shape.cy - shape.ry, width: shape.rx * 2, height: shape.ry * 2 };
  }
  return computeParsedBounds(parseSvgPath(shape.d));
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function encodeIdPrefix(prefix) {
  if (/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(prefix) && !prefix.startsWith('fzenc_')) return prefix;
  let encoded = 'fzenc_';
  for (let i = 0; i < prefix.length; i++) encoded += prefix.charCodeAt(i).toString(16).padStart(4, '0');
  return encoded;
}

let svgDocSeq = 0;

/**
 * Compile a Layer 1 VectorDoc into a standalone SVG string.
 */
export function compileVectorDocToSvg(doc, options = {}) {
  assertVectorDoc(doc, options);
  const [vw, vh] = doc.viewBox;
  const scale = options.scale ?? 2;
  const width = Math.max(1, Math.round(vw * scale));
  const height = Math.max(1, Math.round(vh * scale));
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) throw new Error('Invalid SVG dimensions');
  const palette = { ...(doc?.palette || {}), ...(options.paletteOverrides || {}) };
  const defs = [];
  const docTag = typeof options.idPrefix === 'string' && options.idPrefix.length > 0
    ? encodeIdPrefix(options.idPrefix)
    : `v${++svgDocSeq}`;
  let idSeq = 0;
  const nextId = (prefix) => `${docTag}_${prefix}_${++idSeq}`;

  const compilePaint = (paint) => {
    if (!paint) return 'none';
    if (typeof paint === 'string') return escapeXml(resolveColorToken(paint, palette));
    if (paint.type === 'linear') {
      const id = nextId('lg');
      const stops = (paint.stops || []).map((stop) => {
        const col = escapeXml(resolveColorToken(stop[1], palette));
        const op = stop[2] !== undefined ? ` stop-opacity="${stop[2]}"` : '';
        return `<stop offset="${stop[0]}" stop-color="${col}"${op}/>`;
      }).join('');
      defs.push(`<linearGradient id="${id}" x1="${paint.x0 ?? 0}" y1="${paint.y0 ?? 0}" x2="${paint.x1 ?? 0}" y2="${paint.y1 ?? 1}">${stops}</linearGradient>`);
      return `url(#${id})`;
    }
    if (paint.type === 'radial') {
      const id = nextId('rg');
      const stops = (paint.stops || []).map((stop) => {
        const col = escapeXml(resolveColorToken(stop[1], palette));
        const op = stop[2] !== undefined ? ` stop-opacity="${stop[2]}"` : '';
        return `<stop offset="${stop[0]}" stop-color="${col}"${op}/>`;
      }).join('');
      defs.push(`<radialGradient id="${id}" cx="${paint.cx ?? 0.5}" cy="${paint.cy ?? 0.5}" r="${paint.r ?? 0.5}">${stops}</radialGradient>`);
      return `url(#${id})`;
    }
    return 'none';
  };

  const strokeAttrs = (strokeSpec) => {
    if (!strokeSpec) return '';
    const color = typeof strokeSpec === 'string'
      ? resolveColorToken(strokeSpec, palette)
      : resolveColorToken(strokeSpec.color, palette);
    const width = typeof strokeSpec === 'object' ? (strokeSpec.width ?? 2) : 2;
    if (!color || width <= 0) return '';
    const cap = (typeof strokeSpec === 'object' && strokeSpec.lineCap) || 'round';
    const join = (typeof strokeSpec === 'object' && strokeSpec.lineJoin) || 'round';
    return ` stroke="${escapeXml(color)}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="${join}"`;
  };

  const renderOutlineNode = (node) => {
    if (!node || node.visible === false || node.alpha === 0 || node.skipOutline) return '';
    if (node.type === 'group') {
      const transforms = [];
      if (node.x || node.y) transforms.push(`translate(${node.x || 0} ${node.y || 0})`);
      if (node.rotation) transforms.push(`rotate(${((node.rotation * 180) / Math.PI).toFixed(3)})`);
      if (node.scaleX !== undefined || node.scaleY !== undefined) {
        transforms.push(`scale(${node.scaleX ?? 1} ${node.scaleY ?? 1})`);
      }
      const tfAttr = transforms.length ? ` transform="${transforms.join(' ')}"` : '';
      const inner = (node.children || []).map(renderOutlineNode).join('');
      if (node.mirrorX !== undefined) {
        const mirrored = `<g transform="translate(${node.mirrorX * 2} 0) scale(-1 1)">${inner}</g>`;
        return `<g${tfAttr}>${inner}${mirrored}</g>`;
      }
      return `<g${tfAttr}>${inner}</g>`;
    }
    if (node.type === 'cel' && node.base) {
      return node.outlinePath
        ? `<path d="${escapeXml(node.outlinePath)}"/>`
        : shapeTag(node.base);
    }
    if ((node.type === 'path' || node.type === 'ellipse') && node.fill) {
      return node.outlinePath
        ? `<path d="${escapeXml(node.outlinePath)}"/>`
        : shapeTag(node);
    }
    return '';
  };

  const renderNode = (node) => {
    if (!node || node.visible === false) return '';
    const opAttr = node.alpha !== undefined && node.alpha < 1 ? ` opacity="${node.alpha}"` : '';

    if (node.type === 'group') {
      const transforms = [];
      if (node.x || node.y) transforms.push(`translate(${node.x || 0} ${node.y || 0})`);
      if (node.rotation) transforms.push(`rotate(${((node.rotation * 180) / Math.PI).toFixed(3)})`);
      if (node.scaleX !== undefined || node.scaleY !== undefined) {
        transforms.push(`scale(${node.scaleX ?? 1} ${node.scaleY ?? 1})`);
      }
      const tfAttr = transforms.length ? ` transform="${transforms.join(' ')}"` : '';
      let outlineLayer = '';
      if (node.outline) {
        const baseSpec = typeof node.outline === 'object'
          ? node.outline
          : { color: node.outline, width: 1.5 };
        const w = Number.isFinite(baseSpec.width) ? baseSpec.width : 1.5;
        if (w > 0) {
          const doubleAttrs = strokeAttrs({ ...baseSpec, width: w * 2 });
          outlineLayer = `<g fill="none"${doubleAttrs}>${(node.children || []).map(renderOutlineNode).join('')}</g>`;
        }
      }
      const fillLayer = (node.children || []).map(renderNode).join('');
      const creaseLayer = Array.isArray(node.creases) ? node.creases.map(renderNode).join('') : '';
      const inner = `${outlineLayer}${fillLayer}${creaseLayer}`;
      if (node.mirrorX !== undefined) {
        const mirrored = `<g transform="translate(${node.mirrorX * 2} 0) scale(-1 1)">${inner}</g>`;
        return `<g${tfAttr}${opAttr}>${inner}${mirrored}</g>`;
      }
      return `<g${tfAttr}${opAttr}>${inner}</g>`;
    }

    if (node.type === 'path' || node.type === 'ellipse') {
      const fill = compilePaint(node.fill);
      const st = node.stroke
        ? strokeAttrs(typeof node.stroke === 'object'
          ? node.stroke
          : { color: node.stroke, width: node.strokeWidth ?? 2, lineCap: node.lineCap, lineJoin: node.lineJoin })
        : '';
      return shapeTag(node, ` fill="${fill}"${st}${opAttr}`);
    }

    if (node.type === 'ink') {
      const poly = buildInkPolygon(node.points, node);
      if (poly.length < 3) return '';
      const fill = compilePaint(node.fill || '$line');
      return `<path d="${polygonToSvgPath(poly)}" fill="${fill}"${opAttr}/>`;
    }

    if (node.type === 'hatch') {
      const segments = computeShapeHatchSegments(node.shape, node);
      if (segments.length === 0) return '';
      const col = escapeXml(resolveColorToken(node.color || node.fill || '#111111', palette));
      const width = Number.isFinite(node.lineWidth) ? node.lineWidth : 1.1;
      if (node.taper !== false) {
        const paths = segments.map((seg) => {
          const mx = (seg[0][0] + seg[1][0]) * 0.5;
          const my = (seg[0][1] + seg[1][1]) * 0.5;
          const poly = buildInkPolygon([
            [seg[0][0], seg[0][1], 0.55],
            [mx, my, 1.0],
            [seg[1][0], seg[1][1], 0.55],
          ], { size: width, taperStart: 0.25, taperEnd: 0.25, stepsPerSeg: 3 });
          return poly.length >= 3 ? `<path d="${polygonToSvgPath(poly)}"/>` : '';
        }).join('');
        return `<g fill="${col}"${opAttr}>${paths}</g>`;
      }
      const d = segments.map((seg) => `M${round2(seg[0][0])} ${round2(seg[0][1])}L${round2(seg[1][0])} ${round2(seg[1][1])}`).join('');
      return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${width}" stroke-linecap="round"${opAttr}/>`;
    }

    if (node.type === 'screentone') {
      const clipId = nextId('st');
      defs.push(`<clipPath id="${clipId}">${shapeTag(node.shape)}</clipPath>`);
      const dots = buildScreentoneDots(shapeBounds(node.shape), node);
      const col = escapeXml(resolveColorToken(node.color || node.fill || '#111111', palette));
      const circles = dots.map((dot) => `<circle cx="${round2(dot[0])}" cy="${round2(dot[1])}" r="${round2(dot[2])}"/>`).join('');
      return `<g clip-path="url(#${clipId})" fill="${col}"${opAttr}>${circles}</g>`;
    }

    if (node.type === 'cel') {
      let filterAttr = '';
      if (node.children?.length) {
        const bounds = shapeBounds(node.base);
        const radius = node.base.type === 'ellipse' ? Math.hypot(node.base.rx, node.base.ry) : 0;
        const x = radius ? node.base.cx - radius - 2 : bounds.x - 2;
        const y = radius ? node.base.cy - radius - 2 : bounds.y - 2;
        const width = radius ? radius * 2 + 4 : bounds.width + 4;
        const height = radius ? radius * 2 + 4 : bounds.height + 4;
        if (![x, y, width, height].every(Number.isFinite)) throw new Error('Invalid cel filter bounds');
        const filterId = nextId('cel');
        let previous = 'SourceGraphic';
        let primitives = '';
        for (let i = 0; i < node.children.length; i++) {
          const childId = nextId('celchild');
          const child = renderNode(node.children[i]);
          defs.push(`<svg id="${childId}" viewBox="${x} ${y} ${width} ${height}" width="${width}" height="${height}">${child}</svg>`);
          primitives += `<feImage href="#${childId}" x="${x}" y="${y}" width="${width}" height="${height}" result="child${i}"/>` +
            `<feComposite in="child${i}" in2="${previous}" operator="atop" result="layer${i}"/>`;
          previous = `layer${i}`;
        }
        defs.push(`<filter id="${filterId}" x="${x}" y="${y}" width="${width}" height="${height}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">${primitives}</filter>`);
        filterAttr = ` filter="url(#${filterId})"`;
      }
      // Rotate only the ellipse. The filter's child images use the cel's coordinate system.
      const fill = ` fill="${compilePaint(node.fill)}"`;
      const baseFill = filterAttr && node.base.type === 'ellipse' && node.base.rotation
        ? `<g${filterAttr}>${shapeTag(node.base, fill)}</g>`
        : shapeTag(node.base, fill + filterAttr);
      const outline = node.outline ? shapeTag(node.base, ` fill="none"${strokeAttrs(node.outline)}`) : '';
      const accents = Array.isArray(node.accents) ? node.accents.map(renderNode).join('') : '';
      return `<g${opAttr}>${baseFill}${outline}${accents}</g>`;
    }

    if (node.type === 'mask') {
      const clipId = nextId('msk');
      defs.push(`<clipPath id="${clipId}">${shapeTag(node.mask)}</clipPath>`);
      const inner = (node.children || []).map(renderNode).join('');
      return `<g clip-path="url(#${clipId})"${opAttr}>${inner}</g>`;
    }

    return '';
  };

  const body = (doc?.layers || []).map(renderNode).join('');
  let debug = '';
  if (options.debugLandmarks) {
    const lm = options.debugLandmarks;
    const cx = lm.centerX ?? vw * 0.5;
    const hLines = [
      ['crown', lm.crownY, '#38bdf8'],
      ['brow', lm.browY, '#a78bfa'],
      ['eye', lm.eyeY, '#34d399'],
      ['nose', lm.noseY, '#fbbf24'],
      ['mouth', lm.mouthY, '#fb7185'],
      ['chin', lm.chinY, '#f43f5e'],
    ].filter(([, y]) => Number.isFinite(y));
    debug = `<g opacity="0.72" font-family="monospace" font-size="7">` +
      `<line x1="${cx}" y1="0" x2="${cx}" y2="${vh}" stroke="#38bdf8" stroke-width="0.7" stroke-dasharray="3 2"/>` +
      hLines.map(([name, y, col]) =>
        `<line x1="8" y1="${y}" x2="${vw - 8}" y2="${y}" stroke="${col}" stroke-width="0.6" stroke-dasharray="2 2"/>` +
        `<text x="10" y="${y - 2}" fill="${col}">${name}</text>`
      ).join('') +
      (Array.isArray(doc?.pivot)
        ? `<g stroke="#facc15" stroke-width="1.2">` +
          `<line x1="${doc.pivot[0] - 6}" y1="${doc.pivot[1]}" x2="${doc.pivot[0] + 6}" y2="${doc.pivot[1]}"/>` +
          `<line x1="${doc.pivot[0]}" y1="${doc.pivot[1] - 6}" x2="${doc.pivot[0]}" y2="${doc.pivot[1] + 6}"/>` +
          `<circle cx="${doc.pivot[0]}" cy="${doc.pivot[1]}" r="3" fill="none"/></g>`
        : '') +
      '</g>';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${vw} ${vh}">` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') +
    body + debug + '</svg>';
}
