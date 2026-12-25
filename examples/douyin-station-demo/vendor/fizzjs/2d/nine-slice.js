// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from './node.js';

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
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

export class NineSlice extends Node2D {
  constructor(props = {}) {
    super(props);
    this.texture = props.texture || null;
    this.slice = Array.isArray(props.slice) ? props.slice : [16, 16, 16, 16]; // [top, right, bottom, left]
    this.fallbackFill = props.fallbackFill || '#2a3154';
    this.fallbackStroke = props.fallbackStroke || null;
    this.fallbackRadius = props.fallbackRadius !== undefined ? props.fallbackRadius : 20;
  }

  _drawSelf(ctx) {
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) return;

    const dx = -w * this.anchor[0];
    const dy = -h * this.anchor[1];

    if (!this.texture || !this.texture.width || !this.texture.height) {
      drawRoundedRectPath(ctx, dx, dy, w, h, this.fallbackRadius);
      if (this.fallbackFill) {
        ctx.fillStyle = this.fallbackFill;
        ctx.fill();
      }
      if (this.fallbackStroke) {
        ctx.strokeStyle = this.fallbackStroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      return;
    }

    const img = this.texture;
    const iw = img.width;
    const ih = img.height;
    const [st, sr, sb, sl] = this.slice;

    const dl = Math.min(sl, w * 0.5);
    const dr = Math.min(sr, w * 0.5);
    const dt = Math.min(st, h * 0.5);
    const db = Math.min(sb, h * 0.5);

    const swMid = Math.max(0, iw - sl - sr);
    const shMid = Math.max(0, ih - st - sb);
    const dwMid = Math.max(0, w - dl - dr);
    const dhMid = Math.max(0, h - dt - db);

    // 4 corners
    if (dl > 0 && dt > 0) ctx.drawImage(img, 0, 0, sl, st, dx, dy, dl, dt);
    if (dr > 0 && dt > 0) ctx.drawImage(img, iw - sr, 0, sr, st, dx + w - dr, dy, dr, dt);
    if (dl > 0 && db > 0) ctx.drawImage(img, 0, ih - sb, sl, sb, dx, dy + h - db, dl, db);
    if (dr > 0 && db > 0) ctx.drawImage(img, iw - sr, ih - sb, sr, sb, dx + w - dr, dy + h - db, dr, db);

    // 4 edges
    if (dwMid > 0 && dt > 0 && swMid > 0) ctx.drawImage(img, sl, 0, swMid, st, dx + dl, dy, dwMid, dt);
    if (dwMid > 0 && db > 0 && swMid > 0) ctx.drawImage(img, sl, ih - sb, swMid, sb, dx + dl, dy + h - db, dwMid, db);
    if (dl > 0 && dhMid > 0 && shMid > 0) ctx.drawImage(img, 0, st, sl, shMid, dx, dy + dt, dl, dhMid);
    if (dr > 0 && dhMid > 0 && shMid > 0) ctx.drawImage(img, iw - sr, st, sr, shMid, dx + w - dr, dy + dt, dr, dhMid);

    // Center fill
    if (dwMid > 0 && dhMid > 0 && swMid > 0 && shMid > 0) {
      ctx.drawImage(img, sl, st, swMid, shMid, dx + dl, dy + dt, dwMid, dhMid);
    }
  }
}
