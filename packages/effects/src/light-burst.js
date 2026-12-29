// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

const TWO_PI = Math.PI * 2;

export class LightBurst2D extends Node2D {
  constructor(props = {}) {
    super({ ...props, blendMode: props.blendMode === undefined ? 'lighter' : props.blendMode });
    this.rayCount = props.rayCount;
    this.innerRadius = Math.max(0, props.innerRadius !== undefined ? props.innerRadius : 22);
    this.outerRadius = Math.max(20, props.outerRadius !== undefined ? props.outerRadius : 320);
    this.color = props.color || '#fbbf24';
    this.coreColor = props.coreColor || '#fffbeb';
    this.spinSpeed = props.spinSpeed !== undefined ? props.spinSpeed : 0.35;
    this.basePower = Math.max(0, Math.min(1, props.basePower !== undefined ? props.basePower : 0.22));
    this._rotationA = 0;
    this._rotationB = 0;
    this._burstPower = 0;
    this._burstDecay = 2.4;
  }

  get rayCount() { return this._rayCount; }

  set rayCount(value) {
    this._rayCount = Number.isFinite(value) ? Math.max(4, Math.floor(value)) : 14;
  }

  get power() {
    return Math.min(1.5, this.basePower + this._burstPower);
  }

  pulse(strength = 1, decay = 2.4) {
    const s = Number(strength);
    if (!Number.isFinite(s) || s <= 0) return;
    this._burstPower = Math.min(1.5, Math.max(this._burstPower, s));
    this._burstDecay = Math.max(0.2, Number(decay) || 2.4);
  }

  clearPulse() {
    this._burstPower = 0;
  }

  _update(dtMs) {
    if (dtMs > 0) {
      const dt = Math.min(dtMs, 64) * 0.001;
      const speedBoost = 1 + this._burstPower * 2.2;
      this._rotationA += dt * this.spinSpeed * speedBoost;
      this._rotationB -= dt * this.spinSpeed * 0.55 * speedBoost;
      if (this._burstPower > 0) {
        this._burstPower *= Math.exp(-this._burstDecay * dt);
        if (this._burstPower < 0.005) this._burstPower = 0;
      }
    }
    super._update(dtMs);
  }

  _drawRayPass(ctx, rayCount, rot, outerR, spreadBase, alphaScale) {
    const step = TWO_PI / rayCount;
    for (let i = 0; i < rayCount; i++) {
      const a = rot + i * step;
      const spread = i % 2 === 0 ? spreadBase : spreadBase * 0.52;
      const cosA = Math.cos(a - spread);
      const sinA = Math.sin(a - spread);
      const cosB = Math.cos(a + spread);
      const sinB = Math.sin(a + spread);

      ctx.globalAlpha = alphaScale;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cosA * outerR, sinA * outerR);
      ctx.lineTo(cosB * outerR, sinB * outerR);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawSelf(ctx) {
    const pwr = this.power;
    if (pwr <= 0.01) return;

    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;
    const outerR = this.outerRadius * (0.85 + Math.min(0.65, this._burstPower * 0.6));

    // Primary colored ray layer
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(0, 0, this.innerRadius, 0, 0, outerR);
      grad.addColorStop(0, this.coreColor);
      grad.addColorStop(0.35, this.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = this.color;
    }
    this._drawRayPass(ctx, this.rayCount, this._rotationA, outerR, 0.11, baseAlpha * Math.min(1, pwr * 0.58));

    // Secondary counter-rotating thinner ray layer
    const innerPassR = outerR * 0.78;
    ctx.fillStyle = this.coreColor;
    this._drawRayPass(ctx, Math.max(4, Math.floor(this.rayCount * 0.75)), this._rotationB, innerPassR, 0.055, baseAlpha * Math.min(1, pwr * 0.34));

    // Central overexposed core glow
    if (this._burstPower > 0.05 && typeof ctx.createRadialGradient === 'function') {
      const coreR = Math.max(30, this.innerRadius * 3.8 * (0.8 + this._burstPower * 0.5));
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.45, this.color);
      cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = baseAlpha * Math.min(0.85, this._burstPower * 0.7);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, TWO_PI);
      ctx.fill();
    }

    ctx.globalAlpha = baseAlpha;
  }

  destroy(ownerScene = null) {
    this.clearPulse();
    super.destroy(ownerScene);
  }
}
