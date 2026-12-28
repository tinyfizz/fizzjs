// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { finish } from './scope.js';

export function emitCleanup(bus, event, ...errors) {
  const set = bus._map.get(event);
  if (set || errors.length) finish(set || [], ...errors);
}

export class EventBus {
  constructor() {
    this._map = new Map();
  }

  on(event, fn) {
    if (typeof fn !== 'function') return () => {};
    let set = this._map.get(event);
    if (!set) {
      set = new Set();
      this._map.set(event, set);
    }
    set.add(fn);
    return () => this.off(event, fn);
  }

  once(event, fn) {
    if (typeof fn !== 'function') return () => {};
    const wrapper = (...args) => {
      this.off(event, wrapper);
      fn(...args);
    };
    return this.on(event, wrapper);
  }

  off(event, fn) {
    const set = this._map.get(event);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) this._map.delete(event);
  }

  emit(event, ...args) {
    const set = this._map.get(event);
    if (!set || set.size === 0) return;
    const list = Array.from(set);
    for (let i = 0; i < list.length; i++) {
      if (set.has(list[i])) list[i](...args);
    }
  }

  clear() {
    for (const set of this._map.values()) set.clear();
    this._map.clear();
  }
}
