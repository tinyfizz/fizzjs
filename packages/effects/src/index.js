// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

const HIT_STOP_ARBITERS = new WeakMap();

function getHitStopArbiter(app) {
  if (HIT_STOP_ARBITERS.has(app)) return HIT_STOP_ARBITERS.get(app);
  const entries = new Set();
  let baseScale = null;
  let restore = false;
  let unsubscribe = null;

  function recompute() {
    if (!entries.size) {
      if (baseScale !== null) app.timeScale = baseScale;
      baseScale = null;
      unsubscribe?.();
      unsubscribe = null;
      return;
    }
    let scale = baseScale !== null ? baseScale : Infinity;
    for (const entry of entries) scale = Math.min(scale, entry.scale);
    app.timeScale = scale;
  }

  // Integrate each interval up to the next expiry. Only the remaining part
  // of a long frame runs at the restored scale.
  function tick(dt) {
    if (!entries.size || !(dt > 0)) return;
    let left = dt;
    let elapsed = 0;
    while (left > 0 && entries.size) {
      let span = left;
      let scale = baseScale !== null ? baseScale : Infinity;
      for (const entry of entries) {
        span = Math.min(span, entry.remaining);
        scale = Math.min(scale, entry.scale);
      }
      elapsed += span * scale;
      left -= span;
      for (const entry of entries) {
        entry.remaining -= span;
        if (entry.remaining <= 0) entries.delete(entry);
      }
    }
    app.timeScale = (elapsed + left * baseScale) / dt;
    restore = true;
  }

  const arb = {
    add(entry) {
      if (!unsubscribe && typeof app.on === 'function') {
        const offTick = app.on('beforeTick', tick);
        const offUpdate = app.on('afterUpdate', () => {
          if (restore) {
            restore = false;
            recompute();
          }
        });
        unsubscribe = () => { offTick?.(); offUpdate?.(); };
      }
      if (baseScale === null) baseScale = app.timeScale;
      entries.add(entry);
      recompute();
    },
    remove(entry) {
      if (entries.delete(entry)) recompute();
    },
  };
  HIT_STOP_ARBITERS.set(app, arb);
  return arb;
}

export function createHitStop(app) {
  const entry = { scale: 1, remaining: 0 };
  let arb = app && getHitStopArbiter(app);
  const cancel = () => {
    entry.remaining = 0;
    arb?.remove(entry);
  };
  return {
    get active() { return entry.remaining > 0; },
    get remainingMs() { return entry.remaining; },
    trigger(durationMs = 80, scale = 0.05) {
      const duration = Number(durationMs);
      if (!arb || !Number.isFinite(duration) || duration <= 0) return;
      entry.remaining = Math.max(entry.remaining, duration);
      entry.scale = Math.max(0, Math.min(1, Number(scale) || 0));
      arb.add(entry);
    },
    update(rawDtMs) {
      if (entry.remaining <= 0 || !(rawDtMs > 0)) return;
      entry.remaining -= rawDtMs;
      if (entry.remaining <= 0) cancel();
    },
    cancel,
    dispose() {
      cancel();
      arb = null;
    },
  };
}

// Zero-GC fixed-capacity ring-buffer trail node (extends Node2D)
export class Trail2D extends Node2D {
  constructor(props = {}) {
    super({
      blendMode: props.blendMode === 'source-over' ? null : 'lighter',
      ...props,
    });
    const cap = Math.max(2, Math.floor(props.maxPoints || 16));
    this.maxPoints = cap;
    this.lifeMs = Math.max(16, props.lifeMs || 260);
    this.lineWidth = props.lineWidth !== undefined ? props.lineWidth : (props.width !== undefined ? props.width : 12);
    this.color = props.color || '#fde047';
    this._xs = new Float64Array(cap);
    this._ys = new Float64Array(cap);
    this._lifes = new Float64Array(cap);
    this._head = 0;
    this._count = 0;
  }

  push(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const cap = this.maxPoints;
    const idx = (this._head + this._count) % cap;
    this._xs[idx] = x;
    this._ys[idx] = y;
    this._lifes[idx] = 0;
    if (this._count < cap) {
      this._count += 1;
    } else {
      this._head = (this._head + 1) % cap;
    }
  }

  clearPoints() {
    this._head = 0;
    this._count = 0;
  }

  get length() {
    return this._count;
  }

  _update(dtMs) {
    if (this._count > 0 && dtMs > 0) {
      const cap = this.maxPoints;
      for (let i = 0; i < this._count; i++) {
        this._lifes[(this._head + i) % cap] += dtMs;
      }
      while (this._count > 0 && this._lifes[this._head] >= this.lifeMs) {
        this._head = (this._head + 1) % cap;
        this._count -= 1;
      }
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    if (this._count < 2) return;
    const cap = this.maxPoints;
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = this.color;
    for (let i = 1; i < this._count; i++) {
      const ia = (this._head + i - 1) % cap;
      const ib = (this._head + i) % cap;
      const t = 1 - this._lifes[ib] / this.lifeMs;
      if (t <= 0) continue;
      ctx.globalAlpha = baseAlpha * t;
      ctx.lineWidth = Math.max(1, this.lineWidth * t);
      ctx.beginPath();
      ctx.moveTo(this._xs[ia], this._ys[ia]);
      ctx.lineTo(this._xs[ib], this._ys[ib]);
      ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
  }

  destroy(ownerScene = null) {
    this.clearPoints();
    super.destroy(ownerScene);
  }
}

// Full-viewport overlay node (add to scene.hud for flash / vignette / tint)
export class ScreenFX2D extends Node2D {
  constructor(props = {}) {
    super({ zIndex: props.zIndex !== undefined ? props.zIndex : 980, ...props });
    this._flashColor = '#ffffff';
    this._flashAlpha = 0;
    this._flashLife = 0;
    this._flashDuration = 0;
    this._tintColor = null;
    this._tintAlpha = 0;
    this._vignetteColor = null;
    this._vignetteStrength = 0;
  }

  flash(color = '#ffffff', durationMs = 160, alpha = 0.65) {
    this._flashColor = color;
    this._flashAlpha = Math.max(0, Math.min(1, alpha));
    this._flashDuration = Math.max(16, durationMs);
    this._flashLife = this._flashDuration;
  }

  tint(color = null, alpha = 0) {
    this._tintColor = color;
    this._tintAlpha = color ? Math.max(0, Math.min(1, alpha)) : 0;
  }

  vignette(options = null) {
    if (!options || !options.strength) {
      this._vignetteColor = null;
      this._vignetteStrength = 0;
      return;
    }
    this._vignetteColor = options.color || 'rgba(0, 0, 0, 0.85)';
    this._vignetteStrength = Math.max(0, Math.min(1, options.strength));
  }

  _layout(_ctx, safeLayout) {
    const rect = safeLayout ? safeLayout.getViewportDesignRect() : { left: 0, top: 0, width: 720, height: 1560 };
    this.x = rect.left;
    this.y = rect.top;
    this._setLayoutSize(rect.width, rect.height);
  }

  _update(dtMs) {
    if (this._flashLife > 0 && dtMs > 0) {
      this._flashLife = Math.max(0, this._flashLife - dtMs);
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) return;
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;

    if (this._tintColor && this._tintAlpha > 0) {
      ctx.globalAlpha = baseAlpha * this._tintAlpha;
      ctx.fillStyle = this._tintColor;
      ctx.fillRect(0, 0, w, h);
    }

    if (this._vignetteColor && this._vignetteStrength > 0 && typeof ctx.createRadialGradient === 'function') {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rOuter = Math.max(w, h) * 0.72;
      const grad = ctx.createRadialGradient(cx, cy, rOuter * 0.35, cx, cy, rOuter);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, this._vignetteColor);
      ctx.globalAlpha = baseAlpha * this._vignetteStrength;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    if (this._flashLife > 0 && this._flashDuration > 0) {
      const ratio = this._flashLife / this._flashDuration;
      ctx.globalAlpha = baseAlpha * this._flashAlpha * ratio;
      ctx.fillStyle = this._flashColor;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = baseAlpha;
  }

  destroy(ownerScene = null) {
    this._flashLife = 0;
    this._flashDuration = 0;
    this._tintColor = null;
    this._tintAlpha = 0;
    this._vignetteColor = null;
    this._vignetteStrength = 0;
    super.destroy(ownerScene);
  }
}

export function createOffscreenMask(host, width, height) {
  if (!host || typeof host.createOffscreenCanvas !== 'function') return null;
  const w = Math.max(1, Math.round(width || 1));
  const h = Math.max(1, Math.round(height || 1));
  const canvas = host.createOffscreenCanvas(w, h);
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  return {
    canvas,
    ctx,
    width: w,
    height: h,
    // Contract-safe masking via destination-in / source-in (never uses ctx.clip())
    apply(drawContent, drawMask, compositeMode = 'destination-in') {
      const mode = compositeMode === 'source-in' ? 'source-in' : 'destination-in';
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      if (typeof drawContent === 'function') drawContent(ctx, w, h);
      ctx.globalCompositeOperation = mode;
      if (typeof drawMask === 'function') drawMask(ctx, w, h);
      ctx.restore();
      return canvas;
    },
    dispose() {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
