// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Ease } from './ease.js';

function cancel(item) {
  item.cancelled = true;
  item.target = null;
  item.callbacks.length = 0;
}

export class TweenHandle {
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
    cancel(this._item);
  }

  get active() {
    return !this._item.cancelled && !this._item.done && !this._item.target?.destroyed;
  }
}

export class TweenManager {
  constructor() {
    this._items = [];
    this._generation = 0;
  }

  to(target, props, durationMs = 200, ease = Ease.quadOut) {
    return this.fromTo(target, null, props, durationMs, ease);
  }

  fromTo(target, fromProps, toProps, durationMs = 200, ease = Ease.quadOut) {
    const keys = Object.keys(toProps);
    const from = {};
    if (Number.isFinite(durationMs)) {
      for (const key of keys) {
        const value = fromProps?.[key];
        from[key] = typeof value === 'number' ? value : (typeof target[key] === 'number' ? target[key] : 0);
        if (fromProps) target[key] = from[key];
      }
    }
    return this._add(target, keys, from, toProps, durationMs, ease);
  }

  delay(durationMs = 0) {
    return this._add(null, [], {}, {}, durationMs, Ease.linear);
  }

  killOf(target) {
    for (const item of this._items) {
      if (item.target === target) cancel(item);
    }
  }

  clear() {
    this._generation++;
    for (const item of this._items) cancel(item);
    this._items.length = 0;
  }

  get count() {
    let n = 0;
    for (const item of this._items) {
      if (!item.cancelled && !item.done && !item.target?.destroyed) n++;
    }
    return n;
  }

  update(dtMs) {
    if (!this._items.length || !Number.isFinite(dtMs) || dtMs < 0) return;

    const gen = this._generation;
    const snapshotLen = this._items.length;
    for (let i = 0; i < snapshotLen; i++) {
      if (this._generation !== gen) return;
      const item = this._items[i];
      if (!item || item.cancelled || item.done) continue;
      if (item.target?.destroyed) {
        item.cancelled = true;
        continue;
      }

      item.elapsed += dtMs;
      const t = item.duration <= 0 ? 1 : Math.min(1, item.elapsed / item.duration);
      const eased = item.ease(t);

      if (item.target) {
        for (let k = 0; k < item.keys.length; k++) {
          const key = item.keys[k];
          const start = item.from[key];
          const end = item.to[key];
          if (item.cancelled || item.target?.destroyed) break;
          item.target[key] = start + (end - start) * eased;
        }
      }

      if (item.cancelled || item.target?.destroyed) {
        item.cancelled = true;
        continue;
      }
      if (t >= 1) {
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
    for (const item of this._items) {
      if (!item.cancelled && !item.done) {
        this._items[writeIdx++] = item;
      } else {
        item.target = null;
        item.callbacks.length = 0;
      }
    }
    this._items.length = writeIdx;
  }

  _add(target, keys, from, to, duration, ease) {
    if (!Number.isFinite(duration)) return new TweenHandle({ cancelled: true, callbacks: [] });
    const item = {
      target,
      keys,
      from,
      to,
      duration: Math.max(0, duration),
      elapsed: 0,
      ease: typeof ease === 'function' ? ease : Ease.quadOut,
      callbacks: [],
      cancelled: false,
      done: false,
    };
    this._items.push(item);
    return new TweenHandle(item);
  }
}
