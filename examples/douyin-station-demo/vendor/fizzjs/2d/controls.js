// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawRoundedRectPath } from './draw-utils.js';
import { Node2D } from './node.js';

export class VirtualJoystick2D extends Node2D {
  constructor(props = {}) {
    const r = props.radius || 72;
    super({
      width: r * 2,
      height: r * 2,
      anchor: 'center',
      interactive: true,
      hitPadding: props.hitPadding !== undefined ? props.hitPadding : 24,
      ...props,
    });
    this.radius = r;
    this.knobRadius = props.knobRadius || Math.round(r * 0.42);
    this.deadZone = props.deadZone !== undefined ? props.deadZone : 0.12;
    this.baseFill = props.baseFill || 'rgba(15, 23, 42, 0.48)';
    this.baseStroke = props.baseStroke || 'rgba(255, 255, 255, 0.28)';
    this.knobFill = props.knobFill || 'rgba(255, 255, 255, 0.85)';
    this.knobX = 0;
    this.knobY = 0;
    this.vectorX = 0;
    this.vectorY = 0;
    this.active = false;
    this._dragLocalX = 0;
    this._dragLocalY = 0;
    this._onChange = typeof props.onChange === 'function' ? props.onChange : null;

    this.onPointerDown((e) => {
      this.active = true;
      this._dragLocalX = e.localX;
      this._dragLocalY = e.localY;
      this._updateKnob(e.localX, e.localY);
    });

    this.onDrag((e) => {
      if (!this.active) return;
      const sx = this.scaleX || 1;
      const sy = this.scaleY || 1;
      this._dragLocalX += e.dx / sx;
      this._dragLocalY += e.dy / sy;
      this._updateKnob(this._dragLocalX, this._dragLocalY);
    });

    this.onPointerUp(() => {
      this.active = false;
      this.knobX = 0;
      this.knobY = 0;
      this.vectorX = 0;
      this.vectorY = 0;
      this._emit();
    });
  }

  onChange(fn) {
    this._onChange = typeof fn === 'function' ? fn : null;
    return this;
  }

  _updateKnob(lx, ly) {
    const cx = -this._width * this._anchor[0] + this._width * 0.5;
    const cy = -this._height * this._anchor[1] + this._height * 0.5;
    const dx = lx - cx;
    const dy = ly - cy;
    const dist = Math.hypot(dx, dy);
    const maxR = Math.max(1, this.radius - this.knobRadius * 0.4);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? dx / dist : 0;
    const ny = dist > 0 ? dy / dist : 0;

    this.knobX = nx * clamped;
    this.knobY = ny * clamped;
    const rawStrength = clamped / maxR;
    if (rawStrength < this.deadZone) {
      this.vectorX = 0;
      this.vectorY = 0;
    } else {
      const scaled = (rawStrength - this.deadZone) / Math.max(0.001, 1 - this.deadZone);
      this.vectorX = nx * scaled;
      this.vectorY = ny * scaled;
    }
    this._emit();
  }

  _emit() {
    if (!this._onChange) return;
    this._onChange({
      x: this.vectorX,
      y: this.vectorY,
      angle: Math.atan2(this.vectorY, this.vectorX),
      strength: Math.hypot(this.vectorX, this.vectorY),
      active: this.active,
    });
  }

  _drawSelf(ctx) {
    const cx = -this._width * this._anchor[0] + this._width * 0.5;
    const cy = -this._height * this._anchor[1] + this._height * 0.5;

    ctx.beginPath();
    ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.baseFill;
    ctx.fill();
    if (this.baseStroke) {
      ctx.strokeStyle = this.baseStroke;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx + this.knobX, cy + this.knobY, this.knobRadius, 0, Math.PI * 2);
    ctx.fillStyle = this.knobFill;
    ctx.fill();
  }
}

export class DPad2D extends Node2D {
  constructor(props = {}) {
    const size = props.size || 180;
    super({
      width: size,
      height: size,
      anchor: 'center',
      interactive: true,
      hitPadding: props.hitPadding !== undefined ? props.hitPadding : 12,
      ...props,
    });
    this.size = size;
    this.fill = props.fill || 'rgba(15, 23, 42, 0.72)';
    this.activeFill = props.activeFill || '#f97316';
    this.stroke = props.stroke || 'rgba(255, 255, 255, 0.25)';
    this.direction = null;
    this._onDirection = typeof props.onDirection === 'function' ? props.onDirection : null;

    this.onPointerDown((e) => this._pickDir(e.localX, e.localY));
    this.onDrag((e) => {
      const g = this.getGlobalPosition();
      const sx = this.scaleX || 1;
      const sy = this.scaleY || 1;
      this._pickDir((e.x - g.x) / sx, (e.y - g.y) / sy);
    });
    this.onPointerUp(() => {
      if (this.direction !== null) {
        this.direction = null;
        if (this._onDirection) this._onDirection(null);
      }
    });
  }

  onDirection(fn) {
    this._onDirection = typeof fn === 'function' ? fn : null;
    return this;
  }

  _pickDir(lx, ly) {
    const cx = -this._width * this._anchor[0] + this._width * 0.5;
    const cy = -this._height * this._anchor[1] + this._height * 0.5;
    const dx = lx - cx;
    const dy = ly - cy;
    let next = null;
    if (Math.hypot(dx, dy) > this.size * 0.1) {
      next = Math.abs(dx) >= Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
    }
    if (next !== this.direction) {
      this.direction = next;
      if (this._onDirection) this._onDirection(next);
    }
  }

  _drawSelf(ctx) {
    const s = this.size;
    const ox = -this._width * this._anchor[0];
    const oy = -this._height * this._anchor[1];
    const arm = s * 0.34;
    const pad = (s - arm) * 0.5;

    const btns = [
      { dir: 'up', x: ox + pad, y: oy, w: arm, h: pad },
      { dir: 'down', x: ox + pad, y: oy + pad + arm, w: arm, h: pad },
      { dir: 'left', x: ox, y: oy + pad, w: pad, h: arm },
      { dir: 'right', x: ox + pad + arm, y: oy + pad, w: pad, h: arm },
    ];

    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 10);
      ctx.fillStyle = this.direction === b.dir ? this.activeFill : this.fill;
      ctx.fill();
      if (this.stroke) {
        ctx.strokeStyle = this.stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    drawRoundedRectPath(ctx, ox + pad, oy + pad, arm, arm, 6);
    ctx.fillStyle = this.fill;
    ctx.fill();
  }
}
