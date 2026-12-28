// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createRng } from 'fizzjs/core';
import { Node2D } from 'fizzjs/2d';

const DEFAULT_COLORS = ['#fde047', '#fef08a', '#fb923c', '#7dd3fc', '#f9a8d4'];
const TWO_PI = Math.PI * 2;

function isSpriteReady(sprite) {
  if (!sprite) return false;
  if (typeof sprite.complete === 'boolean' && !sprite.complete) return false;
  const w = sprite.naturalWidth !== undefined ? sprite.naturalWidth : sprite.width;
  const h = sprite.naturalHeight !== undefined ? sprite.naturalHeight : sprite.height;
  return Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0;
}

export class SpriteParticlePool extends Node2D {
  constructor(props = {}) {
    super(props);
    this._rng = props.rng || null;
    this._fallbackRng = null;
    this.defaultSprite = props.sprite || props.texture || null;
    this.blendMode = props.blendMode === 'lighter' ? 'lighter' : null;

    const max = Math.max(8, Math.floor(props.max || 160));
    this._max = max;
    this._particles = new Array(max);
    for (let i = 0; i < max; i++) {
      this._particles[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 1,
        size: 16,
        startScale: 1,
        endScale: 0,
        startAlpha: 1,
        endAlpha: 0,
        fadeIn: 0,
        rot: 0,
        vrot: 0,
        flip3d: false,
        flipPhase: 0,
        flipSpeed: 0,
        life: 0,
        maxLife: 500,
        color: '#ffffff',
        sprite: null,
        blendMode: null,
      };
    }
  }

  _rand() {
    if (this._rng) return this._rng.next();
    const scene = this._getScene();
    if (scene?.app?.rng) {
      this._rng = scene.app.rng.fork('effects');
      return this._rng.next();
    }
    if (!this._fallbackRng) this._fallbackRng = createRng(0x1337c0de);
    return this._fallbackRng.next();
  }

  get maxParticles() {
    return this._max;
  }

  get activeCount() {
    let n = 0;
    for (let i = 0; i < this._particles.length; i++) {
      if (this._particles[i].active) n += 1;
    }
    return n;
  }

  clearParticles() {
    for (let i = 0; i < this._particles.length; i++) {
      const p = this._particles[i];
      p.active = false;
      p.sprite = null;
    }
  }

  emit(options = {}) {
    const x = Number.isFinite(options.x) ? options.x : 0;
    const y = Number.isFinite(options.y) ? options.y : 0;
    const count = Math.max(1, Math.floor(options.count !== undefined ? options.count : 12));
    const baseAngle = options.angle !== undefined ? options.angle : 0;
    const spread = options.spread !== undefined ? options.spread : TWO_PI;
    const speed = options.speed !== undefined ? options.speed : 220;
    const speedSpread = options.speedSpread !== undefined ? options.speedSpread : 0.45;
    const gravity = options.gravity !== undefined ? options.gravity : 0;
    const drag = options.drag !== undefined ? options.drag : 1;
    const lifeMs = Math.max(16, options.lifeMs !== undefined ? options.lifeMs : 520);
    const lifeSpread = options.lifeSpread !== undefined ? options.lifeSpread : 0.3;
    const size = options.size !== undefined ? options.size : 18;
    const startScale = options.startScale !== undefined ? options.startScale : 1;
    const endScale = options.endScale !== undefined ? options.endScale : 0.1;
    const startAlpha = options.startAlpha !== undefined ? options.startAlpha : 1;
    const endAlpha = options.endAlpha !== undefined ? options.endAlpha : 0;
    const fadeIn = Math.max(0, Math.min(0.5, options.fadeIn !== undefined ? options.fadeIn : 0));
    const vrotBase = options.vrot !== undefined ? options.vrot : 0;
    const vrotSpread = options.vrotSpread !== undefined ? options.vrotSpread : 0;
    const rotBase = options.rot;
    const flip3d = Boolean(options.flip3d);
    const flipSpeedBase = options.flipSpeed !== undefined ? options.flipSpeed : 8.5;
    const sprite = options.sprite !== undefined ? options.sprite : (options.texture !== undefined ? options.texture : this.defaultSprite);
    const colors = Array.isArray(options.colors) && options.colors.length > 0 ? options.colors : null;
    const singleColor = options.color || null;
    const blendMode = options.blendMode === 'lighter' ? 'lighter' : (options.blendMode === 'source-over' ? 'source-over' : null);

    let spawned = 0;
    const jitter = options.jitter !== undefined ? options.jitter : 0;
    for (let i = 0; i < this._particles.length && spawned < count; i++) {
      const p = this._particles[i];
      if (p.active) continue;

      let angle;
      if (spread >= TWO_PI - 1e-4) {
        angle = baseAngle + (TWO_PI * spawned) / count + (this._rand() - 0.5) * (TWO_PI / Math.max(1, count));
      } else {
        angle = baseAngle + (this._rand() - 0.5) * spread;
      }

      const spd = speed * (1 + (this._rand() - 0.5) * 2 * speedSpread);
      const jx = jitter > 0 ? (this._rand() - 0.5) * 2 * jitter : 0;
      const jy = jitter > 0 ? (this._rand() - 0.5) * 2 * jitter : 0;

      p.active = true;
      p.x = x + jx;
      p.y = y + jy;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.gravity = gravity;
      p.drag = drag;
      p.size = size * (0.8 + this._rand() * 0.4);
      p.startScale = startScale;
      p.endScale = endScale;
      p.startAlpha = startAlpha;
      p.endAlpha = endAlpha;
      p.fadeIn = fadeIn;
      p.rot = rotBase !== undefined ? rotBase : this._rand() * TWO_PI;
      p.vrot = vrotBase + (this._rand() - 0.5) * 2 * vrotSpread;
      p.flip3d = flip3d;
      p.flipPhase = flip3d ? this._rand() * TWO_PI : 0;
      p.flipSpeed = flip3d ? flipSpeedBase * (0.7 + this._rand() * 0.6) : 0;
      p.life = 0;
      p.maxLife = Math.max(16, lifeMs * (1 + (this._rand() - 0.5) * 2 * lifeSpread));
      p.color = colors ? colors[spawned % colors.length] : (singleColor || DEFAULT_COLORS[spawned % DEFAULT_COLORS.length]);
      p.sprite = sprite || null;
      p.blendMode = blendMode;
      spawned += 1;
    }
    return spawned;
  }

  burst(options = {}) {
    return this.emit(options);
  }

  splash(options = {}) {
    return this.emit({
      count: options.count !== undefined ? options.count : 14,
      angle: options.angle !== undefined ? options.angle : -Math.PI / 2,
      spread: options.spread !== undefined ? options.spread : Math.PI * 0.72,
      speed: options.speed !== undefined ? options.speed : 300,
      speedSpread: options.speedSpread !== undefined ? options.speedSpread : 0.4,
      gravity: options.gravity !== undefined ? options.gravity : 780,
      drag: options.drag !== undefined ? options.drag : 0.98,
      lifeMs: options.lifeMs !== undefined ? options.lifeMs : 560,
      size: options.size !== undefined ? options.size : 14,
      startScale: options.startScale !== undefined ? options.startScale : 1.05,
      endScale: options.endScale !== undefined ? options.endScale : 0.25,
      startAlpha: options.startAlpha !== undefined ? options.startAlpha : 0.95,
      endAlpha: options.endAlpha !== undefined ? options.endAlpha : 0,
      vrotSpread: options.vrotSpread !== undefined ? options.vrotSpread : 6,
      colors: options.colors || ['#bae6fd', '#e0f2fe', '#7dd3fc', '#ffffff'],
      ...options,
    });
  }

  steam(options = {}) {
    return this.emit({
      count: options.count !== undefined ? options.count : 5,
      angle: options.angle !== undefined ? options.angle : -Math.PI / 2,
      spread: options.spread !== undefined ? options.spread : 0.48,
      speed: options.speed !== undefined ? options.speed : 48,
      speedSpread: options.speedSpread !== undefined ? options.speedSpread : 0.35,
      gravity: options.gravity !== undefined ? options.gravity : -52,
      drag: options.drag !== undefined ? options.drag : 0.985,
      lifeMs: options.lifeMs !== undefined ? options.lifeMs : 1100,
      lifeSpread: options.lifeSpread !== undefined ? options.lifeSpread : 0.25,
      size: options.size !== undefined ? options.size : 24,
      startScale: options.startScale !== undefined ? options.startScale : 0.55,
      endScale: options.endScale !== undefined ? options.endScale : 1.65,
      startAlpha: options.startAlpha !== undefined ? options.startAlpha : 0.42,
      endAlpha: options.endAlpha !== undefined ? options.endAlpha : 0,
      fadeIn: options.fadeIn !== undefined ? options.fadeIn : 0.22,
      vrotSpread: options.vrotSpread !== undefined ? options.vrotSpread : 0.8,
      jitter: options.jitter !== undefined ? options.jitter : 26,
      colors: options.colors || ['#ffffff', '#fff7ed', '#f1f5f9'],
      ...options,
    });
  }

  sparkle(options = {}) {
    return this.emit({
      count: options.count !== undefined ? options.count : 12,
      spread: options.spread !== undefined ? options.spread : TWO_PI,
      speed: options.speed !== undefined ? options.speed : 170,
      speedSpread: options.speedSpread !== undefined ? options.speedSpread : 0.5,
      gravity: options.gravity !== undefined ? options.gravity : -30,
      drag: options.drag !== undefined ? options.drag : 0.93,
      lifeMs: options.lifeMs !== undefined ? options.lifeMs : 580,
      size: options.size !== undefined ? options.size : 20,
      startScale: options.startScale !== undefined ? options.startScale : 1.25,
      endScale: options.endScale !== undefined ? options.endScale : 0,
      startAlpha: options.startAlpha !== undefined ? options.startAlpha : 1,
      endAlpha: options.endAlpha !== undefined ? options.endAlpha : 0,
      fadeIn: options.fadeIn !== undefined ? options.fadeIn : 0.08,
      vrotSpread: options.vrotSpread !== undefined ? options.vrotSpread : 4,
      blendMode: options.blendMode !== undefined ? options.blendMode : 'lighter',
      colors: options.colors || ['#fef08a', '#fde047', '#ffffff', '#fed7aa'],
      ...options,
    });
  }

  _update(dtMs) {
    if (dtMs > 0) {
      const dt = dtMs * 0.001;
      const frameRatio = dtMs / 16.6667;
      for (let i = 0; i < this._particles.length; i++) {
        const p = this._particles[i];
        if (!p.active) continue;
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.vy += p.gravity * dt;
        if (p.drag !== 1) {
          const damp = Math.pow(p.drag, frameRatio);
          p.vx *= damp;
          p.vy *= damp;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.vrot !== 0) p.rot += p.vrot * dt;
        if (p.flip3d && p.flipSpeed !== 0) p.flipPhase += p.flipSpeed * dt;
      }
    }
    super._update(dtMs);
  }

  _drawSelf(ctx) {
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;
    const baseOp = ctx.globalCompositeOperation || 'source-over';
    let currentOp = baseOp;

    for (let i = 0; i < this._particles.length; i++) {
      const p = this._particles[i];
      if (!p.active) continue;

      const t = p.life / p.maxLife;
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      if (scale <= 0.01) continue;

      let alpha = p.startAlpha + (p.endAlpha - p.startAlpha) * t;
      if (p.fadeIn > 0 && t < p.fadeIn) {
        alpha *= t / p.fadeIn;
      }
      if (alpha <= 0.005) continue;

      const desiredOp = p.blendMode || baseOp;
      if (desiredOp !== currentOp) {
        ctx.globalCompositeOperation = desiredOp;
        currentOp = desiredOp;
      }

      ctx.globalAlpha = baseAlpha * Math.min(1, alpha);

      if (p.sprite && isSpriteReady(p.sprite) && typeof ctx.drawImage === 'function') {
        const drawSize = p.size * scale;
        const half = drawSize * 0.5;
        const flipScaleX = p.flip3d ? Math.cos(p.flipPhase) : 1;
        if (p.rot !== 0 || p.flip3d) {
          ctx.save();
          try {
            ctx.translate(p.x, p.y);
            if (p.rot !== 0) ctx.rotate(p.rot);
            if (p.flip3d) ctx.scale(Math.abs(flipScaleX) < 0.08 ? 0.08 : flipScaleX, 1);
            ctx.drawImage(p.sprite, -half, -half, drawSize, drawSize);
          } finally {
            ctx.restore();
          }
        } else {
          ctx.drawImage(p.sprite, p.x - half, p.y - half, drawSize, drawSize);
        }
      } else if (p.flip3d) {
        const w = Math.max(1, p.size * scale * 0.9);
        const h = Math.max(1, p.size * scale * 0.52);
        const flipScaleX = Math.cos(p.flipPhase);
        ctx.save();
        try {
          ctx.translate(p.x, p.y);
          if (p.rot !== 0) ctx.rotate(p.rot);
          ctx.scale(Math.abs(flipScaleX) < 0.1 ? 0.1 : flipScaleX, 1);
          ctx.fillStyle = p.color;
          ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        } finally {
          ctx.restore();
        }
      } else {
        const r = Math.max(0.5, p.size * 0.5 * scale);
        if (typeof ctx.createRadialGradient === 'function') {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = p.color;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TWO_PI);
        ctx.fill();
      }
    }

    if (currentOp !== baseOp) {
      ctx.globalCompositeOperation = baseOp;
    }
    ctx.globalAlpha = baseAlpha;
  }

  destroy(ownerScene = null) {
    this.clearParticles();
    this.defaultSprite = null;
    super.destroy(ownerScene);
  }
}
