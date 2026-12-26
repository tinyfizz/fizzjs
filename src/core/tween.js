// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Ease } from './ease.js';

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
    this._item.cancelled = true;
    this._item.callbacks.length = 0;
  }

  get active() {
    return !this._item.cancelled && !this._item.done;
  }
}

export class TweenManager {
  constructor() {
    this._items = [];
  }

  to(target, props, durationMs = 200, ease = Ease.quadOut) {
    const keys = Object.keys(props);
    const from = {};
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      from[k] = typeof target[k] === 'number' ? target[k] : 0;
    }
    return this._add(target, keys, from, props, durationMs, ease);
  }

  fromTo(target, fromProps, toProps, durationMs = 200, ease = Ease.quadOut) {
    const keys = Object.keys(toProps);
    const from = {};
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = typeof fromProps[k] === 'number' ? fromProps[k] : (typeof target[k] === 'number' ? target[k] : 0);
      from[k] = v;
      target[k] = v;
    }
    return this._add(target, keys, from, toProps, durationMs, ease);
  }

  delay(durationMs = 0) {
    return this._add(null, [], {}, {}, durationMs, Ease.linear);
  }

  killOf(target) {
    for (let i = 0; i < this._items.length; i++) {
      if (this._items[i].target === target) {
        this._items[i].cancelled = true;
        this._items[i].callbacks.length = 0;
      }
    }
  }

  clear() {
    for (let i = 0; i < this._items.length; i++) {
      this._items[i].cancelled = true;
      this._items[i].callbacks.length = 0;
    }
    this._items.length = 0;
  }

  get count() {
    let n = 0;
    for (let i = 0; i < this._items.length; i++) {
      const it = this._items[i];
      if (!it.cancelled && !it.done) n++;
    }
    return n;
  }

  update(dtMs) {
    if (this._items.length === 0) return;

    const snapshotLen = this._items.length;
    for (let i = 0; i < snapshotLen; i++) {
      const item = this._items[i];
      if (item.cancelled || item.done) continue;

      item.elapsed += dtMs;
      const t = item.duration <= 0 ? 1 : Math.min(1, item.elapsed / item.duration);
      const eased = item.ease(t);

      if (item.target) {
        for (let k = 0; k < item.keys.length; k++) {
          const key = item.keys[k];
          const start = item.from[key];
          const end = item.to[key];
          item.target[key] = start + (end - start) * eased;
        }
      }

      if (t >= 1) {
        item.done = true;
        const cbs = item.callbacks.splice(0, item.callbacks.length);
        for (let c = 0; c < cbs.length; c++) {
          cbs[c]();
        }
      }
    }

    let writeIdx = 0;
    for (let i = 0; i < this._items.length; i++) {
      const item = this._items[i];
      if (!item.cancelled && !item.done) {
        this._items[writeIdx++] = item;
      }
    }
    this._items.length = writeIdx;
  }

  _add(target, keys, from, to, duration, ease) {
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
