// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawNineSlice, drawRoundedRectPath, resolveTexture } from './draw-utils.js';
import { Node2D } from './node.js';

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
    const w = this._width;
    const h = this._height;
    if (w <= 0 || h <= 0) return;

    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];

    const img = resolveTexture(this.texture, this);
    if (!img || !img.width || !img.height) {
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

    drawNineSlice(ctx, img, this.slice, dx, dy, w, h);
  }
}
