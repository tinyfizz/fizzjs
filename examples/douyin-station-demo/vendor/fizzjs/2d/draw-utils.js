// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const ANCHOR_PRESETS = {
  'top-left': [0, 0],
  top: [0.5, 0],
  'top-right': [1, 0],
  left: [0, 0.5],
  center: [0.5, 0.5],
  right: [1, 0.5],
  'bottom-left': [0, 1],
  bottom: [0.5, 1],
  'bottom-right': [1, 1],
};

export function resolveAnchor(anchor, fallback = [0, 0]) {
  if (typeof anchor === 'string' && ANCHOR_PRESETS[anchor]) {
    const p = ANCHOR_PRESETS[anchor];
    return [p[0], p[1]];
  }
  if (Array.isArray(anchor) && anchor.length >= 2) {
    return [Number(anchor[0]) || 0, Number(anchor[1]) || 0];
  }
  return [fallback[0], fallback[1]];
}

export function normalizeInsets(value) {
  if (typeof value === 'number') {
    const n = Number.isFinite(value) ? value : 0;
    return [n, n, n, n];
  }
  if (Array.isArray(value)) {
    if (value.length === 2) {
      const v = Number(value[0]) || 0;
      const h = Number(value[1]) || 0;
      return [v, h, v, h];
    }
    if (value.length >= 4) {
      return [
        Number(value[0]) || 0,
        Number(value[1]) || 0,
        Number(value[2]) || 0,
        Number(value[3]) || 0,
      ];
    }
    const n = Number(value[0]) || 0;
    return [n, n, n, n];
  }
  if (value && typeof value === 'object') {
    return [
      Number(value.top) || 0,
      Number(value.right) || 0,
      Number(value.bottom) || 0,
      Number(value.left) || 0,
    ];
  }
  return [0, 0, 0, 0];
}

export function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r || 0, w * 0.5, h * 0.5));
  ctx.beginPath();
  if (rad <= 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function buildLinearGradient(ctx, spec, x, y, w, h) {
  const g = spec.horizontal ? ctx.createLinearGradient(x, y, x + w, y) : ctx.createLinearGradient(x, y, x, y + h);
  for (let i = 0; i < spec.stops.length; i++) g.addColorStop(spec.stops[i].offset, spec.stops[i].color);
  return g;
}

export function buildFill(ctx, fill, x, y, w, h) {
  if (!fill || typeof fill !== 'object' || !Array.isArray(fill.stops) || fill.stops.length === 0) return fill;
  if (fill.type === 'radial' && typeof ctx.createRadialGradient === 'function') {
    const rawCx = Number(fill.cx);
    const rawCy = Number(fill.cy);
    const rawR = Number(fill.r);
    const cx = x + w * (Number.isFinite(rawCx) ? rawCx : 0.5);
    const cy = y + h * (Number.isFinite(rawCy) ? rawCy : 0.5);
    const rad = Math.max(1, Math.max(w, h) * (Number.isFinite(rawR) && rawR > 0 ? rawR : 0.72));
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    for (let i = 0; i < fill.stops.length; i++) g.addColorStop(fill.stops[i].offset, fill.stops[i].color);
    return g;
  }
  return buildLinearGradient(ctx, fill, x, y, w, h);
}

export function drawBoxSurface(ctx, x, y, w, h, style) {
  drawControlSurface(ctx, x, y, w, h, style, style?.fill);
}

export function drawControlSurface(ctx, x, y, w, h, style, fill, disabled, pressed) {
  if (!style || (!fill && !style.stroke)) return;
  if (w <= 0 || h <= 0) return;
  const r = style.radius || 0;
  const rawDepth = disabled ? 0 : Number(style.depth) * (pressed ? 0.4 : 1);
  const depth = Number.isFinite(rawDepth) && rawDepth > 0 ? rawDepth : 0;
  const hasShadow = !disabled && style.shadowColor;
  const raised = depth > 0 && fill;
  if (hasShadow) ctx.save();
  try {
    if (hasShadow) {
      ctx.shadowColor = style.shadowColor;
      ctx.shadowBlur = style.shadowBlur || 0;
      ctx.shadowOffsetX = style.shadowOffsetX || 0;
      ctx.shadowOffsetY = style.shadowOffsetY || 0;
    }
    drawRoundedRectPath(ctx, x, raised ? y + depth : y, w, h, r);
    if (fill) {
      ctx.fillStyle = raised ? (style.depthColor || 'rgba(0,0,0,0.28)') : buildFill(ctx, fill, x, y, w, h);
      ctx.fill();
    }
  } finally {
    if (hasShadow) ctx.restore();
  }
  if (raised) {
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = buildFill(ctx, fill, x, y, w, h);
    ctx.fill();
  }
  if (!disabled && style.gloss && h > 10 && w > 12) {
    const a = typeof style.gloss === 'number' ? style.gloss : 0.18;
    const p = Math.max(2, Math.min(4, (style.strokeWidth || 0) + 1));
    const gw = w - p * 2;
    const gh = Math.max(6, Math.min(h * 0.42, h - p * 2));
    drawRoundedRectPath(ctx, x + p, y + p, gw, gh, Math.max(2, Math.min(r - p, gh * 0.5, gw * 0.5)));
    const gg = ctx.createLinearGradient(0, y + p, 0, y + p + gh);
    gg.addColorStop(0, `rgba(255,255,255,${a})`);
    gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg;
    ctx.fill();
  }
  if (style.stroke) {
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = style.strokeWidth !== undefined ? style.strokeWidth : 2;
    const dashed = Array.isArray(style.dash)
      && style.dash.length > 0
      && typeof ctx.setLineDash === 'function'
      && style.dash.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0);
    if (dashed) {
      ctx.setLineDash(style.dash);
      try {
        ctx.stroke();
      } finally {
        ctx.setLineDash([]);
      }
    } else {
      ctx.stroke();
    }
  }
}

export function drawNineSlice(ctx, img, slice, dx, dy, w, h) {
  const iw = img.width;
  const ih = img.height;
  const [st, sr, sb, sl] = slice;
  if (!(st >= 0 && sr >= 0 && sb >= 0 && sl >= 0 && sl + sr < iw && st + sb < ih)) {
    ctx.drawImage(img, 0, 0, iw, ih, dx, dy, w, h);
    return;
  }

  const dl = Math.min(sl, w * 0.5);
  const dr = Math.min(sr, w * 0.5);
  const dt = Math.min(st, h * 0.5);
  const db = Math.min(sb, h * 0.5);

  const swMid = iw - sl - sr;
  const shMid = ih - st - sb;
  const dwMid = Math.max(0, w - dl - dr);
  const dhMid = Math.max(0, h - dt - db);

  if (dl > 0 && dt > 0) ctx.drawImage(img, 0, 0, sl, st, dx, dy, dl, dt);
  if (dr > 0 && dt > 0) ctx.drawImage(img, iw - sr, 0, sr, st, dx + w - dr, dy, dr, dt);
  if (dl > 0 && db > 0) ctx.drawImage(img, 0, ih - sb, sl, sb, dx, dy + h - db, dl, db);
  if (dr > 0 && db > 0) ctx.drawImage(img, iw - sr, ih - sb, sr, sb, dx + w - dr, dy + h - db, dr, db);

  if (dwMid > 0 && dt > 0) ctx.drawImage(img, sl, 0, swMid, st, dx + dl, dy, dwMid, dt);
  if (dwMid > 0 && db > 0) ctx.drawImage(img, sl, ih - sb, swMid, sb, dx + dl, dy + h - db, dwMid, db);
  if (dl > 0 && dhMid > 0) ctx.drawImage(img, 0, st, sl, shMid, dx, dy + dt, dl, dhMid);
  if (dr > 0 && dhMid > 0) ctx.drawImage(img, iw - sr, st, sr, shMid, dx + w - dr, dy + dt, dr, dhMid);

  if (dwMid > 0 && dhMid > 0) {
    ctx.drawImage(img, sl, st, swMid, shMid, dx + dl, dy + dt, dwMid, dhMid);
  }
}

export function resolveTexture(texture, node) {
  if (!texture) return null;
  if (typeof texture !== 'string') return texture;
  const scene = node && typeof node._getScene === 'function' ? node._getScene() : null;
  const app = scene && scene.app;
  return app && app.assets ? app.assets.get(texture) : null;
}
