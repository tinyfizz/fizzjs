// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from './node.js';

export class Sprite extends Node2D {
  constructor(props = {}) {
    super(props);
    this.texture = props.texture || null;
    this.frame = props.frame || null;
    this._flashColor = null;
    this._flashRemaining = 0;
    this._flashDuration = 0;

    if (this.texture && this.width === 0 && this.height === 0) {
      this.width = this.frame ? this.frame.w : this.texture.width || 0;
      this.height = this.frame ? this.frame.h : this.texture.height || 0;
    }
  }

  tintFlash(color = '#ffffff', durationMs = 120) {
    this._flashColor = color;
    this._flashDuration = Math.max(1, durationMs);
    this._flashRemaining = this._flashDuration;
  }

  _update(dtMs) {
    if (this._flashRemaining > 0) {
      this._flashRemaining = Math.max(0, this._flashRemaining - dtMs);
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    if (!this.texture) return;
    const w = this.width || (this.frame ? this.frame.w : this.texture.width || 0);
    const h = this.height || (this.frame ? this.frame.h : this.texture.height || 0);
    if (w <= 0 || h <= 0) return;

    const dx = -w * this.anchor[0];
    const dy = -h * this.anchor[1];

    if (this.frame) {
      ctx.drawImage(
        this.texture,
        this.frame.x,
        this.frame.y,
        this.frame.w,
        this.frame.h,
        dx,
        dy,
        w,
        h,
      );
    } else {
      ctx.drawImage(this.texture, dx, dy, w, h);
    }

    if (this._flashRemaining > 0 && this._flashColor) {
      ctx.save();
      ctx.globalAlpha *= (this._flashRemaining / this._flashDuration) * 0.65;
      ctx.fillStyle = this._flashColor;
      ctx.fillRect(dx, dy, w, h);
      ctx.restore();
    }
  }
}
