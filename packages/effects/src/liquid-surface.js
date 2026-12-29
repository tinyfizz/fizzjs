// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';
import { createOffscreenMask } from './offscreen-mask.js';

const DEFAULT_LAYERS = [
  { color: '#6b3e26', colorTop: '#9c5a3c', ratio: 0.28 },
  { color: '#c48f65', colorTop: '#f3d5b5', ratio: 0.5 },
  { color: '#fef9ef', colorTop: '#ffffff', ratio: 0.22, foam: true },
];

// Contract-safe tapered milk-tea cup silhouette (no ctx.clip(), no roundRect)
function defaultDrawCupMask(ctx, w, h) {
  const padX = w * 0.08;
  const padTop = h * 0.04;
  const padBottom = h * 0.04;
  const topLeftX = padX;
  const topRightX = w - padX;
  const bottomLeftX = w * 0.19;
  const bottomRightX = w - w * 0.19;
  const topY = padTop;
  const bottomY = h - padBottom;
  const radius = Math.min(w * 0.09, h * 0.07);

  ctx.beginPath();
  ctx.moveTo(topLeftX, topY);
  ctx.lineTo(topRightX, topY);
  ctx.lineTo(bottomRightX + radius * 0.2, bottomY - radius);
  ctx.quadraticCurveTo(bottomRightX, bottomY, bottomRightX - radius, bottomY);
  ctx.lineTo(bottomLeftX + radius, bottomY);
  ctx.quadraticCurveTo(bottomLeftX, bottomY, bottomLeftX - radius * 0.2, bottomY - radius);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

export class LiquidSurface2D extends Node2D {
  constructor(props = {}) {
    super({ ...props, anchor: props.anchor ?? 'center' });
    this.width = Math.max(16, Math.round(props.width || 180));
    this.height = Math.max(16, Math.round(props.height || 240));

    this._createMaskFn = props.createMask ?? createOffscreenMask;
    if (typeof this._createMaskFn !== 'function') throw new TypeError('Expected a mask factory');
    this._host = props.host || null;
    this._mask = null;
    this._maskHost = null;

    this.drawCupMask = typeof props.drawCupMask === 'function' ? props.drawCupMask : defaultDrawCupMask;
    this.layers = Array.isArray(props.layers) && props.layers.length > 0 ? props.layers.slice() : DEFAULT_LAYERS.slice();
    this.waveAmplitude = props.waveAmplitude !== undefined ? props.waveAmplitude : 4.5;
    this.waveSpeed = props.waveSpeed !== undefined ? props.waveSpeed : 0.0032;
    this.segments = props.segments;
    this.maxTilt = props.maxTilt !== undefined ? props.maxTilt : 0.42;
    this.volumeShade = props.volumeShade !== undefined ? Boolean(props.volumeShade) : true;
    this.meniscusDepth = props.meniscusDepth !== undefined ? Math.max(0, props.meniscusDepth) : 14;
    const bubbleCount = Number.isFinite(props.bubbleCount) ? Math.max(0, Math.floor(props.bubbleCount)) : 12;
    this._bubbles = new Array(bubbleCount);
    for (let i = 0; i < this.bubbleCount; i++) {
      this._bubbles[i] = {
        xNorm: 0.16 + ((i * 0.6180339) % 1) * 0.68,
        yNorm: (i * 0.37) % 1,
        r: 2.2 + (i % 4) * 1.4,
        speed: 0.08 + (i % 5) * 0.032,
        wobblePhase: i * 1.7,
        alpha: 0.28 + (i % 3) * 0.16,
      };
    }

    this._targetFill = Math.max(0, Math.min(1, props.fill !== undefined ? props.fill : 0.72));
    this._fill = this._targetFill;
    this._phase = props.phase || 0;

    // Harmonic splash oscillator (vertical wave impulse)
    this._splashEnergy = 0;
    this._splashVel = 0;
    this._splashOffset = 0;

    // Tilting slosh oscillator
    this._targetTilt = Math.max(-this.maxTilt, Math.min(this.maxTilt, props.tiltAngle || 0));
    this._tilt = this._targetTilt;
    this._tiltVel = 0;

    // Bound callbacks reused each frame to avoid closure allocation
    this._boundDrawContent = (ctx, w, h) => this._drawLiquidLayers(ctx, w, h);
    this._boundDrawMask = (ctx, w, h) => this.drawCupMask(ctx, w, h);
  }

  get segments() { return this._segments; }

  set segments(value) {
    this._segments = Number.isFinite(value) ? Math.max(8, Math.floor(value)) : 24;
  }

  get bubbleCount() {
    return this._bubbles.length;
  }

  get fill() {
    return this._fill;
  }

  get targetFill() {
    return this._targetFill;
  }

  get tiltAngle() {
    return this._tilt;
  }

  get splashEnergy() {
    return Math.abs(this._splashEnergy) + Math.abs(this._splashOffset);
  }

  setHost(host) {
    if (this._host !== host) {
      this._host = host || null;
      this._disposeMask();
    }
    return this;
  }

  setFill(ratio, immediate = false) {
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    this._targetFill = clamped;
    if (immediate) {
      this._fill = clamped;
    }
    return this;
  }

  setLayers(layers) {
    if (Array.isArray(layers) && layers.length > 0) {
      this.layers = layers.slice();
    }
    return this;
  }

  splash(impulse = 1) {
    const mag = Number(impulse);
    if (!Number.isFinite(mag) || mag === 0) return;
    this._splashEnergy = Math.min(28, this._splashEnergy + Math.abs(mag) * 10);
    this._splashVel += mag * 140;
  }

  tilt(angle = 0) {
    const next = Number(angle);
    if (!Number.isFinite(next)) return;
    const clamped = Math.max(-this.maxTilt, Math.min(this.maxTilt, next));
    const delta = clamped - this._targetTilt;
    this._targetTilt = clamped;
    // Sudden tilt injects a small slosh ripple
    if (Math.abs(delta) > 0.01) {
      this._splashEnergy = Math.min(28, this._splashEnergy + Math.abs(delta) * 16);
    }
  }

  _ensureMask() {
    const host = this._host || this._getScene()?.app?.host;
    const { width, height } = this;
    // A null result means unsupported only for this host and size.
    if (host === this._maskHost && width === this._maskWidth && height === this._maskHeight) return this._mask;
    this._disposeMask();
    if (!host) return null;
    const mask = this._createMaskFn(host, width, height);
    if (mask !== null && (typeof mask?.apply !== 'function' || typeof mask?.dispose !== 'function')) {
      throw new TypeError('Expected a mask with apply and dispose, or null');
    }
    this._maskHost = host;
    this._maskWidth = width;
    this._maskHeight = height;
    this._mask = mask;
    return mask;
  }

  _disposeMask() {
    const mask = this._mask;
    this._mask = null;
    this._maskHost = null;
    mask?.dispose();
  }

  _update(dtMs) {
    if (dtMs > 0) {
      const dt = Math.min(dtMs, 64) * 0.001;
      this._phase += dtMs * this.waveSpeed;

      // Smooth fill easing
      const fillDiff = this._targetFill - this._fill;
      if (Math.abs(fillDiff) > 0.0005) {
        this._fill += fillDiff * Math.min(1, dt * 7.5);
      } else {
        this._fill = this._targetFill;
      }

      // Damped harmonic splash oscillation
      const splashK = 95;
      const splashDamp = 4.6;
      const splashAcc = -splashK * this._splashOffset - splashDamp * this._splashVel;
      this._splashVel += splashAcc * dt;
      this._splashOffset += this._splashVel * dt;
      this._splashEnergy *= Math.exp(-3.2 * dt);
      if (this._splashEnergy < 0.02) this._splashEnergy = 0;
      if (Math.abs(this._splashOffset) < 0.02 && Math.abs(this._splashVel) < 0.05) {
        this._splashOffset = 0;
        this._splashVel = 0;
      }

      // Damped spring tilt slosh
      const tiltK = 65;
      const tiltDamp = 7.2;
      const tiltAcc = tiltK * (this._targetTilt - this._tilt) - tiltDamp * this._tiltVel;
      this._tiltVel += tiltAcc * dt;
      this._tilt += this._tiltVel * dt;
      if (Math.abs(this._targetTilt - this._tilt) < 0.0005 && Math.abs(this._tiltVel) < 0.001) {
        this._tilt = this._targetTilt;
        this._tiltVel = 0;
      }

      // Advance rising micro-bubbles inside the liquid (zero-GC)
      const boost = 1 + this._splashEnergy * 0.09;
      for (let i = 0; i < this._bubbles.length; i++) {
        const b = this._bubbles[i];
        b.yNorm -= b.speed * boost * dt;
        b.wobblePhase += dt * 3.4;
        if (b.yNorm < 0) {
          b.yNorm += 1;
        }
      }
    }
    super._update(dtMs);
  }

  _waveY(baseY, xNorm, layerWeight, w) {
    const ph = this._phase;
    const amp = (this.waveAmplitude + this._splashEnergy * 0.55) * layerWeight;
    const w1 = Math.sin(xNorm * Math.PI * 2 + ph * 1.4);
    const w2 = Math.sin(xNorm * Math.PI * 3.7 - ph * 2.1) * 0.45;
    const w3 = Math.sin(xNorm * Math.PI * 6.3 + ph * 3.3) * (0.18 + Math.min(0.45, this._splashEnergy * 0.025));
    const tiltSlope = (xNorm - 0.5) * w * Math.sin(this._tilt) * 0.85;
    return baseY + (w1 + w2 + w3) * amp + this._splashOffset * layerWeight * 0.35 + tiltSlope;
  }

  _traceLiquid(ctx, w, h, topEdge, layerWeight) {
    ctx.beginPath();
    for (let s = 0; s <= this.segments; s++) {
      const xn = s / this.segments;
      const py = this._waveY(topEdge, xn, layerWeight, w);
      if (s === 0) ctx.moveTo(0, py);
      else ctx.lineTo(xn * w, py);
    }
    ctx.lineTo(w, h + 16);
    ctx.lineTo(0, h + 16);
    ctx.closePath();
  }

  _drawLiquidLayers(ctx, w, h) {
    if (this._fill <= 0.002 || this.layers.length === 0) return;

    const liquidHeight = h * this._fill;
    const topBaseY = h - liquidHeight;

    let totalRatio = 0;
    for (let i = 0; i < this.layers.length; i++) {
      totalRatio += Math.max(0.01, Number(this.layers[i].ratio) || 1);
    }

    // Draw top-to-bottom so each lower layer overwrites below its own wave with zero seam gaps
    let topEdge = topBaseY;
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const layer = this.layers[i];
      const layerRatio = Math.max(0.01, Number(layer.ratio) || 1) / totalRatio;
      const layerHeight = liquidHeight * layerRatio;
      const layerWeight = i === this.layers.length - 1 ? 1.0 : Math.max(0.28, (layer.waveScale !== undefined ? layer.waveScale : 0.45));

      this._traceLiquid(ctx, w, h, topEdge, layerWeight);

      const bottomColor = layer.color || '#c48f65';
      const topColor = layer.colorTop || bottomColor;
      if (topColor !== bottomColor && typeof ctx.createLinearGradient === 'function') {
        const grad = ctx.createLinearGradient(0, topEdge - 10, 0, Math.min(h, topEdge + layerHeight + 24));
        grad.addColorStop(0, topColor);
        grad.addColorStop(1, bottomColor);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = bottomColor;
      }
      ctx.fill();

      // Subtle 3D meniscus band + glossy dual-pass surface highlight on top-most layer
      if (i === this.layers.length - 1) {
        const segs = this.segments;
        const menDepth = this.meniscusDepth;
        if (menDepth > 0) {
          ctx.beginPath();
          for (let s = 0; s <= segs; s++) {
            const xn = s / segs;
            const px = xn * w;
            const py = this._waveY(topEdge, xn, layerWeight, w);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          for (let s = segs; s >= 0; s--) {
            const xn = s / segs;
            const px = xn * w;
            const py = this._waveY(topEdge, xn, layerWeight, w) + Math.sin(xn * Math.PI) * menDepth;
            ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = layer.foam ? 'rgba(255, 255, 255, 0.48)' : 'rgba(255, 255, 255, 0.28)';
          ctx.fill();
        }

        // Wide soft specular sheen
        ctx.beginPath();
        for (let s = 0; s <= segs; s++) {
          const xn = s / segs;
          const px = xn * w;
          const py = this._waveY(topEdge, xn, layerWeight, w) + 2;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = layer.foam ? 10 : 7;
        ctx.strokeStyle = layer.foam ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.28)';
        ctx.stroke();

        // Crisp hot highlight core
        ctx.lineWidth = layer.foam ? 3.5 : 2.2;
        ctx.strokeStyle = layer.foam ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      }

      topEdge += layerHeight;
    }

    // Internal rising glossy micro-bubbles for tactile life
    if (this._bubbles.length > 0 && liquidHeight > 20) {
      const baseAlpha = ctx.globalAlpha ?? 1;
      for (let i = 0; i < this._bubbles.length; i++) {
        const b = this._bubbles[i];
        const bx = (b.xNorm + Math.sin(b.wobblePhase) * 0.018) * w;
        const by = topBaseY + 14 + b.yNorm * Math.max(4, liquidHeight - 24);
        ctx.globalAlpha = baseAlpha * b.alpha;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = baseAlpha;
    }

    // Cylindrical 3D volume shading (darker curved sides + luminous center + bottom bounce)
    if (this.volumeShade && typeof ctx.createLinearGradient === 'function') {
      // Both gradients follow the same tilted wave as the top layer.
      this._traceLiquid(ctx, w, h, topBaseY, 1);
      const hGrad = ctx.createLinearGradient(0, 0, w, 0);
      hGrad.addColorStop(0, 'rgba(15, 8, 4, 0.42)');
      hGrad.addColorStop(0.18, 'rgba(15, 8, 4, 0.08)');
      hGrad.addColorStop(0.42, 'rgba(255, 250, 235, 0.22)');
      hGrad.addColorStop(0.68, 'rgba(255, 250, 235, 0.04)');
      hGrad.addColorStop(0.88, 'rgba(15, 8, 4, 0.16)');
      hGrad.addColorStop(1, 'rgba(15, 8, 4, 0.48)');
      ctx.fillStyle = hGrad;
      ctx.fill();

      // Warm translucent subsurface bounce at lower mid-section
      const vGrad = ctx.createLinearGradient(0, topBaseY, 0, h);
      vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      vGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      vGrad.addColorStop(1, 'rgba(12, 6, 3, 0.32)');
      ctx.fillStyle = vGrad;
      ctx.fill();
    }
  }

  _drawSelf(ctx) {
    const w = this.width;
    const h = this.height;
    const ox = -w * this.anchor[0];
    const oy = -h * this.anchor[1];

    const mask = this._ensureMask();
    if (mask && typeof ctx.drawImage === 'function') {
      const maskedCanvas = mask.apply(this._boundDrawContent, this._boundDrawMask, 'destination-in');
      ctx.drawImage(maskedCanvas, ox, oy, w, h);
    } else {
      // Safe fallback when host lacks createOffscreenCanvas (never uses ctx.clip())
      ctx.save();
      try {
        ctx.translate(ox, oy);
        this._drawLiquidLayers(ctx, w, h);
      } finally {
        ctx.restore();
      }
    }
  }

  destroy(ownerScene = null) {
    this._host = null;
    try {
      this._disposeMask();
    } finally {
      super.destroy(ownerScene);
    }
  }
}
