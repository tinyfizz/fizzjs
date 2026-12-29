// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export class TimerHandle {
  constructor(item) {
    this._item = item;
  }

  cancel() {
    this._item.cancelled = true;
    this._item.fn = null;
  }

  get active() {
    return !this._item.cancelled && !this._item.done;
  }
}

export class TimerManager {
  constructor() {
    this._items = [];
    this._generation = 0;
  }

  after(delayMs, fn) {
    return this._add(delayMs, fn, 1, 0);
  }

  every(intervalMs, fn, maxCount = Infinity) {
    return this._add(intervalMs, fn, maxCount, 1);
  }

  clear() {
    this._generation += 1;
    for (const it of this._items) {
      it.cancelled = true;
      it.fn = null;
    }
    this._items.length = 0;
  }

  get count() {
    let n = 0;
    for (const it of this._items) {
      if (!it.cancelled && !it.done) n++;
    }
    return n;
  }

  update(dtMs) {
    if (!this._items.length || !Number.isFinite(dtMs) || dtMs <= 0) return;

    const gen = this._generation;
    const snapshotLen = this._items.length;
    for (let i = 0; i < snapshotLen; i++) {
      if (this._generation !== gen) return;
      const item = this._items[i];
      if (!item || item.cancelled || item.done) continue;

      item.elapsed += dtMs;
      if (item.interval <= 0) {
        const fn = item.fn;
        item.done = true;
        item.fn = null;
        if (fn) fn();
        continue;
      }

      let guard = 0;
      while (
        this._generation === gen &&
        item.elapsed >= item.interval &&
        !item.cancelled &&
        !item.done &&
        guard < 16
      ) {
        item.elapsed -= item.interval;
        item.fired += 1;
        guard += 1;
        const fn = item.fn;
        if (item.fired >= item.maxCount) {
          item.done = true;
          item.fn = null;
        }
        if (fn) fn(item.fired);
      }
    }

    if (this._generation !== gen) return;

    let writeIdx = 0;
    for (const item of this._items) {
      if (!item.cancelled && !item.done) this._items[writeIdx++] = item;
    }
    this._items.length = writeIdx;
  }

  _add(interval, fn, maxCount, minimum) {
    if (typeof fn !== 'function' || !(maxCount > 0) || !Number.isFinite(interval)) return new TimerHandle({ cancelled: true });
    const item = {
      interval: Math.max(minimum, interval),
      elapsed: 0,
      fn,
      maxCount,
      fired: 0,
      cancelled: false,
      done: false,
    };
    this._items.push(item);
    return new TimerHandle(item);
  }
}
