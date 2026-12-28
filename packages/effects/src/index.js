// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

const HIT_STOP_ARBITERS = new WeakMap();

function rollbackHitStop(error, release) {
  try { release(); } catch (cleanup) { console.error('Hit stop cleanup failed', cleanup); }
  throw error;
}

function getHitStopArbiter(app) {
  if (HIT_STOP_ARBITERS.has(app)) return HIT_STOP_ARBITERS.get(app);
  const entries = new Set();
  let restore = false;
  let unsubscribe = null;

  function recompute() {
    if (!entries.size) {
      app.setTimeScaleLimit(null);
      const off = unsubscribe;
      unsubscribe = null;
      off?.();
      return;
    }
    let scale = Infinity;
    for (const entry of entries) scale = Math.min(scale, entry.scale);
    app.setTimeScaleLimit(scale);
  }

  // Integrate each interval up to the next expiry. Only the remaining part
  // of a long frame runs at the restored scale.
  function tick(rawDtMs) {
    if (!entries.size || !(rawDtMs > 0)) return;
    const baseScale = app.baseTimeScale;
    let left = rawDtMs;
    let elapsed = 0;
    while (left > 0 && entries.size) {
      let span = left;
      let scale = baseScale;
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
    app.setTimeScaleLimit((elapsed + left * baseScale) / rawDtMs);
    restore = true;
  }

  const arb = {
    add(entry) {
      if (!unsubscribe) {
        const offTick = app.on('beforeTick', tick);
        try {
          const offEnd = app.on('tickEnd', () => {
            if (restore) {
              restore = false;
              recompute();
            }
          });
          unsubscribe = () => {
            try { offTick(); } finally { offEnd(); }
          };
        } catch (error) {
          rollbackHitStop(error, offTick);
        }
      }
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
  if (!Number.isFinite(app?.baseTimeScale) || typeof app.setTimeScaleLimit !== 'function' || typeof app.on !== 'function') {
    throw new TypeError('Hit stop requires baseTimeScale, setTimeScaleLimit and on');
  }
  const entry = { scale: 1, remaining: 0 };
  let arb = getHitStopArbiter(app);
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
      try { arb.add(entry); } catch (error) {
        entry.remaining = 0;
        rollbackHitStop(error, () => arb.remove(entry));
      }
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
    this.coreColor = props.coreColor !== undefined ? props.coreColor : '#ffffff';
    this.glow = props.glow !== undefined ? Boolean(props.glow) : true;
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
      const lw = Math.max(1, this.lineWidth * t);
      ctx.beginPath();
      ctx.moveTo(this._xs[ia], this._ys[ia]);
      ctx.lineTo(this._xs[ib], this._ys[ib]);
      if (this.glow) {
        ctx.globalAlpha = baseAlpha * t * 0.34;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = lw * 2.2;
        ctx.stroke();
      }
      ctx.globalAlpha = baseAlpha * t;
      ctx.strokeStyle = this.color;
      ctx.lineWidth = lw;
      ctx.stroke();
      if (this.glow && this.coreColor) {
        ctx.globalAlpha = baseAlpha * t * 0.85;
        ctx.strokeStyle = this.coreColor;
        ctx.lineWidth = Math.max(0.8, lw * 0.36);
        ctx.stroke();
      }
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

export { createOffscreenMask } from './offscreen-mask.js';
export { SpriteParticlePool } from './sprite-particles.js';
export { Shockwave2D } from './shockwave.js';
export { LiquidSurface2D } from './liquid-surface.js';
export { LightBurst2D } from './light-burst.js';
export { SpeedLines2D } from './speed-lines.js';
