// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

const TWO_PI = Math.PI * 2;

function evaluateEasing(name, t) {
  if (name === 'linear') return t;
  if (name === 'quadOut') return 1 - (1 - t) * (1 - t);
  if (name === 'expoOut') return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  const inv = 1 - t;
  return 1 - inv * inv * inv; // cubicOut default
}

export class Shockwave2D extends Node2D {
  constructor(props = {}) {
    super(props);
    const max = Math.max(1, Math.floor(props.max || 16));
    this._max = max;
    this._rings = new Array(max);
    for (let i = 0; i < max; i++) {
      this._rings[i] = {
        active: false,
        x: 0,
        y: 0,
        startRadius: 12,
        endRadius: 120,
        color: '#ffffff',
        lineWidth: 8,
        startAlpha: 0.9,
        life: 0,
        durationMs: 360,
        blendMode: 'source-over',
        easing: 'cubicOut',
        glow: true,
      };
    }
  }

  get maxRings() {
    return this._max;
  }

  get activeCount() {
    let n = 0;
    for (let i = 0; i < this._rings.length; i++) {
      if (this._rings[i].active) n += 1;
    }
    return n;
  }

  emit(opts = {}) {
    let slot = null;
    for (let i = 0; i < this._rings.length; i++) {
      if (!this._rings[i].active) {
        slot = this._rings[i];
        break;
      }
    }
    // Reuse oldest slot if pool is saturated
    if (!slot) {
      slot = this._rings[0];
      for (let i = 1; i < this._rings.length; i++) {
        if (this._rings[i].life > slot.life) slot = this._rings[i];
      }
    }
    slot.active = true;
    slot.x = Number.isFinite(opts.x) ? opts.x : 0;
    slot.y = Number.isFinite(opts.y) ? opts.y : 0;
    slot.startRadius = Math.max(0, opts.startRadius !== undefined ? opts.startRadius : 12);
    slot.endRadius = Math.max(slot.startRadius, opts.endRadius !== undefined ? opts.endRadius : 140);
    slot.color = opts.color || '#ffffff';
    slot.lineWidth = Math.max(0.5, opts.lineWidth !== undefined ? opts.lineWidth : 8);
    slot.startAlpha = Math.max(0, Math.min(1, opts.startAlpha !== undefined ? opts.startAlpha : 0.9));
    slot.life = 0;
    slot.durationMs = Math.max(16, opts.durationMs !== undefined ? opts.durationMs : 380);
    slot.blendMode = opts.blendMode === 'lighter' ? 'lighter' : 'source-over';
    slot.easing = opts.easing || 'cubicOut';
    slot.glow = opts.glow !== undefined ? Boolean(opts.glow) : true;
    return true;
  }

  clearRings() {
    for (let i = 0; i < this._rings.length; i++) {
      this._rings[i].active = false;
    }
  }

  _update(dtMs) {
    if (dtMs > 0) {
      for (let i = 0; i < this._rings.length; i++) {
        const r = this._rings[i];
        if (!r.active) continue;
        r.life += dtMs;
        if (r.life >= r.durationMs) {
          r.active = false;
        }
      }
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;
    const baseOp = ctx.globalCompositeOperation || 'source-over';
    let currentOp = baseOp;

    for (let i = 0; i < this._rings.length; i++) {
      const r = this._rings[i];
      if (!r.active) continue;

      const t = Math.min(1, r.life / r.durationMs);
      const eased = evaluateEasing(r.easing, t);
      const radius = r.startRadius + (r.endRadius - r.startRadius) * eased;
      const inv = 1 - t;
      const alpha = baseAlpha * r.startAlpha * inv;
      const lineWidth = Math.max(0.5, r.lineWidth * inv);
      if (alpha <= 0.005 || radius <= 0) continue;

      const desiredOp = r.blendMode === 'lighter' ? 'lighter' : baseOp;
      if (desiredOp !== currentOp) {
        ctx.globalCompositeOperation = desiredOp;
        currentOp = desiredOp;
      }

      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, TWO_PI);

      if (r.glow) {
        // Wide soft outer bloom pass
        ctx.globalAlpha = alpha * 0.36;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(1.5, lineWidth * 2.6);
        ctx.stroke();

        // Mid saturated ring pass
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = lineWidth;
        ctx.stroke();

        // Hot white inner core pass
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.8, lineWidth * 0.34);
        ctx.stroke();
      } else {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }

    if (currentOp !== baseOp) {
      ctx.globalCompositeOperation = baseOp;
    }
    ctx.globalAlpha = baseAlpha;
  }

  destroy(ownerScene = null) {
    this.clearRings();
    super.destroy(ownerScene);
  }
}
