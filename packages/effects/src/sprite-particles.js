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
    if (scene && scene.app && scene.app.rng) return scene.app.rng.next();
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

  emit(opts = {}) {
    const x = Number.isFinite(opts.x) ? opts.x : 0;
    const y = Number.isFinite(opts.y) ? opts.y : 0;
    const count = Math.max(1, Math.floor(opts.count !== undefined ? opts.count : 12));
    const baseAngle = opts.angle !== undefined ? opts.angle : 0;
    const spread = opts.spread !== undefined ? opts.spread : TWO_PI;
    const speed = opts.speed !== undefined ? opts.speed : 220;
    const speedSpread = opts.speedSpread !== undefined ? opts.speedSpread : 0.45;
    const gravity = opts.gravity !== undefined ? opts.gravity : 0;
    const drag = opts.drag !== undefined ? opts.drag : 1;
    const lifeMs = Math.max(16, opts.lifeMs !== undefined ? opts.lifeMs : 520);
    const lifeSpread = opts.lifeSpread !== undefined ? opts.lifeSpread : 0.3;
    const size = opts.size !== undefined ? opts.size : 18;
    const startScale = opts.startScale !== undefined ? opts.startScale : 1;
    const endScale = opts.endScale !== undefined ? opts.endScale : 0.1;
    const startAlpha = opts.startAlpha !== undefined ? opts.startAlpha : 1;
    const endAlpha = opts.endAlpha !== undefined ? opts.endAlpha : 0;
    const fadeIn = Math.max(0, Math.min(0.5, opts.fadeIn !== undefined ? opts.fadeIn : 0));
    const vrotBase = opts.vrot !== undefined ? opts.vrot : 0;
    const vrotSpread = opts.vrotSpread !== undefined ? opts.vrotSpread : 0;
    const rotBase = opts.rot;
    const flip3d = Boolean(opts.flip3d);
    const flipSpeedBase = opts.flipSpeed !== undefined ? opts.flipSpeed : 8.5;
    const sprite = opts.sprite !== undefined ? opts.sprite : (opts.texture !== undefined ? opts.texture : this.defaultSprite);
    const colors = Array.isArray(opts.colors) && opts.colors.length > 0 ? opts.colors : null;
    const singleColor = opts.color || null;
    const blendMode = opts.blendMode === 'lighter' ? 'lighter' : (opts.blendMode === 'source-over' ? 'source-over' : null);

    let spawned = 0;
    const jitter = opts.jitter !== undefined ? opts.jitter : 0;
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

  burst(opts = {}) {
    return this.emit(opts);
  }

  splash(opts = {}) {
    return this.emit({
      count: opts.count !== undefined ? opts.count : 14,
      angle: opts.angle !== undefined ? opts.angle : -Math.PI / 2,
      spread: opts.spread !== undefined ? opts.spread : Math.PI * 0.72,
      speed: opts.speed !== undefined ? opts.speed : 300,
      speedSpread: opts.speedSpread !== undefined ? opts.speedSpread : 0.4,
      gravity: opts.gravity !== undefined ? opts.gravity : 780,
      drag: opts.drag !== undefined ? opts.drag : 0.98,
      lifeMs: opts.lifeMs !== undefined ? opts.lifeMs : 560,
      size: opts.size !== undefined ? opts.size : 14,
      startScale: opts.startScale !== undefined ? opts.startScale : 1.05,
      endScale: opts.endScale !== undefined ? opts.endScale : 0.25,
      startAlpha: opts.startAlpha !== undefined ? opts.startAlpha : 0.95,
      endAlpha: opts.endAlpha !== undefined ? opts.endAlpha : 0,
      vrotSpread: opts.vrotSpread !== undefined ? opts.vrotSpread : 6,
      colors: opts.colors || ['#bae6fd', '#e0f2fe', '#7dd3fc', '#ffffff'],
      ...opts,
    });
  }

  steam(opts = {}) {
    return this.emit({
      count: opts.count !== undefined ? opts.count : 5,
      angle: opts.angle !== undefined ? opts.angle : -Math.PI / 2,
      spread: opts.spread !== undefined ? opts.spread : 0.48,
      speed: opts.speed !== undefined ? opts.speed : 48,
      speedSpread: opts.speedSpread !== undefined ? opts.speedSpread : 0.35,
      gravity: opts.gravity !== undefined ? opts.gravity : -52,
      drag: opts.drag !== undefined ? opts.drag : 0.985,
      lifeMs: opts.lifeMs !== undefined ? opts.lifeMs : 1100,
      lifeSpread: opts.lifeSpread !== undefined ? opts.lifeSpread : 0.25,
      size: opts.size !== undefined ? opts.size : 24,
      startScale: opts.startScale !== undefined ? opts.startScale : 0.55,
      endScale: opts.endScale !== undefined ? opts.endScale : 1.65,
      startAlpha: opts.startAlpha !== undefined ? opts.startAlpha : 0.42,
      endAlpha: opts.endAlpha !== undefined ? opts.endAlpha : 0,
      fadeIn: opts.fadeIn !== undefined ? opts.fadeIn : 0.22,
      vrotSpread: opts.vrotSpread !== undefined ? opts.vrotSpread : 0.8,
      jitter: opts.jitter !== undefined ? opts.jitter : 26,
      colors: opts.colors || ['#ffffff', '#fff7ed', '#f1f5f9'],
      ...opts,
    });
  }

  sparkle(opts = {}) {
    return this.emit({
      count: opts.count !== undefined ? opts.count : 12,
      spread: opts.spread !== undefined ? opts.spread : TWO_PI,
      speed: opts.speed !== undefined ? opts.speed : 170,
      speedSpread: opts.speedSpread !== undefined ? opts.speedSpread : 0.5,
      gravity: opts.gravity !== undefined ? opts.gravity : -30,
      drag: opts.drag !== undefined ? opts.drag : 0.93,
      lifeMs: opts.lifeMs !== undefined ? opts.lifeMs : 580,
      size: opts.size !== undefined ? opts.size : 20,
      startScale: opts.startScale !== undefined ? opts.startScale : 1.25,
      endScale: opts.endScale !== undefined ? opts.endScale : 0,
      startAlpha: opts.startAlpha !== undefined ? opts.startAlpha : 1,
      endAlpha: opts.endAlpha !== undefined ? opts.endAlpha : 0,
      fadeIn: opts.fadeIn !== undefined ? opts.fadeIn : 0.08,
      vrotSpread: opts.vrotSpread !== undefined ? opts.vrotSpread : 4,
      blendMode: opts.blendMode !== undefined ? opts.blendMode : 'lighter',
      colors: opts.colors || ['#fef08a', '#fde047', '#ffffff', '#fed7aa'],
      ...opts,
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
          ctx.translate(p.x, p.y);
          if (p.rot !== 0) ctx.rotate(p.rot);
          if (p.flip3d) ctx.scale(Math.abs(flipScaleX) < 0.08 ? 0.08 : flipScaleX, 1);
          ctx.drawImage(p.sprite, -half, -half, drawSize, drawSize);
          ctx.restore();
        } else {
          ctx.drawImage(p.sprite, p.x - half, p.y - half, drawSize, drawSize);
        }
      } else if (p.flip3d) {
        const w = Math.max(1, p.size * scale * 0.9);
        const h = Math.max(1, p.size * scale * 0.52);
        const flipScaleX = Math.cos(p.flipPhase);
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.rot !== 0) ctx.rotate(p.rot);
        ctx.scale(Math.abs(flipScaleX) < 0.1 ? 0.1 : flipScaleX, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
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
