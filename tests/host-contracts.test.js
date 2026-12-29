// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/core/index.js';
import { Scene2D, Button2D } from '../src/2d/index.js';
import { createWebHost } from '../src/host/web.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';
import {
  createDouyinStationHost,
  createStationBridgeHost,
} from '../packages/host-minigame/src/douyin-station.js';

test('station layout works for a minimal SceneLike without 2D-specific methods', (t) => {
  const canvas = createHeadlessHost().canvas;
  const host = createStationBridgeHost({ canvas });
  const app = createApp({ host });
  t.after(() => app.destroy());
  app.mount({ update() {} });
  host.syncLayout(app);
});
test('WebHost maps CSS canvas center to design center inside a larger window', (t) => {
  const canvas = createHeadlessHost({ width: 400, height: 300, dpr: 1 }).canvas;
  const listeners = new Map();
  Object.assign(canvas, {
    clientWidth: 400,
    clientHeight: 300,
    getBoundingClientRect: () => ({ left: 22, top: 33, width: 400, height: 300 }),
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name) => listeners.delete(name),
  });
  const host = createWebHost({
    canvas,
    window: { innerWidth: 1200, innerHeight: 900, devicePixelRatio: 1, PointerEvent: class {} },
  });
  const app = createApp({ host, designWidth: 400, designHeight: 300 });
  t.after(() => app.destroy());
  const scene = new Scene2D();
  let taps = 0;
  scene.add(new Button2D({ x: 176, y: 126, width: 48, height: 48, onTap: () => taps++ }));
  app.mount(scene);
  app.step(16);
  for (const name of ['pointerdown', 'pointerup']) {
    listeners.get(name)({ clientX: 222, clientY: 183, pointerId: 1 });
  }
  assert.equal(taps, 1, JSON.stringify(app.layout.screenToDesign(200, 150)));
});
for (const [name, make] of [
  ['minigame', (api) => createMinigameHost({ api, maxConcurrentAudio: 1 })],
  ['douyin', (api) => createDouyinStationHost({ dy: api, maxConcurrentAudio: 1 })],
]) {
  test(name + ' releases a one-shot BGM slot after natural end', (t) => {
    const played = [],
      audio = [];
    const api = {
      createCanvas: () => createHeadlessHost().canvas,
      createInnerAudioContext() {
        const a = {
          play() {
            played.push(this.src);
          },
          stop() {},
          destroy() {},
          onEnded(fn) {
            this.end = fn;
          },
        };
        audio.push(a);
        return a;
      },
    };
    const host = make(api);
    t.after(() => host.dispose());
    host.audio.playBgm('intro', { loop: false });
    host.audio.playSfx('early');
    assert.deepEqual(played, ['intro']);
    audio[0].end?.();
    host.audio.playSfx('late');
    assert.deepEqual(played, ['intro', 'late']);
  });
}
test('web releases a one-shot BGM slot after natural end', (t) => {
  const played = [],
    audio = [];
  class Audio {
    constructor(src) {
      this.src = src;
      audio.push(this);
    }
    addEventListener(type, fn) {
      this[type] = fn;
    }
    play() {
      played.push(this.src);
      return Promise.resolve();
    }
    pause() {}
  }
  const host = createWebHost({
    canvas: createHeadlessHost().canvas,
    window: { Audio },
    maxConcurrentAudio: 1,
  });
  t.after(() => host.dispose());
  host.audio.playBgm('intro', { loop: false });
  host.audio.playSfx('early');
  assert.deepEqual(played, ['intro']);
  audio[0].ended?.();
  audio[0].onended?.();
  host.audio.playSfx('late');
  assert.deepEqual(played, ['intro', 'late']);
});

for (const [name, make] of [
  ['minigame', (canvas) => createMinigameHost({ api: {}, canvas })],
  ['station', (canvas) => createDouyinStationHost({ dy: {}, canvas })],
]) {
  test(name + ' fallback scheduler uses the same clock as now()', (t) => {
    const host = make(createHeadlessHost().canvas);
    t.after(() => host.dispose());
    let callback;
    t.mock.method(globalThis, 'setTimeout', (fn) => {
      callback = fn;
      return 1;
    });
    t.mock.method(Date, 'now', () => 1700000000000);
    t.mock.method(performance, 'now', () => 42);
    let frame;
    host.requestFrame((timestamp) => {
      frame = timestamp;
    });
    callback();
    assert.equal(frame, host.now());
  });
}

test('WebHost ResizeObserver updates CSS-sized canvas on exact 2x resize without looping on intrinsic canvas', (t) => {
  // 1. CSS-sized canvas at dpr=2 resizing from 400x300 (backing 800x600) to 800x600
  let cssW = 400;
  let cssH = 300;
  let roCb = null;
  const cssCanvas = {
    nodeType: 1,
    width: 300,
    height: 150,
    get clientWidth() { return cssW; },
    get clientHeight() { return cssH; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: cssW, height: cssH }),
    getContext: () => createHeadlessHost().ctx,
  };
  const cssHost = createWebHost({
    canvas: cssCanvas,
    window: {
      innerWidth: 1200,
      innerHeight: 900,
      devicePixelRatio: 2,
      ResizeObserver: class { constructor(cb) { roCb = cb; } observe() {} disconnect() {} },
    },
  });
  const cssApp = createApp({ host: cssHost, designWidth: 400, designHeight: 300 });
  t.after(() => cssApp.destroy());
  assert.equal(cssCanvas.width, 800);
  // Initial RO observation sees clientWidth(400) !== width(800) -> marks CSS-sized
  roCb();
  // Container expands to exact 2x (800x600), matching old backing store
  cssW = 800;
  cssH = 600;
  roCb();
  assert.equal(cssHost.getViewport().width, 800);
  assert.equal(cssCanvas.width, 1600);

  // 2. Intrinsically sized canvas whose clientWidth tracks canvas.width must not DPR-loop
  let intrinsicRoCb = null;
  let resizes = 0;
  const intrinsicCanvas = {
    nodeType: 1,
    width: 300,
    height: 150,
    get clientWidth() { return this.width; },
    get clientHeight() { return this.height; },
    getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height }; },
    getContext: () => createHeadlessHost().ctx,
  };
  const intrinsicHost = createWebHost({
    canvas: intrinsicCanvas,
    window: {
      innerWidth: 1200,
      innerHeight: 900,
      devicePixelRatio: 2,
      ResizeObserver: class { constructor(cb) { intrinsicRoCb = cb; } observe() {} disconnect() {} },
    },
  });
  intrinsicHost.onResize(() => { resizes += 1; });
  const intrinsicApp = createApp({ host: intrinsicHost, designWidth: 300, designHeight: 150 });
  t.after(() => intrinsicApp.destroy());
  assert.equal(intrinsicCanvas.width, 600);
  intrinsicRoCb();
  intrinsicRoCb();
  assert.equal(resizes, 0, 'intrinsic canvas must not trigger DPR resize feedback loop');
});

test('WebHost reads the clock of the injected frame scheduler', (t) => {
  const host = createWebHost({ canvas: {}, window: { performance: { now: () => 123 } } });
  t.after(() => host.dispose());
  assert.equal(host.now(), 123);
});

for (const [name, make] of [
  ['web', (options, Audio) => createWebHost({ ...options, window: { Audio } })],
  ['station DOM', (options, Audio) => createDouyinStationHost({ ...options, dy: {}, window: { Audio } })],
  ['station native', (options, Audio) => createDouyinStationHost({ ...options, dy: { createInnerAudioContext: () => new Audio() } })],
  ['minigame', (options, Audio) => createMinigameHost({ ...options, api: { createInnerAudioContext: () => new Audio() } })],
]) {
  function setup(t, limit) {
    const stopped = [];
    const played = [];
    let fail = false;
    let reject;
    class Audio {
      constructor(src) {
        if (fail) throw Error('unavailable');
        this.src = src;
      }
      play() {
        if (this.src === 'bad') throw Error('playback failed');
        played.push(this.src);
        if (this.src === 'retry' && !reject) return new Promise((_, failPlay) => { reject = failPlay; });
      }
      pause() { stopped.push(this.src); }
      stop() { stopped.push(this.src); }
      destroy() { stopped.push(this.src); }
    }
    const host = make({ canvas: {}, maxConcurrentAudio: limit }, Audio);
    t.after(() => host.dispose());
    return { audio: host.audio, stopped, played, failCreation: (value) => { fail = value; }, reject: () => reject(Error('stale')) };
  }

  test(name + ' releases a failed SFX slot without evicting live audio', (t) => {
    const { audio, stopped, played } = setup(t, 2);
    audio.playSfx('keep');
    audio.playSfx('bad');
    audio.playSfx('next');
    assert.deepEqual(played, ['keep', 'next']);
    assert.ok(!stopped.includes('keep'));
  });

  test(name + ' ignores an older rejection after replaying a pooled SFX', async (t) => {
    const { audio, stopped, played, reject } = setup(t, 1);
    audio.playSfx('retry');
    audio.playSfx('retry');
    stopped.length = 0;
    reject();
    await Promise.resolve();
    audio.playSfx('next');
    assert.deepEqual(played, ['retry', 'retry', 'next']);
    assert.deepEqual(stopped, ['retry']);
  });

  test(name + ' keeps the original BGM and allows retry when replacement creation fails', (t) => {
    const { audio, stopped, played, failCreation } = setup(t, 1);
    audio.playBgm('original');
    failCreation(true);
    audio.playBgm('replacement');
    failCreation(false);
    assert.deepEqual(stopped, []);
    audio.playSfx('blocked');
    audio.playBgm('replacement');
    assert.deepEqual(played, ['original', 'replacement']);
  });
}

test('minigame ignores invalid safe bounds and preserves the remaining viewport on partial resize', (t) => {
  let resize;
  const host = createMinigameHost({
    canvas: {},
    api: {
      getWindowInfo: () => ({ windowWidth: 400, windowHeight: 300, safeArea: { left: NaN, right: null, bottom: NaN } }),
      onWindowResize(fn) { resize = fn; },
    },
  });
  t.after(() => host.dispose());
  assert.deepEqual(host.getSafeArea().safeArea, { left: 0, top: 0, right: 400, bottom: 300 });
  resize({ windowWidth: 310 });
  assert.deepEqual(host.getViewport(), { width: 310, height: 300, dpr: 1 });
  resize({ windowHeight: 240 });
  assert.deepEqual(host.getViewport(), { width: 310, height: 240, dpr: 1 });
});

function eventTarget() {
  const handlers = new Map();
  return {
    handlers,
    addEventListener(type, fn) { handlers.set(type, fn); },
    removeEventListener(type) { handlers.delete(type); },
    emit(type, event) { handlers.get(type)?.(event); },
  };
}

test('station DOM maps transformed canvas coordinates and ends outside drags exactly once', () => {
  const canvas = {
    ...eventTarget(),
    clientWidth: 400, clientHeight: 300,
    getBoundingClientRect: () => ({ left: 25, top: 10, width: 200, height: 100 }),
    setPointerCapture() { throw Error('capture unavailable'); },
  };
  const win = { ...eventTarget(), PointerEvent: class {}, innerWidth: 1200, innerHeight: 900 };
  const host = createDouyinStationHost({ canvas, window: win, inputMode: 'dom' });
  const events = [];
  host.onPointer((e) => events.push(e));
  assert.deepEqual(host.getViewport(), { width: 400, height: 300, dpr: 1 });
  const point = { clientX: 125, clientY: 60, pointerId: 7 };
  canvas.emit('pointerdown', point);
  assert.deepEqual(events[0], { type: 'down', clientX: 200, clientY: 150, id: 7 });
  win.emit('pointermove', { ...point, clientX: 250 });
  win.emit('pointerup', { ...point, clientX: 250 });
  canvas.emit('lostpointercapture', point);
  canvas.emit('pointerdown', point);
  canvas.emit('lostpointercapture', point);
  canvas.emit('pointerdown', point);
  win.emit('blur');
  win.emit('pointerup', point);
  assert.deepEqual(events.map((e) => e.type), ['down', 'move', 'up', 'down', 'cancel', 'down', 'cancel']);
  assert.equal(events[2].clientX, 450);
  host.dispose();
  assert.equal(win.handlers.size + canvas.handlers.size, 0);
});

test('station DOM touch points scale into the platform viewport and cancel on hide', (t) => {
  const canvas = { ...eventTarget(), getBoundingClientRect: () => ({ left: 3, top: 4, width: 100, height: 200 }) };
  const doc = eventTarget();
  const host = createDouyinStationHost({
    canvas, window: { ontouchstart: null }, document: doc, inputMode: 'dom',
    dy: { getSystemInfoSync: () => ({ windowWidth: 300, windowHeight: 400 }) },
  });
  t.after(() => host.dispose());
  const events = [];
  host.onPointer((e) => events.push(e));
  canvas.emit('touchstart', { changedTouches: [{ identifier: 0, clientX: 53, clientY: 104 }] });
  doc.visibilityState = 'hidden';
  doc.emit('visibilitychange');
  assert.deepEqual(events, [
    { type: 'down', id: 0, clientX: 150, clientY: 200 },
    { type: 'cancel', id: 0, clientX: 150, clientY: 200 },
  ]);
});

test('native audio releases a failed BGM candidate and preserves an external SFX stop', (t) => {
  const stopped = [];
  const destroyed = [];
  const instances = new Map();
  const host = createMinigameHost({
    canvas: {}, maxConcurrentAudio: 2,
    api: {
      createInnerAudioContext() {
        return {
          set src(value) {
            this.key = value;
            if (value === 'invalid') throw Error('invalid source');
          },
          play() { instances.set(this.key, this); },
          onStop(callback) { this.stopped = callback; },
          stop() { stopped.push(this.key); },
          destroy() { destroyed.push(this.key); },
        };
      },
    },
  });
  t.after(() => host.dispose());
  host.audio.playBgm('original');
  host.audio.playBgm('invalid');
  assert.deepEqual(destroyed, ['invalid']);
  host.audio.playSfx('first');
  instances.get('first').stopped();
  host.audio.playSfx('second');
  assert.deepEqual(stopped, ['invalid']);
  assert.ok(instances.has('second'));
});
