// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createRng } from '../core/rng.js';
import { Node2D } from '../2d/node.js';

const DEFAULT_COLORS = ['#fde047', '#34d399', '#fb923c', '#60a5fa', '#f472b6'];

export class ParticlePool extends Node2D {
  constructor(props = {}) {
    super(props);
    this._rng = props.rng || null;
    this._fallbackRng = null;

    const max = Math.max(16, props.max || 120);
    const maxTexts = Math.max(8, props.maxTexts || 24);
    this._particles = new Array(max);
    for (let i = 0; i < max; i++) {
      this._particles[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        gravity: 420,
        size: 8,
        color: '#ffffff',
        shape: 'circle',
        rot: 0,
        vrot: 0,
        life: 0,
        maxLife: 450,
      };
    }

    this._texts = new Array(maxTexts);
    for (let i = 0; i < maxTexts; i++) {
      this._texts[i] = {
        active: false,
        x: 0,
        y: 0,
        vy: -90,
        text: '',
        color: '#ffffff',
        stroke: '#0f172a',
        fontSize: 34,
        life: 0,
        maxLife: 700,
      };
    }
  }

  _rand() {
    if (this._rng) return this._rng.next();
    const scene = this._getScene();
    if (scene?.app?.rng) {
      this._rng = scene.app.rng.fork('juice');
      return this._rng.next();
    }
    if (!this._fallbackRng) this._fallbackRng = createRng(0x1337c0de);
    return this._fallbackRng.next();
  }

  burst(options) {
    const x = options.x || 0;
    const y = options.y || 0;
    const count = options.count || 12;
    const colors = Array.isArray(options.colors) && options.colors.length > 0 ? options.colors : DEFAULT_COLORS;
    const speed = options.speed || 260;
    const gravity = options.gravity !== undefined ? options.gravity : 480;
    const lifeMs = options.lifeMs || 480;
    const size = options.size || 8;

    let spawned = 0;
    for (let i = 0; i < this._particles.length && spawned < count; i++) {
      const p = this._particles[i];
      if (p.active) continue;
      const angle = (Math.PI * 2 * spawned) / count + (this._rand() - 0.5) * 0.45;
      const spd = speed * (0.55 + this._rand() * 0.65);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd - 60;
      p.gravity = gravity;
      p.size = size * (0.7 + this._rand() * 0.6);
      p.color = colors[spawned % colors.length];
      p.shape = options.shape || 'circle';
      p.rot = this._rand() * Math.PI * 2;
      p.vrot = options.shape === 'confetti' ? (this._rand() - 0.5) * 10 : 0;
      p.life = 0;
      p.maxLife = lifeMs * (0.8 + this._rand() * 0.4);
      spawned++;
    }
  }

  confetti(options = {}) {
    this.burst({
      x: options.x !== undefined ? options.x : 360,
      y: options.y !== undefined ? options.y : 420,
      count: options.count || 36,
      speed: options.speed || 380,
      gravity: options.gravity !== undefined ? options.gravity : 520,
      lifeMs: options.lifeMs || 1100,
      size: options.size || 10,
      shape: 'confetti',
      colors: options.colors,
    });
  }

  floatText(options) {
    for (let i = 0; i < this._texts.length; i++) {
      const t = this._texts[i];
      if (t.active) continue;
      t.active = true;
      t.x = options.x || 0;
      t.y = options.y || 0;
      t.vy = options.vy !== undefined ? options.vy : -110;
      t.text = String(options.text || '');
      t.color = options.color || '#fde047';
      t.stroke = options.stroke !== undefined ? options.stroke : '#0f172a';
      t.fontSize = options.fontSize || 34;
      t.life = 0;
      t.maxLife = options.durationMs || 680;
      return;
    }
  }

  clearEffects() {
    for (const particle of this._particles) particle.active = false;
    for (const label of this._texts) {
      label.active = false;
      label.text = '';
    }
  }

  get activeCount() {
    let n = 0;
    for (let i = 0; i < this._particles.length; i++) {
      if (this._particles[i].active) n++;
    }
    return n;
  }

  _update(dtMs) {
    const dt = dtMs * 0.001;
    const damp = Math.pow(0.94, dtMs / 16.67);

    for (let i = 0; i < this._particles.length; i++) {
      const p = this._particles[i];
      if (!p.active) continue;
      p.life += dtMs;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vrot) p.rot += p.vrot * dt;
    }

    for (let i = 0; i < this._texts.length; i++) {
      const t = this._texts[i];
      if (!t.active) continue;
      t.life += dtMs;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= damp;
    }

    super._update(dtMs);
  }

  _drawSelf(ctx) {
    const baseAlpha = ctx.globalAlpha !== undefined ? ctx.globalAlpha : 1;
    for (let i = 0; i < this._particles.length; i++) {
      const p = this._particles[i];
      if (!p.active) continue;
      const ratio = 1 - p.life / p.maxLife;
      const r = Math.max(0.5, p.size * ratio);
      ctx.globalAlpha = baseAlpha * ratio;
      ctx.fillStyle = p.color;
      if (p.shape === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < this._texts.length; i++) {
      const t = this._texts[i];
      if (!t.active) continue;
      const progress = t.life / t.maxLife;
      const alpha = progress < 0.7 ? 1 : (1 - progress) / 0.3;
      ctx.globalAlpha = baseAlpha * Math.max(0, alpha);
      ctx.font = `bold ${t.fontSize}px sans-serif`;
      if (t.stroke) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = t.stroke;
        ctx.strokeText(t.text, t.x, t.y);
      }
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = baseAlpha;
  }
}
