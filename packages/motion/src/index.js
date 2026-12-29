// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

function finite(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

export class SpringHandle {
  constructor(item) {
    this._item = item;
  }

  onComplete(fn) {
    if (typeof fn === 'function') {
      this._item.callbacks.push(fn);
    }
    return this;
  }

  cancel() {
    this._item.cancelled = true;
    this._item.target = null;
    this._item.callbacks.length = 0;
  }

  get active() {
    return !this._item.cancelled && !this._item.done && !this._item.target?.destroyed;
  }
}

export class SpringManager {
  constructor() {
    this._items = [];
    this._generation = 0;
  }

  to(target, props, options = {}) {
    if (!target || !props) return new SpringHandle({ cancelled: true, done: true, callbacks: [] });
    const stiffness = Math.max(1, finite(options.stiffness, 240));
    const damping = Math.max(0.1, finite(options.damping, 18));
    const mass = Math.max(0.1, finite(options.mass, 1));
    const epsilon = Math.max(1e-4, finite(options.epsilon, 0.05));

    const rawKeys = Object.keys(props);
    const keys = [];
    const channels = Object.create(null);
    for (let i = 0; i < rawKeys.length; i++) {
      const k = rawKeys[i];
      const goal = Number(props[k]);
      if (!Number.isFinite(goal)) continue;
      keys.push(k);
      const initVal = typeof target[k] === 'number' && Number.isFinite(target[k]) ? target[k] : 0;
      const initVel = options.velocity && Number.isFinite(options.velocity[k]) ? options.velocity[k] : 0;
      channels[k] = { value: initVal, target: goal, velocity: initVel };
    }
    if (keys.length === 0) return new SpringHandle({ cancelled: true, done: true, callbacks: [] });

    const item = {
      target,
      keys,
      channels,
      stiffness,
      damping,
      mass,
      epsilon,
      callbacks: typeof options.onComplete === 'function' ? [options.onComplete] : [],
      cancelled: false,
      done: false,
    };
    this._items.push(item);
    return new SpringHandle(item);
  }

  springTo(target, props, options = {}) {
    return this.to(target, props, options);
  }

  killOf(target) {
    for (let i = 0; i < this._items.length; i++) {
      const it = this._items[i];
      if (it.target === target) {
        it.cancelled = true;
        it.target = null;
        it.callbacks.length = 0;
      }
    }
  }

  clear() {
    this._generation += 1;
    for (let i = 0; i < this._items.length; i++) {
      const it = this._items[i];
      it.cancelled = true;
      it.target = null;
      it.callbacks.length = 0;
    }
    this._items.length = 0;
  }

  get count() {
    let n = 0;
    for (let i = 0; i < this._items.length; i++) {
      const it = this._items[i];
      if (!it.cancelled && !it.done && !it.target?.destroyed) n += 1;
    }
    return n;
  }

  update(dtMs) {
    if (this._items.length === 0 || !Number.isFinite(dtMs) || dtMs <= 0) return;
    const gen = this._generation;
    const dt = Math.min(dtMs, 100) * 0.001;

    const snapshotLen = this._items.length;
    for (let i = 0; i < snapshotLen; i++) {
      if (this._generation !== gen) return;
      const item = this._items[i];
      if (!item || item.cancelled || item.done || !item.target || item.target.destroyed) {
        if (item) {
          item.cancelled = true;
          item.target = null;
          item.callbacks.length = 0;
        }
        continue;
      }

      // Exact closed-form analytical damped harmonic oscillator (unconditionally stable for all positive k, c, m)
      const w0 = Math.sqrt(item.stiffness / item.mass);
      const zeta = item.damping / (2 * Math.sqrt(item.stiffness * item.mass));

      let settled = true;
      for (let k = 0; k < item.keys.length; k++) {
        const key = item.keys[k];
        const ch = item.channels[key];
        const x0 = ch.value - ch.target;
        const v0 = ch.velocity;
        let xNext;
        let vNext;

        if (zeta < 1 - 1e-6) {
          const wd = w0 * Math.sqrt(1 - zeta * zeta);
          const decay = Math.exp(-zeta * w0 * dt);
          const cos = Math.cos(wd * dt);
          const sin = Math.sin(wd * dt);
          const b = (v0 + zeta * w0 * x0) / wd;
          xNext = decay * (x0 * cos + b * sin);
          vNext = decay * ((b * wd - x0 * zeta * w0) * cos - (x0 * wd + b * zeta * w0) * sin);
        } else if (zeta > 1 + 1e-6) {
          const root = Math.sqrt(zeta * zeta - 1);
          const r1 = -w0 * (zeta - root);
          const r2 = -w0 * (zeta + root);
          const c1 = (v0 - r2 * x0) / (r1 - r2);
          const c2 = x0 - c1;
          const e1 = Math.exp(r1 * dt);
          const e2 = Math.exp(r2 * dt);
          xNext = c1 * e1 + c2 * e2;
          vNext = c1 * r1 * e1 + c2 * r2 * e2;
        } else {
          const decay = Math.exp(-w0 * dt);
          const b = v0 + w0 * x0;
          xNext = decay * (x0 + b * dt);
          vNext = decay * (b - w0 * (x0 + b * dt));
        }

        ch.value = ch.target + xNext;
        ch.velocity = vNext;

        if (Math.abs(xNext) <= item.epsilon && Math.abs(vNext) <= item.epsilon * 2) {
          ch.value = ch.target;
          ch.velocity = 0;
        } else {
          settled = false;
        }
        if (item.cancelled || item.target?.destroyed) break;
        item.target[key] = ch.value;
      }

      if (item.cancelled || item.target?.destroyed) {
        item.cancelled = true;
        continue;
      }
      if (settled) {
        item.done = true;
        item.target = null;
        const cbs = item.callbacks.splice(0, item.callbacks.length);
        for (let c = 0; c < cbs.length && !item.cancelled && this._generation === gen; c++) {
          cbs[c]();
        }
      }
    }

    if (this._generation !== gen) return;
    let writeIdx = 0;
    for (let i = 0; i < this._items.length; i++) {
      const it = this._items[i];
      if (!it.cancelled && !it.done) {
        this._items[writeIdx++] = it;
      } else {
        it.target = null;
        it.callbacks.length = 0;
      }
    }
    this._items.length = writeIdx;
  }

  dispose() {
    this.clear();
  }
}

export function createSpringManager() {
  return new SpringManager();
}

export function squashStretch(node, springs, options = {}) {
  if (!node || !springs) return null;
  const scaleX = options.scaleX !== undefined ? options.scaleX : 1.2;
  const scaleY = options.scaleY !== undefined ? options.scaleY : 0.82;
  const restX = options.restScaleX !== undefined ? options.restScaleX : 1;
  const restY = options.restScaleY !== undefined ? options.restScaleY : 1;
  springs.killOf(node);
  node.scaleX = scaleX;
  node.scaleY = scaleY;
  return springs.to(
    node,
    { scaleX: restX, scaleY: restY },
    {
      stiffness: options.stiffness !== undefined ? options.stiffness : 320,
      damping: options.damping !== undefined ? options.damping : 14,
      onComplete: options.onComplete,
    },
  );
}

export function createMicroMotion(target, options = {}) {
  const mode = options.mode || 'breathe'; // 'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'
  const speed = finite(options.speed, mode === 'blink' ? 0.0005 : 0.004);
  const amplitude = finite(options.amplitude, mode === 'bob' ? 6 : mode === 'wobble' || mode === 'tailWag' ? 0.12 : 0.04);
  const baseScaleX = finite(options.baseScaleX, finite(target?.scaleX, 1));
  const baseScaleY = finite(options.baseScaleY, finite(target?.scaleY, 1));
  const baseY = finite(options.baseY, finite(target?.y, 0));
  const baseRotation = finite(options.baseRotation, finite(target?.rotation, 0));
  const initialPhase = finite(options.phase, 0);
  let phase = initialPhase;
  let active = true;

  return {
    get phase() { return phase; },
    get active() { return active; },
    update(dtMs) {
      if (!active || !target || target.destroyed || !Number.isFinite(dtMs) || dtMs <= 0) return;
      phase += dtMs * speed;
      const wave = Math.sin(phase);
      if (mode === 'breathe') {
        target.scaleX = baseScaleX + wave * amplitude * 0.5;
        target.scaleY = baseScaleY - wave * amplitude;
      } else if (mode === 'bob') {
        target.y = baseY + wave * amplitude;
      } else if (mode === 'wobble' || mode === 'tailWag') {
        target.rotation = baseRotation + wave * amplitude;
      } else if (mode === 'blink') {
        const cycle = phase % 1;
        target.scaleY = cycle > 0.94 ? baseScaleY * 0.12 : baseScaleY;
      }
    },
    reset() {
      if (!target) return;
      phase = initialPhase;
      if (mode === 'breathe' || mode === 'blink') {
        if (mode === 'breathe') target.scaleX = baseScaleX;
        target.scaleY = baseScaleY;
      } else if (mode === 'bob') {
        target.y = baseY;
      } else if (mode === 'wobble' || mode === 'tailWag') {
        target.rotation = baseRotation;
      }
    },
    dispose() {
      active = false;
      this.reset();
    },
  };
}

export class SpriteAnimator {
  constructor(clips = {}) {
    this.clips = clips;
    this.currentClip = null;
    this.frameIndex = 0;
    this._elapsedMs = 0;
    this._loop = true;
    this._playing = false;
    this._onComplete = null;
  }

  play(name, options = {}) {
    const clip = this.clips[name];
    if (!clip || !Array.isArray(clip.frames) || clip.frames.length === 0) return false;
    this.currentClip = name;
    this.frameIndex = 0;
    this._elapsedMs = 0;
    this._loop = options.loop !== undefined ? Boolean(options.loop) : (clip.loop !== false);
    this._playing = true;
    this._onComplete = typeof options.onComplete === 'function' ? options.onComplete : null;
    return true;
  }

  stop() {
    this._playing = false;
    this._onComplete = null;
  }

  get currentFrame() {
    const clip = this.currentClip !== null ? this.clips[this.currentClip] : null;
    return clip && clip.frames ? clip.frames[this.frameIndex] : null;
  }

  get isPlaying() {
    return this._playing;
  }

  update(dtMs) {
    if (!this._playing || !Number.isFinite(dtMs) || dtMs <= 0) return this.currentFrame;
    const clip = this.clips[this.currentClip];
    if (!clip || clip.frames.length === 0) return null;
    const fps = Math.max(1, finite(clip.fps, 12) || 12);
    const count = clip.frames.length;
    // Skip whole cycles in constant time, retaining the partial frame.
    const elapsed = this._elapsedMs + dtMs;
    // Work in thousandths of a frame to keep exact loops at fractional frame durations.
    const cycle = 1000 * count;
    let time = elapsed * fps;
    if (this._loop) {
      time = Number.isFinite(time) ? time % cycle : (elapsed % (cycle / fps)) * fps;
    }
    const frames = Math.floor((time + 1e-8) / 1000);
    const next = this.frameIndex + frames;
    if (!this._loop && next >= count) {
      this.frameIndex = count - 1;
      const callback = this._onComplete;
      this.stop();
      if (callback) callback(this.currentClip);
    } else {
      this._elapsedMs = Math.max(0, (time - frames * 1000) / fps);
      this.frameIndex = next % count;
    }
    return this.currentFrame;
  }

  dispose() {
    this.stop();
    this.currentClip = null;
  }
}

// Layered cosmetic/reskin slot container (extends Node2D)
export class Paperdoll2D extends Node2D {
  constructor(props = {}) {
    super(props);
    this._slotOrder = Array.isArray(props.slots) ? props.slots.slice() : [];
    this._slotNodes = new Map();
    for (let i = 0; i < this._slotOrder.length; i++) {
      this._slotNodes.set(this._slotOrder[i], null);
    }
  }

  /** @param {Node2D | null} node */
  setSlot(name, node, { destroyPrevious = false } = {}) {
    if (this.destroyed || node?.destroyed) throw new Error('Cannot assign a destroyed slot or node');
    if (node) {
      if (this.getSlot(name) === node) return this;
      const source = node.parent;
      // A rejected transfer must preserve both slots, including the old visual.
      if (source !== this) this.add(node);
      if (node.parent !== this) return this;
      if (source !== this && source instanceof Paperdoll2D) source._forget(node);
      this._forget(node, name);
      if (!this._slotOrder.includes(name)) this._slotOrder.push(name);
      node.zIndex = this._slotOrder.indexOf(name);
    }
    // Transferring the incoming visual can run pointer cancellation callbacks.
    const prev = this.getSlot(name);
    if (prev === node) return this;
    if (node) this._slotNodes.set(name, node);
    else this._slotNodes.delete(name);
    if (destroyPrevious) prev?.destroy();
    else prev?.remove();
    return this;
  }

  _forget(node, name) {
    for (const [otherName, otherNode] of this._slotNodes) {
      if (otherName !== name && otherNode === node) this._slotNodes.set(otherName, null);
    }
  }

  getSlot(name) {
    const node = this._slotNodes.get(name);
    return node && node.parent === this ? node : null;
  }

  clearSlot(name, options) {
    return this.setSlot(name, null, options);
  }

  destroy(ownerScene = null) {
    this._slotNodes.clear();
    super.destroy(ownerScene);
  }
}
