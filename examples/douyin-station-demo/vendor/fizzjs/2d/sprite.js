// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { resolveTexture } from './draw-utils.js';
import { Node2D } from './node.js';

export class Sprite extends Node2D {
  constructor(props = {}) {
    super(props);
    this.texture = props.texture || null;
    this.frame = props.frame || null;
    this._flashColor = null;
    this._flashRemaining = 0;
    this._flashDuration = 0;

    if (this.texture && typeof this.texture !== 'string' && this._width === 0 && this._height === 0) {
      this._setLayoutSize(
        this.frame ? this.frame.w : this.texture.width || 0,
        this.frame ? this.frame.h : this.texture.height || 0,
      );
    }
  }

  tintFlash(color = '#ffffff', durationMs = 120) {
    this._flashColor = color;
    this._flashDuration = Math.max(1, durationMs);
    this._flashRemaining = this._flashDuration;
  }

  _measure() {
    const img = resolveTexture(this.texture, this);
    if (!this._explicitWidth && img) {
      this._width = this.frame ? this.frame.w : img.width || this._width;
    }
    if (!this._explicitHeight && img) {
      this._height = this.frame ? this.frame.h : img.height || this._height;
    }
    return { width: this._width, height: this._height };
  }

  _update(dtMs) {
    if (this._flashRemaining > 0) {
      this._flashRemaining = Math.max(0, this._flashRemaining - dtMs);
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    const img = resolveTexture(this.texture, this);
    if (!img) return;
    const w = this._width || (this.frame ? this.frame.w : img.width || 0);
    const h = this._height || (this.frame ? this.frame.h : img.height || 0);
    if (w <= 0 || h <= 0) return;

    const dx = -w * this._anchor[0];
    const dy = -h * this._anchor[1];

    if (this.frame) {
      ctx.drawImage(
        img,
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
      ctx.drawImage(img, dx, dy, w, h);
    }

    if (this._flashRemaining > 0 && this._flashColor) {
      ctx.save();
      try {
        ctx.globalAlpha *= (this._flashRemaining / this._flashDuration) * 0.65;
        ctx.fillStyle = this._flashColor;
        ctx.fillRect(dx, dy, w, h);
      } finally {
        ctx.restore();
      }
    }
  }
}
