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
  app.mount({ _update() {} });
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
