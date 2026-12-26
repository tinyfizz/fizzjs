// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawBoxSurface } from './draw-utils.js';
import { Node2D } from './node.js';

export class Rect2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this.fill = props.fill !== undefined ? props.fill : '#2a3154';
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 2;
    this.radius = props.radius || 0;
    this.shadowColor = props.shadowColor || null;
    this.shadowBlur = props.shadowBlur || 0;
    this.shadowOffsetX = props.shadowOffsetX || 0;
    this.shadowOffsetY = props.shadowOffsetY || 0;
    this.gloss = props.gloss !== undefined ? props.gloss : false;
    this.dash = props.dash || null;
    this.depth = props.depth || 0;
    this.depthColor = props.depthColor || null;
  }

  _drawSelf(ctx) {
    const w = this._width;
    const h = this._height;
    if (w <= 0 || h <= 0) return;
    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];
    drawBoxSurface(ctx, dx, dy, w, h, this);
  }
}

export class Circle2D extends Node2D {
  constructor(props = {}) {
    const r = props.radius || (props.width ? props.width * 0.5 : 32);
    super({
      ...props,
      width: props.width !== undefined ? props.width : r * 2,
      height: props.height !== undefined ? props.height : r * 2,
    });
    this._radius = r;
    this.fill = props.fill !== undefined ? props.fill : '#34d399';
    this.stroke = props.stroke || null;
    this.strokeWidth = props.strokeWidth !== undefined ? props.strokeWidth : 2;
  }

  get radius() {
    return this._radius;
  }

  set radius(v) {
    const next = Math.max(0, Number(v) || 0);
    if (this._radius !== next) {
      this._radius = next;
      this.width = next * 2;
      this.height = next * 2;
    }
  }

  containsLocalPoint(lx, ly) {
    const r = Math.min(this._width, this._height) * 0.5;
    if (r <= 0) return false;
    const cx = -this._width * this._anchor[0] + this._width * 0.5;
    const cy = -this._height * this._anchor[1] + this._height * 0.5;
    const dx = lx - cx;
    const dy = ly - cy;
    const hitR = r + (this.hitPadding || 0);
    return dx * dx + dy * dy <= hitR * hitR;
  }

  _drawSelf(ctx) {
    const r = Math.min(this._width, this._height) * 0.5;
    if (r <= 0) return;
    const cx = -this._width * this._anchor[0] + this._width * 0.5;
    const cy = -this._height * this._anchor[1] + this._height * 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (this.fill) {
      ctx.fillStyle = this.fill;
      ctx.fill();
    }
    if (this.stroke) {
      ctx.strokeStyle = this.stroke;
      ctx.lineWidth = this.strokeWidth;
      ctx.stroke();
    }
  }
}
