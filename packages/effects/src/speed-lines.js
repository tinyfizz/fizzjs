// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

const TWO_PI = Math.PI * 2;

export class SpeedLines2D extends Node2D {
  constructor(props = {}) {
    super({
      zIndex: props.zIndex !== undefined ? props.zIndex : 960,
      blendMode: props.blendMode === 'source-over' ? null : 'lighter',
      ...props,
    });
    this.lineCount = Math.max(8, Math.floor(props.lineCount || 28));
    this.color = props.color || '#ffffff';
    this.innerRatio = Math.max(0.18, Math.min(0.85, props.innerRatio !== undefined ? props.innerRatio : 0.42));
    this._life = 0;
    this._duration = 0;
    this._strength = 0;
    this._phase = 0;

    // Pre-computed deterministic line angles & weights (zero per-frame allocation)
    this._angles = new Float64Array(this.lineCount);
    this._weights = new Float64Array(this.lineCount);
    for (let i = 0; i < this.lineCount; i++) {
      this._angles[i] = (TWO_PI * i) / this.lineCount + ((i * 37) % 11) * 0.008;
      this._weights[i] = 0.55 + ((i * 19) % 7) * 0.14;
    }
  }

  get active() {
    return this._life > 0;
  }

  trigger(durationMs = 260, strength = 0.85, color = null) {
    this._duration = Math.max(16, Number(durationMs) || 260);
    this._life = this._duration;
    this._strength = Math.max(0, Math.min(1, Number(strength) || 0.85));
    if (color) this.color = color;
  }

  clearLines() {
    this._life = 0;
    this._duration = 0;
  }

  _layout(_ctx, safeLayout) {
    const rect = safeLayout ? safeLayout.getViewportDesignRect() : { left: 0, top: 0, width: 720, height: 1560 };
    this.x = rect.left;
    this.y = rect.top;
    this._setLayoutSize(rect.width, rect.height);
  }

  _update(dtMs) {
    if (this._life > 0 && dtMs > 0) {
      this._life = Math.max(0, this._life - dtMs);
      this._phase += dtMs * 0.04;
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    if (this._life <= 0 || this._duration <= 0) return;
    const w = this.width > 0 ? this.width : 720;
    const h = this.height > 0 ? this.height : 1280;
    const cx = w * 0.5;
    const cy = h * 0.48;
    const outerR = Math.hypot(cx, cy) * 1.15;
    const baseInnerR = Math.min(w, h) * this.innerRatio;
    const t = this._life / this._duration;
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;

    ctx.fillStyle = this.color;
    for (let i = 0; i < this.lineCount; i++) {
      const a = this._angles[i];
      const wt = this._weights[i];
      const jitter = Math.sin(this._phase + i * 2.7) * 34;
      const r0 = baseInnerR + jitter + (1 - t) * 48;
      const spread = (0.012 + (i % 3) * 0.008) * wt;
      ctx.globalAlpha = baseAlpha * this._strength * t * (0.45 + (i % 2) * 0.45);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a - spread) * outerR, cy + Math.sin(a - spread) * outerR);
      ctx.lineTo(cx + Math.cos(a + spread) * outerR, cy + Math.sin(a + spread) * outerR);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = baseAlpha;
  }

  destroy(ownerScene = null) {
    this.clearLines();
    super.destroy(ownerScene);
  }
}
