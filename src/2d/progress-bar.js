// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { buildLinearGradient, drawRoundedRectPath } from './draw-utils.js';
import { Node2D } from './node.js';

export class ProgressBar2D extends Node2D {
  constructor(props = {}) {
    super({
      width: props.width !== undefined ? props.width : 240,
      height: props.height !== undefined ? props.height : 16,
      ...props,
    });
    this._value = 0;
    this.value = props.value !== undefined ? props.value : 0;
    this.trackFill = props.trackFill !== undefined ? props.trackFill : 'rgba(255, 255, 255, 0.14)';
    this.fill = props.fill !== undefined ? props.fill : '#34d399';
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 2;
    this.radius = props.radius !== undefined ? props.radius : -1; // -1 = pill
  }

  get value() {
    return this._value;
  }

  set value(v) {
    const n = Number(v);
    this._value = Number.isFinite(n) ? (n < 0 ? 0 : n > 1 ? 1 : n) : 0;
  }

  _drawSelf(ctx) {
    const w = this._width;
    const h = this._height;
    if (w <= 0 || h <= 0) return;

    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];
    const r = this.radius < 0 ? h * 0.5 : this.radius;

    if (this.trackFill) {
      drawRoundedRectPath(ctx, dx, dy, w, h, r);
      ctx.fillStyle = this.trackFill;
      ctx.fill();
    }

    if (this._value > 0 && this.fill) {
      const fw = Math.min(w, Math.max(r * 2 > w ? w : Math.min(w, r * 2), w * this._value));
      const drawW = this._value >= 1 ? w : fw;
      drawRoundedRectPath(ctx, dx, dy, drawW, h, r);
      ctx.fillStyle = typeof this.fill === 'object' && this.fill.stops
        ? buildLinearGradient(ctx, this.fill, dx, dy, drawW, h)
        : this.fill;
      ctx.fill();
    }

    if (this.stroke) {
      drawRoundedRectPath(ctx, dx, dy, w, h, r);
      ctx.strokeStyle = this.stroke;
      ctx.lineWidth = this.strokeWidth;
      ctx.stroke();
    }
  }
}
