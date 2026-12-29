// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { drawRoundedRectPath } from '../2d/draw-utils.js';
import { Node2D } from '../2d/node.js';

function centerOf(n) {
  return [-n._width * n._anchor[0] + n._width * 0.5, -n._height * n._anchor[1] + n._height * 0.5];
}

// Drag points are already in the target's world or HUD layer.
function localPoint(node, point) {
  const p = node.parent ? localPoint(node.parent, point) : point;
  return node.parentToLocal(p.x, p.y);
}

export class VirtualJoystick2D extends Node2D {
  constructor(p = {}) {
    const r = p.radius || 72;
    super({ width: r * 2, height: r * 2, anchor: 'center', interactive: true, hitPadding: p.hitPadding ?? 24, ...p });
    this.radius = r;
    this.knobRadius = p.knobRadius || Math.round(r * 0.42);
    this.deadZone = p.deadZone ?? 0.12;
    this.baseFill = p.baseFill || 'rgba(15, 23, 42, 0.48)';
    this.baseStroke = p.baseStroke !== undefined ? p.baseStroke : 'rgba(255, 255, 255, 0.28)';
    this.knobFill = p.knobFill || 'rgba(255, 255, 255, 0.85)';
    this.knobX = this.knobY = this.vectorX = this.vectorY = 0;
    this.active = false;
    this._activePointerId = null;
    this._onChange = typeof p.onChange === 'function' ? p.onChange : null;

    this.onPointerDown((e) => {
      if (this.active && this._activePointerId !== null) return;
      this.active = true;
      this._activePointerId = e.pointerId !== undefined ? e.pointerId : 0;
      this._updateKnob(e.localX, e.localY);
    });
    this.onDrag((e) => {
      if (!this.active) return;
      const pid = e.pointerId !== undefined ? e.pointerId : 0;
      if (this._activePointerId !== null && pid !== this._activePointerId) return;
      const point = localPoint(this, e);
      this._updateKnob(point.x, point.y);
    });
    this.onPointerUp((e) => {
      const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
      if (this._activePointerId !== null && pid !== this._activePointerId) return;
      this.active = false;
      this._activePointerId = null;
      this.knobX = this.knobY = this.vectorX = this.vectorY = 0;
      this._emit();
    });
  }

  onChange(fn) {
    this._onChange = typeof fn === 'function' ? fn : null;
    return this;
  }

  _updateKnob(lx, ly) {
    const [cx, cy] = centerOf(this);
    const dx = lx - cx;
    const dy = ly - cy;
    const dist = Math.hypot(dx, dy);
    const maxR = Math.max(1, this.radius - this.knobRadius * 0.4);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? dx / dist : 0;
    const ny = dist > 0 ? dy / dist : 0;
    this.knobX = nx * clamped;
    this.knobY = ny * clamped;
    const raw = clamped / maxR;
    if (raw < this.deadZone) {
      this.vectorX = this.vectorY = 0;
    } else {
      const s = (raw - this.deadZone) / Math.max(0.001, 1 - this.deadZone);
      this.vectorX = nx * s;
      this.vectorY = ny * s;
    }
    this._emit();
  }

  _emit() {
    if (this._onChange) {
      this._onChange({
        x: this.vectorX,
        y: this.vectorY,
        angle: Math.atan2(this.vectorY, this.vectorX),
        strength: Math.hypot(this.vectorX, this.vectorY),
        active: this.active,
      });
    }
  }

  _drawSelf(ctx) {
    const [cx, cy] = centerOf(this);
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
  constructor(p = {}) {
    const size = p.size || 180;
    super({ width: size, height: size, anchor: 'center', interactive: true, hitPadding: p.hitPadding ?? 12, ...p });
    this.size = size;
    this.fill = p.fill || 'rgba(15, 23, 42, 0.72)';
    this.activeFill = p.activeFill || '#f97316';
    this.stroke = p.stroke !== undefined ? p.stroke : 'rgba(255, 255, 255, 0.25)';
    this.direction = null;
    this._activePointerId = null;
    this._onDirection = typeof p.onDirection === 'function' ? p.onDirection : null;

    this.onPointerDown((e) => {
      if (this._activePointerId !== null) return;
      this._activePointerId = e.pointerId !== undefined ? e.pointerId : 0;
      this._pickDir(e.localX, e.localY);
    });
    this.onDrag((e) => {
      const pid = e.pointerId !== undefined ? e.pointerId : 0;
      if (this._activePointerId !== null && pid !== this._activePointerId) return;
      const point = localPoint(this, e);
      this._pickDir(point.x, point.y);
    });
    this.onPointerUp((e) => {
      const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
      if (this._activePointerId !== null && pid !== this._activePointerId) return;
      this._activePointerId = null;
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
    const [cx, cy] = centerOf(this);
    const dx = lx - cx;
    const dy = ly - cy;
    const next = Math.hypot(dx, dy) <= this.size * 0.1
      ? null
      : Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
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
      ['up', ox + pad, oy, arm, pad],
      ['down', ox + pad, oy + pad + arm, arm, pad],
      ['left', ox, oy + pad, pad, arm],
      ['right', ox + pad + arm, oy + pad, pad, arm],
    ];
    for (let i = 0; i < 4; i++) {
      const [dir, x, y, w, h] = btns[i];
      drawRoundedRectPath(ctx, x, y, w, h, 10);
      ctx.fillStyle = this.direction === dir ? this.activeFill : this.fill;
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
