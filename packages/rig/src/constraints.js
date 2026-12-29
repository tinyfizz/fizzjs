// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createRng } from 'fizzjs/core';
import { controllerOwners } from './bone.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Keep the incoming transform separate from this controller's output. A caller
// may drive any channel between frames, so only undo values we still own.
class TransformOffset {
  restore() {
    const node = this.node;
    if (!node) return;
    if (node.x === this.outX) node.x = this.x;
    if (node.y === this.outY) node.y = this.y;
    if (node.rotation === this.outRotation) node.rotation = this.rotation;
    this.node = null;
  }

  apply(node, x, y, rotation) {
    this.restore();
    this.node = node;
    this.x = node.x;
    this.y = node.y;
    this.rotation = node.rotation;
    this.outX = node.x = this.x + x;
    this.outY = node.y = this.y + y;
    this.outRotation = node.rotation = this.rotation + rotation;
  }
}

/**
 * Secondary spring follow-through constraint for lively cartoon accessories & appendages
 * (wagging tails, bouncing head oranges, dangling gold chains, floppy ears).
 * Applies damped spring inertia relative to a bone's rest pose or driven target values.
 */
export class SpringFollow {
  constructor(target, options = {}) {
    this.target = target || null;
    this._offset = new TransformOffset();
    this.stiffness = Number.isFinite(options.stiffness) ? options.stiffness : 220;
    this.damping = Number.isFinite(options.damping) ? options.damping : 16;
    this.gravity = Number.isFinite(options.gravity) ? options.gravity : 0;
    this.maxOffset = Number.isFinite(options.maxOffset) ? options.maxOffset : 64;
    this.maxRotation = Number.isFinite(options.maxRotation) ? options.maxRotation : 0.75;
    this.active = true;

    this._ox = 0;
    this._oy = 0;
    this._orot = 0;
    this._vx = 0;
    this._vy = 0;
    this._vrot = 0;

    this._lastParentX = null;
    this._lastParentY = null;
    this.inertiaGain = Number.isFinite(options.inertiaGain) ? options.inertiaGain : 0.25;
  }

  /** Inject an instant velocity impulse (e.g. tossing Capi's orange or wagging Goldie's tail). */
  impulse(options = {}) {
    if (Number.isFinite(options.x)) this._vx += options.x;
    if (Number.isFinite(options.y)) this._vy += options.y;
    if (Number.isFinite(options.rotation)) this._vrot += options.rotation;
    return this;
  }

  reset() {
    const resetStack = controllerOwners.get(this);
    if (resetStack) resetStack(() => this._resetState());
    else {
      this._removeOffset();
      this._resetState();
    }
    return this;
  }

  _resetState() {
    this._ox = 0;
    this._oy = 0;
    this._orot = 0;
    this._vx = 0;
    this._vy = 0;
    this._vrot = 0;
    this._lastParentX = null;
    this._lastParentY = null;
  }

  update(dtMs) {
    if (!this.active || !this.target || this.target.destroyed) return;
    if (!Number.isFinite(dtMs) || dtMs <= 0) return;
    const dt = Math.min(0.05, dtMs / 1000);

    // Detect parent motion to automatically generate follow-through lag
    const parent = this.target.parent;
    if (parent && this.inertiaGain !== 0) {
      const px = parent.x || 0;
      const py = parent.y || 0;
      if (this._lastParentX !== null) {
        this._vx -= (px - this._lastParentX) * this.inertiaGain * 12;
        this._vy -= (py - this._lastParentY) * this.inertiaGain * 12;
      }
      this._lastParentX = px;
      this._lastParentY = py;
    }

    // Solve for midpoint velocity so large damping cannot amplify an impulse.
    const half = dt * 0.5;
    const spring = Math.max(0, this.stiffness) * half;
    const inverse = 1 / (1 + half * (Math.max(0, this.damping) + spring));
    const restoring = spring * inverse;
    const vx = this._vx * inverse - this._ox * restoring;
    const vy = (this._vy + this.gravity * half) * inverse - this._oy * restoring;
    const vrot = this._vrot * inverse - this._orot * restoring;
    this._vx = 2 * vx - this._vx;
    this._vy = 2 * vy - this._vy;
    this._vrot = 2 * vrot - this._vrot;

    this._ox = clamp(this._ox + vx * dt, -this.maxOffset, this.maxOffset);
    this._oy = clamp(this._oy + vy * dt, -this.maxOffset, this.maxOffset);
    this._orot = clamp(this._orot + vrot * dt, -this.maxRotation, this.maxRotation);

    this._applyOffset();
  }

  _removeOffset() {
    this._offset.restore();
  }

  _applyOffset() {
    if (this.target) this._offset.apply(this.target, this._ox, this._oy, this._orot);
  }

  dispose() {
    this._removeOffset();
    this.active = false;
    this.target = null;
  }
}

/**
 * Smooth gaze and head-tilt tracker (LookAt2D).
 * Gently rotates and shifts a head or pupil bone toward a world/local point (e.g. a milk tea cup or cursor).
 */
export class LookAt2D {
  constructor(target, options = {}) {
    this.target = target || null;
    this._offset = new TransformOffset();
    this.maxRotation = Number.isFinite(options.maxRotation) ? options.maxRotation : 0.12;
    this.maxOffsetX = Number.isFinite(options.maxOffsetX) ? options.maxOffsetX : 8;
    this.maxOffsetY = Number.isFinite(options.maxOffsetY) ? options.maxOffsetY : 5;
    this.range = Number.isFinite(options.range) && options.range > 0 ? options.range : 260;
    this.smoothSpeed = Number.isFinite(options.smoothSpeed) ? options.smoothSpeed : 7;
    this.originX = Number.isFinite(options.originX) ? options.originX : 0;
    this.originY = Number.isFinite(options.originY) ? options.originY : 0;
    this.active = true;

    this._hasTarget = false;
    this._tx = 0;
    this._ty = 0;
    this._normX = 0;
    this._normY = 0;
  }

  /** Point the gaze at coordinates (x, y) relative to origin. */
  setTarget(x, y) {
    this._tx = Number(x) || 0;
    this._ty = Number(y) || 0;
    this._hasTarget = true;
    return this;
  }

  /** Relax gaze smoothly back to neutral center. */
  clearTarget() {
    this._hasTarget = false;
    return this;
  }

  update(dtMs) {
    if (!this.active || !this.target || this.target.destroyed) return;
    const dt = Math.min(0.05, Math.max(0, (Number(dtMs) || 0) / 1000));
    if (dt === 0) return;

    const goalX = this._hasTarget ? clamp((this._tx - this.originX) / this.range, -1, 1) : 0;
    const goalY = this._hasTarget ? clamp((this._ty - this.originY) / this.range, -1, 1) : 0;
    const alpha = Math.min(1, dt * this.smoothSpeed);
    this._normX += (goalX - this._normX) * alpha;
    this._normY += (goalY - this._normY) * alpha;

    this._applyOffset();
  }

  _removeOffset() {
    this._offset.restore();
  }

  _applyOffset() {
    if (this.target) this._offset.apply(this.target, this._normX * this.maxOffsetX, this._normY * this.maxOffsetY, this._normX * this.maxRotation);
  }

  dispose() {
    this._removeOffset();
    this.active = false;
    this.target = null;
  }
}

/**
 * Natural randomized eye-blink controller.
 * Supports either scaling an eye Node2D vertically to 0.08 or toggling open/closed node visibility.
 */
export class BlinkController {
  constructor(options = {}) {
    this.eyeNode = options.eyeNode || null;
    this.openNode = options.openNode || null;
    this.closedNode = options.closedNode || null;
    this.minIntervalMs = Number.isFinite(options.minIntervalMs) ? options.minIntervalMs : 2200;
    this.maxIntervalMs = Number.isFinite(options.maxIntervalMs) ? options.maxIntervalMs : 4600;
    this.blinkDurationMs = Number.isFinite(options.blinkDurationMs) ? options.blinkDurationMs : 110;
    this.closedScaleY = Number.isFinite(options.closedScaleY) ? options.closedScaleY : 0.08;
    this.doubleBlinkChance = Number.isFinite(options.doubleBlinkChance) ? options.doubleBlinkChance : 0.18;
    this._rng = options.rng || createRng(0x51a7b11c);
    this.active = true;

    this._blinking = false;
    this._blinkElapsed = 0;
    this._queuedDouble = false;
    this._timerMs = this._nextInterval();
    this._applyState(false);
  }

  _nextInterval() {
    const r = typeof this._rng.next === 'function' ? this._rng.next() : Math.random();
    return this.minIntervalMs + r * Math.max(0, this.maxIntervalMs - this.minIntervalMs);
  }

  _removeOffset() {
    if (this._scaledEye && this._scaledEye.scaleY === this._closedY) {
      this._scaledEye.scaleY = this._openY;
    }
    this._scaledEye = null;
  }

  _applyOffset() {
    this._removeOffset();
    if (this._blinking && this.eyeNode && !this.eyeNode.destroyed) {
      this._scaledEye = this.eyeNode;
      this._openY = this.eyeNode.scaleY;
      this._closedY = this._openY * this.closedScaleY;
      this.eyeNode.scaleY = this._closedY;
    }
  }

  _applyState(closed) {
    this._applyOffset();
    if (this.openNode && !this.openNode.destroyed) {
      this.openNode.visible = !closed;
    }
    if (this.closedNode && !this.closedNode.destroyed) {
      this.closedNode.visible = closed;
    }
  }

  get isBlinking() {
    return this._blinking;
  }

  /** Force an immediate blink right now. */
  triggerBlink() {
    this._blinking = true;
    this._blinkElapsed = 0;
    this._applyState(true);
    return this;
  }

  update(dtMs) {
    if (!this.active) return;
    const dt = Math.max(0, Number(dtMs) || 0);
    if (dt === 0) return;

    if (this._blinking) {
      this._blinkElapsed += dt;
      if (this._blinkElapsed >= this.blinkDurationMs) {
        this._blinking = false;
        this._blinkElapsed = 0;
        this._applyState(false);
        if (this._queuedDouble) {
          this._queuedDouble = false;
          this._timerMs = 95;
        } else {
          this._timerMs = this._nextInterval();
        }
      } else {
        this._applyOffset();
      }
      return;
    }

    this._timerMs -= dt;
    if (this._timerMs <= 0) {
      const r = typeof this._rng.next === 'function' ? this._rng.next() : Math.random();
      this._queuedDouble = r < this.doubleBlinkChance;
      this.triggerBlink();
    }
  }

  dispose() {
    this._blinking = false;
    this._applyState(false);
    this.active = false;
    this.eyeNode = null;
    this.openNode = null;
    this.closedNode = null;
  }
}
