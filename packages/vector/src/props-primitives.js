// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Layer 1.5 Hard-Surface Primitives: celBox, bevelPanel (zero roundRect), celCylinder, materialPattern, and PROP_PALETTES.

import { celShape, inkStroke, hatchRegion } from './index.js';

function round2(value) {
  return Math.round(value * 100) / 100;
}

function clamp(value, minVal, maxVal) {
  return value < minVal ? minVal : value > maxVal ? maxVal : value;
}

export const PROP_PALETTES = Object.freeze({
  wood: Object.freeze({
    $primary: '#c9884c',
    $primaryTop: '#e3aa6f',
    $primarySide: '#995c2d',
    $primaryHi: '#f7d6a8',
    $secondary: '#7d8a99',
    $secondaryDark: '#4f5966',
    $accent: '#f2c14e',
    $accentDark: '#bd8524',
    $glass: '#bfe8ff',
    $glassHi: '#ffffff',
    $windowGlow: '#ffe580',
    $roof: '#c94c4c',
    $roofShadow: '#8f2930',
    $tire: '#2f323d',
    $rim: '#dce2eb',
    $line: '#3b2416',
  }),
  metal: Object.freeze({
    $primary: '#9aa8ba',
    $primaryTop: '#c4d0de',
    $primarySide: '#68768a',
    $primaryHi: '#eef4fa',
    $secondary: '#525f73',
    $secondaryDark: '#333c4a',
    $accent: '#f29f3d',
    $accentDark: '#bd6919',
    $glass: '#99dcff',
    $glassHi: '#ffffff',
    $windowGlow: '#82f0ff',
    $roof: '#52647a',
    $roofShadow: '#344154',
    $tire: '#262933',
    $rim: '#e6ecf5',
    $line: '#222a36',
  }),
  stone: Object.freeze({
    $primary: '#b3b8c2',
    $primaryTop: '#d6dbe3',
    $primarySide: '#7e8491',
    $primaryHi: '#f0f3f7',
    $secondary: '#8a684d',
    $secondaryDark: '#5c412e',
    $accent: '#d99826',
    $accentDark: '#996414',
    $glass: '#a8d5f0',
    $glassHi: '#ffffff',
    $windowGlow: '#ffdf78',
    $roof: '#4d6b8a',
    $roofShadow: '#2f455e',
    $tire: '#2d303b',
    $rim: '#d4dbe6',
    $line: '#2c303b',
  }),
  cozyDay: Object.freeze({
    $primary: '#fff3e0',
    $primaryTop: '#ffffff',
    $primarySide: '#e0cbb2',
    $primaryHi: '#ffffff',
    $secondary: '#b87646',
    $secondaryDark: '#7d4a26',
    $accent: '#eb5768',
    $accentDark: '#b03043',
    $glass: '#a8e0ff',
    $glassHi: '#ffffff',
    $windowGlow: '#c9efff',
    $roof: '#d9534f',
    $roofShadow: '#9e2e30',
    $tire: '#2d303b',
    $rim: '#edf2f7',
    $line: '#3d2824',
  }),
  cozyNight: Object.freeze({
    $primary: '#667094',
    $primaryTop: '#848fb5',
    $primarySide: '#444b6b',
    $primaryHi: '#a9b5db',
    $secondary: '#59414a',
    $secondaryDark: '#38262e',
    $accent: '#ffd166',
    $accentDark: '#c78c20',
    $glass: '#2c3554',
    $glassHi: '#9cb3e6',
    $windowGlow: '#ffe073',
    $roof: '#47365e',
    $roofShadow: '#2b1e3d',
    $tire: '#1d1f2b',
    $rim: '#9ea8bd',
    $line: '#191629',
  }),
  mangaBw: Object.freeze({
    $primary: '#ffffff',
    $primaryTop: '#ffffff',
    $primarySide: '#d4d4d4',
    $primaryHi: '#ffffff',
    $secondary: '#383838',
    $secondaryDark: '#171717',
    $accent: '#222222',
    $accentDark: '#0a0a0a',
    $glass: '#ededed',
    $glassHi: '#ffffff',
    $windowGlow: '#ffffff',
    $roof: '#2b2b2b',
    $roofShadow: '#121212',
    $tire: '#141414',
    $rim: '#ffffff',
    $line: '#0d0d0d',
  }),
});

/**
 * Build a zero-roundRect SVG path `d` for a rounded or chamfered rectangle.
 */
function buildBevelRectPath(x, y, width, height, radius, chamfer) {
  const r = clamp(radius, 0, Math.min(width, height) * 0.48);
  const x2 = x + width;
  const y2 = y + height;
  if (r <= 0.1) {
    return `M ${round2(x)} ${round2(y)} L ${round2(x2)} ${round2(y)} L ${round2(x2)} ${round2(y2)} L ${round2(x)} ${round2(y2)} Z`;
  }
  if (chamfer) {
    return (
      `M ${round2(x + r)} ${round2(y)} L ${round2(x2 - r)} ${round2(y)} ` +
      `L ${round2(x2)} ${round2(y + r)} L ${round2(x2)} ${round2(y2 - r)} ` +
      `L ${round2(x2 - r)} ${round2(y2)} L ${round2(x + r)} ${round2(y2)} ` +
      `L ${round2(x)} ${round2(y2 - r)} L ${round2(x)} ${round2(y + r)} Z`
    );
  }
  return (
    `M ${round2(x + r)} ${round2(y)} L ${round2(x2 - r)} ${round2(y)} ` +
    `Q ${round2(x2)} ${round2(y)} ${round2(x2)} ${round2(y + r)} ` +
    `L ${round2(x2)} ${round2(y2 - r)} ` +
    `Q ${round2(x2)} ${round2(y2)} ${round2(x2 - r)} ${round2(y2)} ` +
    `L ${round2(x + r)} ${round2(y2)} ` +
    `Q ${round2(x)} ${round2(y2)} ${round2(x)} ${round2(y2 - r)} ` +
    `L ${round2(x)} ${round2(y + r)} ` +
    `Q ${round2(x)} ${round2(y)} ${round2(x + r)} ${round2(y)} Z`
  );
}

/**
 * Procedural material texture group designed to drop directly into `celShape.children` (zero overflow).
 * Supports `wood`, `brick`, `glass`, and `metal`.
 */
export function materialPattern(options = {}) {
  const kind = options.kind || 'wood';
  const x = Number(options.x) || 0;
  const y = Number(options.y) || 0;
  const width = Math.max(8, Number.isFinite(options.width) ? options.width : 80);
  const height = Math.max(8, Number.isFinite(options.height) ? options.height : 60);
  const color = options.color || '$primarySide';
  const hiColor = options.highlightColor || '$primaryHi';
  const alpha = Number.isFinite(options.alpha) ? options.alpha : 0.48;
  const children = [];

  if (kind === 'wood') {
    const planks = Math.max(2, Math.round(Number(options.rows) || 4));
    const step = height / planks;
    for (let i = 1; i < planks; i++) {
      const py = y + i * step;
      children.push({
        type: 'path',
        d: `M ${round2(x)} ${round2(py)} L ${round2(x + width)} ${round2(py)}`,
        fill: null,
        stroke: { color, width: 1.35 },
        alpha: alpha >= 0 && alpha <= 1 ? Math.min(1, alpha * 1.15) : alpha * 1.15,
      });
    }
    for (let i = 0; i < planks; i++) {
      const gy = y + (i + 0.48) * step;
      const wave = (i % 2 === 0 ? 1 : -1) * Math.min(3.5, step * 0.18);
      children.push(inkStroke({
        points: [
          [x + width * 0.08, gy, 0.35],
          [x + width * 0.42, gy + wave, 0.85],
          [x + width * 0.88, gy - wave * 0.6, 0.3],
        ],
        size: 1.25,
        fill: color,
        alpha: alpha * 0.75,
      }));
    }
  } else if (kind === 'brick') {
    const rows = Math.max(2, Math.round(Number(options.rows) || 4));
    const cols = Math.max(2, Math.round(Number(options.cols) || 4));
    const rowH = height / rows;
    const colW = width / cols;
    let d = '';
    for (let r = 1; r < rows; r++) {
      const py = y + r * rowH;
      d += `M ${round2(x)} ${round2(py)} L ${round2(x + width)} ${round2(py)} `;
    }
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      const y0 = y + r * rowH;
      const y1 = y0 + rowH;
      for (let c = 0; c <= cols; c++) {
        const px = x + c * colW + offset;
        if (px > x + 2 && px < x + width - 2) {
          d += `M ${round2(px)} ${round2(y0)} L ${round2(px)} ${round2(y1)} `;
        }
      }
    }
    children.push({
      type: 'path',
      d: d.trim(),
      fill: null,
      stroke: { color, width: 1.2 },
      alpha,
    });
  } else if (kind === 'glass') {
    const s1 = width * 0.24;
    const s2 = width * 0.46;
    children.push(
      {
        type: 'path',
        d: `M ${round2(x + s1)} ${round2(y - 4)} L ${round2(x + s1 + width * 0.16)} ${round2(y - 4)} ` +
           `L ${round2(x + s1 - height * 0.45 + width * 0.16)} ${round2(y + height + 4)} L ${round2(x + s1 - height * 0.45)} ${round2(y + height + 4)} Z`,
        fill: hiColor,
        alpha: Math.min(0.85, alpha * 1.35),
      },
      {
        type: 'path',
        d: `M ${round2(x + s2)} ${round2(y - 4)} L ${round2(x + s2 + width * 0.07)} ${round2(y - 4)} ` +
           `L ${round2(x + s2 - height * 0.45 + width * 0.07)} ${round2(y + height + 4)} L ${round2(x + s2 - height * 0.45)} ${round2(y + height + 4)} Z`,
        fill: hiColor,
        alpha: Math.min(0.75, alpha * 1.05),
      },
    );
  } else {
    // Metallic brushed dual specular sheen + shadow band
    children.push(
      {
        type: 'path',
        d: `M ${round2(x + width * 0.16)} ${round2(y - 4)} L ${round2(x + width * 0.34)} ${round2(y - 4)} ` +
           `L ${round2(x + width * 0.22)} ${round2(y + height + 4)} L ${round2(x + width * 0.04)} ${round2(y + height + 4)} Z`,
        fill: hiColor,
        alpha: Math.min(0.8, alpha * 1.2),
      },
      {
        type: 'path',
        d: `M ${round2(x + width * 0.68)} ${round2(y - 4)} L ${round2(x + width * 1.04)} ${round2(y - 4)} ` +
           `L ${round2(x + width * 1.04)} ${round2(y + height + 4)} L ${round2(x + width * 0.56)} ${round2(y + height + 4)} Z`,
        fill: color,
        alpha: alpha * 0.85,
      },
    );
  }

  return { type: 'group', children };
}

/**
 * Zero-`roundRect` rounded or chamfered panel with optional inner frame inset and diagonal glass/metal glint.
 */
export function bevelPanel(options = {}) {
  const x = Number(options.x) || 0;
  const y = Number(options.y) || 0;
  const width = Math.max(6, Number.isFinite(options.width) ? options.width : 64);
  const height = Math.max(6, Number.isFinite(options.height) ? options.height : 48);
  const radius = Number.isFinite(options.radius) ? options.radius : 6;
  const chamfer = Boolean(options.chamfer);
  const fill = options.fill !== undefined ? options.fill : '$primary';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.8;
  const inset = Number.isFinite(options.inset) ? options.inset : 0;

  const baseD = buildBevelRectPath(x, y, width, height, radius, chamfer);
  const children = [...(options.children || [])];

  if (options.glint) {
    children.push(materialPattern({
      kind: 'glass',
      x,
      y,
      width,
      height,
      highlightColor: options.glintColor || '$glassHi',
      alpha: 0.55,
    }));
  }

  if (inset > 0 && width > inset * 2.5 && height > inset * 2.5) {
    const innerD = buildBevelRectPath(
      x + inset,
      y + inset,
      width - inset * 2,
      height - inset * 2,
      Math.max(0, radius - inset * 0.5),
      chamfer,
    );
    children.push({
      type: 'path',
      d: innerD,
      fill: options.insetFill || null,
      stroke: { color: options.insetLineColor || lineColor, width: Math.max(1, lineWidth * 0.72) },
    });
  }

  return celShape({
    base: { type: 'path', d: baseD },
    fill,
    outline: lineWidth > 0 ? { color: lineColor, width: lineWidth } : null,
    children,
    accents: options.accents || [],
    alpha: options.alpha ?? 1,
  });
}

/**
 * 2.5D / 3/4 extruded cel-shaded box with automatic lit top, mid front, and shadowed side planes.
 * Exports `.anchors` (`topCenter`, `frontCenter`, `topLeft`, `topRight`, `bottomCenter`).
 */
export function celBox(options = {}) {
  const x = Number(options.x) || 0;
  const y = Number(options.y) || 0;
  const width = Math.max(10, Number.isFinite(options.width) ? options.width : 80);
  const height = Math.max(10, Number.isFinite(options.height) ? options.height : 60);
  const depthX = Number.isFinite(options.depthX) ? options.depthX : Math.round(width * 0.28);
  const depthY = Number.isFinite(options.depthY) ? options.depthY : Math.round(height * 0.24);
  const frontFill = options.frontFill || '$primary';
  const topFill = options.topFill || '$primaryTop';
  const sideFill = options.sideFill || '$primarySide';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 2.0;
  const useHatch = Boolean(options.hatch);

  const fl = [x, y];
  const fr = [x + width, y];
  const bl = [x + depthX, y - depthY];
  const br = [x + width + depthX, y - depthY];
  const bfl = [x, y + height];
  const bfr = [x + width, y + height];
  const bbr = [x + width + depthX, y + height - depthY];

  const topD = `M ${round2(fl[0])} ${round2(fl[1])} L ${round2(bl[0])} ${round2(bl[1])} L ${round2(br[0])} ${round2(br[1])} L ${round2(fr[0])} ${round2(fr[1])} Z`;
  const frontD = `M ${round2(fl[0])} ${round2(fl[1])} L ${round2(fr[0])} ${round2(fr[1])} L ${round2(bfr[0])} ${round2(bfr[1])} L ${round2(bfl[0])} ${round2(bfl[1])} Z`;
  const sideD = `M ${round2(fr[0])} ${round2(fr[1])} L ${round2(br[0])} ${round2(br[1])} L ${round2(bbr[0])} ${round2(bbr[1])} L ${round2(bfr[0])} ${round2(bfr[1])} Z`;

  const sideChildren = [...(options.sideChildren || [])];
  if (useHatch) {
    sideChildren.push(hatchRegion({
      shape: { type: 'path', d: sideD },
      angle: -45,
      gap: 4.5,
      crossHatch: true,
      lineWidth: 0.95,
      color: lineColor,
    }));
  }

  const children = [];
  if (depthY > 0.5) {
    children.push(celShape({
      base: { type: 'path', d: topD },
      fill: topFill,
      outline: { color: lineColor, width: lineWidth },
      children: options.topChildren || [],
    }));
  }
  if (depthX > 0.5) {
    children.push(celShape({
      base: { type: 'path', d: sideD },
      fill: sideFill,
      outline: { color: lineColor, width: lineWidth },
      children: sideChildren,
    }));
  }
  children.push(celShape({
    base: { type: 'path', d: frontD },
    fill: frontFill,
    outline: { color: lineColor, width: lineWidth },
    children: options.frontChildren || [],
  }));

  return {
    type: 'group',
    children,
    anchors: {
      topCenter: [round2((fl[0] + br[0]) * 0.5), round2((fl[1] + br[1]) * 0.5)],
      frontCenter: [round2(x + width * 0.5), round2(y + height * 0.5)],
      topLeft: [round2(fl[0]), round2(fl[1])],
      topRight: [round2(fr[0]), round2(fr[1])],
      backRight: [round2(br[0]), round2(br[1])],
      bottomCenter: [round2(x + width * 0.5), round2(y + height)],
    },
  };
}

/**
 * 3D cel-shaded cylinder or tapered frustum with aligned top cap, vertical core shadow, and specular band.
 */
export function celCylinder(options = {}) {
  const cx = Number(options.cx) || 0;
  const cy = Number(options.cy) || 0;
  const rx = Math.max(4, Number.isFinite(options.rx) ? options.rx : 26);
  const ry = Math.max(2, Number.isFinite(options.ry) ? options.ry : rx * 0.34);
  const height = Math.max(8, Number.isFinite(options.height) ? options.height : 56);
  const topScale = clamp(Number.isFinite(options.topScale) ? options.topScale : 1, 0.3, 1.4);
  const fill = options.fill !== undefined ? options.fill : '$primary';
  const topFill = options.topFill || '$primaryTop';
  const shadow = options.shadow || '$primarySide';
  const hiColor = options.highlightColor || '$primaryHi';
  const lineColor = options.lineColor || '$line';
  const lineWidth = Number.isFinite(options.outlineWidth) ? options.outlineWidth : 1.9;
  const bulge = Number.isFinite(options.bulge) ? options.bulge : 0;

  const topRx = rx * topScale;
  const topRy = ry * topScale;
  const botY = cy + height;

  const bodyD =
    `M ${round2(cx - topRx)} ${round2(cy)} ` +
    `Q ${round2(cx - Math.max(topRx, rx) - bulge)} ${round2(cy + height * 0.5)} ${round2(cx - rx)} ${round2(botY)} ` +
    `A ${round2(rx)} ${round2(ry)} 0 0 0 ${round2(cx + rx)} ${round2(botY)} ` +
    `Q ${round2(cx + Math.max(topRx, rx) + bulge)} ${round2(cy + height * 0.5)} ${round2(cx + topRx)} ${round2(cy)} Z`;

  const bodyChildren = [
    // Cylindrical core shadow on right flank
    {
      type: 'path',
      d: `M ${round2(cx + topRx * 0.28)} ${round2(cy - topRy)} L ${round2(cx + Math.max(topRx, rx) + bulge + 6)} ${round2(cy - topRy)} ` +
         `L ${round2(cx + rx + bulge + 6)} ${round2(botY + ry + 6)} L ${round2(cx + rx * 0.26)} ${round2(botY + ry + 6)} Z`,
      fill: shadow,
      alpha: 0.72,
    },
    // Crisp specular highlight bar on lit left side
    {
      type: 'path',
      d: `M ${round2(cx - topRx * 0.58)} ${round2(cy - topRy)} L ${round2(cx - topRx * 0.30)} ${round2(cy - topRy)} ` +
         `L ${round2(cx - rx * 0.32)} ${round2(botY + ry + 4)} L ${round2(cx - rx * 0.60)} ${round2(botY + ry + 4)} Z`,
      fill: hiColor,
      alpha: 0.45,
    },
    ...(options.children || []),
  ];

  if (Array.isArray(options.bands)) {
    for (let i = 0; i < options.bands.length; i++) {
      const band = options.bands[i];
      const by = cy + height * clamp(band.t ?? 0.5, 0.05, 0.95);
      const bw = band.width ?? 6;
      const bRx = (topRx + (rx - topRx) * (band.t ?? 0.5)) + bulge * Math.sin((band.t ?? 0.5) * Math.PI);
      bodyChildren.push({
        type: 'path',
        d: `M ${round2(cx - bRx - 2)} ${round2(by - bw * 0.5)} Q ${round2(cx)} ${round2(by + ry * 0.9 - bw * 0.5)} ${round2(cx + bRx + 2)} ${round2(by - bw * 0.5)} ` +
           `L ${round2(cx + bRx + 2)} ${round2(by + bw * 0.5)} Q ${round2(cx)} ${round2(by + ry * 0.9 + bw * 0.5)} ${round2(cx - bRx - 2)} ${round2(by + bw * 0.5)} Z`,
        fill: band.fill || '$secondary',
        stroke: { color: band.lineColor || lineColor, width: 1.2 },
      });
    }
  }

  const layers = [
    celShape({
      base: { type: 'path', d: bodyD },
      fill,
      outline: { color: lineColor, width: lineWidth },
      children: bodyChildren,
    }),
  ];

  if (options.showTopCap !== false) {
    layers.push(celShape({
      base: { type: 'ellipse', cx: round2(cx), cy: round2(cy), rx: round2(topRx), ry: round2(topRy) },
      fill: topFill,
      outline: { color: lineColor, width: lineWidth * 0.95 },
      children: options.topChildren || [],
    }));
  }

  return { type: 'group', children: layers };
}
