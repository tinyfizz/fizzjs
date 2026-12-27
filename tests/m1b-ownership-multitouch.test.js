// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from '../src/core/index.js';
import { Button2D, Rect2D, Scene2D } from '../src/2d/index.js';
import { VirtualJoystick2D } from '../src/input/controls.js';
import { createDropZone, makeDraggable } from '../src/dnd/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';

test('M1B: Node2D track/untrack/onDestroy cleans up LIFO and isolates errors', () => {
  const node = new Rect2D({ width: 40, height: 40 });
  const order = [];
  const obj = { disposed: false, dispose() { this.disposed = true; order.push('obj'); } };
  node.track(obj);
  const off = node.onDestroy(() => order.push('early'));
  node.onDestroy(() => { order.push('throwing'); throw new Error('boom'); });
  node.onDestroy(() => order.push('last'));

  // Early untrack removes closure so it never runs on destroy
  off();
  node.destroy();
  assert.equal(obj.disposed, true);
  assert.deepEqual(order, ['last', 'throwing', 'obj']);
});

test('M1B: Scene2D separates mount-time and lifetime cleanups and replaceScene disposes cleanly across 20 switches', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });

  const reusable = new Scene2D();
  let mountCleaned = 0;
  let lifeCleaned = 0;
  reusable.track(() => { lifeCleaned += 1; });

  app.mount(reusable);
  reusable.trackMount(() => { mountCleaned += 1; });
  assert.equal(mountCleaned, 0);
  assert.equal(lifeCleaned, 0);

  const other = new Scene2D();
  app.mount(other); // reusable unmounts but stays alive
  assert.equal(mountCleaned, 1);
  assert.equal(lifeCleaned, 0);

  // Re-mount reusable and verify mount cleanup runs again on replaceScene
  app.mount(reusable);
  reusable.trackMount(() => { mountCleaned += 1; });
  let liveCount = 0;
  for (let i = 0; i < 20; i++) {
    const next = new Scene2D();
    liveCount += 1;
    next.track(() => { liveCount -= 1; });
    app.replaceScene(next);
  }
  assert.equal(mountCleaned, 2);
  assert.equal(lifeCleaned, 1);
  assert.equal(liveCount, 1, 'only the currently mounted scene should remain alive');
  app.destroy();
  assert.equal(liveCount, 0);
});

test('M1B: app.update/render split runs single render and resume does not spawn RAF in external-step mode', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  let rafCalls = 0;
  const origRaf = host.requestFrame;
  host.requestFrame = (cb) => { rafCalls += 1; return origRaf(cb); };

  const app = createApp({ host });
  const scene = new Scene2D();
  let updates = 0;
  scene.onUpdate = () => { updates += 1; };
  app.mount(scene);

  host.ctx.ops.length = 0;
  app.update(16);
  assert.equal(updates, 1);
  assert.equal(host.ctx.ops.filter((o) => o.op === 'clearRect').length, 0, 'update() must not render');

  app.render();
  assert.equal(host.ctx.ops.filter((o) => o.op === 'clearRect').length, 1, 'render() renders exactly once');

  app.pause();
  app.resume();
  assert.equal(rafCalls, 0, 'resume() must not start RAF loop when app was externally stepped');
  app.destroy();
});

test('M1B: multi-touch joystick + button work concurrently, enforce exclusivity, and pause cancels active pointers', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  app.mount(scene);

  const joy = new VirtualJoystick2D({ x: 100, y: 700, radius: 60 });
  const btn = new Button2D({ x: 300, y: 700, width: 100, height: 80, text: 'Jump' });
  let taps = 0;
  btn.onTap(() => { taps += 1; });
  scene.add(joy, btn);

  // Left finger (id=1) holds joystick, right finger (id=2) taps button
  host.simulatePointer('down', 100, 700, 1);
  host.simulatePointer('move', 130, 700, 1);
  assert.equal(joy.active, true);
  assert.ok(joy.vectorX > 0);

  host.simulatePointer('down', 300, 700, 2);
  host.simulatePointer('up', 300, 700, 2);
  assert.equal(taps, 1);
  assert.equal(joy.active, true, 'releasing button finger must not release joystick');

  // Releasing joystick finger resets joystick
  host.simulatePointer('up', 130, 700, 1);
  assert.equal(joy.active, false);
  assert.equal(joy.vectorX, 0);

  // Pause while holding joystick cancels and resets it
  host.simulatePointer('down', 100, 700, 3);
  host.simulatePointer('down', 300, 700, 4);
  assert.equal(joy.active, true);
  assert.equal(btn._pressed, true);
  app.pause();
  assert.equal(joy.active, false, 'pause must cancel active joystick');
  assert.equal(btn._pressed, false, 'pause must cancel pressed button');

  app.destroy();
});

test('M1B: makeDraggable ignores second pointer while dragging', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  app.mount(scene);

  const item = new Rect2D({ x: 50, y: 50, width: 60, height: 60 });
  const zoneNode = new Rect2D({ x: 40, y: 40, width: 80, height: 80 });
  let drops = 0;
  const zone = createDropZone(zoneNode, { onDrop: () => { drops += 1; } });
  const drag = makeDraggable(item, { zones: [zone] });
  scene.add(zoneNode, item);

  host.simulatePointer('down', 60, 60, 1);
  // Stray second pointer tries to send move/up with same target via direct handler
  item._upHandlers[0]({ pointerId: 2, x: 60, y: 60 });
  assert.equal(drops, 0, 'unrelated pointerId must not drop dragged item');

  host.simulatePointer('up', 60, 60, 1);
  assert.equal(drops, 1);
  drag.destroy();
  app.destroy();
});

test('M1B: minigame host forwards all changedTouches (including id 0) and enforces audio cache & concurrency limits', () => {
  const touchHandlers = {};
  let createdAudio = 0;
  let destroyedAudio = 0;
  let stoppedAudio = 0;
  const fakeCanvas = { width: 390, height: 844, getContext: () => ({}) };
  const fakeApi = {
    createCanvas: () => fakeCanvas,
    getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    onTouchStart: (fn) => { touchHandlers.start = fn; },
    onTouchMove: (fn) => { touchHandlers.move = fn; },
    onTouchEnd: (fn) => { touchHandlers.end = fn; },
    onTouchCancel: (fn) => { touchHandlers.cancel = fn; },
    createInnerAudioContext() {
      createdAudio += 1;
      return {
        src: '',
        volume: 1,
        loop: false,
        play() {},
        stop() { stoppedAudio += 1; },
        seek() {},
        pause() {},
        destroy() { destroyedAudio += 1; },
        onEnded(fn) { this._onEnded = fn; },
        onStop(fn) { this._onStop = fn; },
        onError(fn) { this._onError = fn; },
      };
    },
  };

  const host = createMinigameHost({ api: fakeApi, maxSfxCache: 4, maxConcurrentAudio: 3 });
  const received = [];
  host.onPointer((e) => received.push(e));

  touchHandlers.start({
    changedTouches: [
      { identifier: 0, clientX: 10, clientY: 20 },
      { identifier: 1, clientX: 100, clientY: 200 },
    ],
  });
  assert.equal(received.length, 2, 'must forward all changedTouches in a single batch');
  assert.equal(received[0].id, 0);
  assert.equal(received[1].id, 1);

  // Audio: BGM reserves 1 slot; playing 6 unique SFX must evict cache to maxSfxCache=4 and cap concurrency at 3
  host.audio.playBgm('bgm.mp3');
  for (let i = 0; i < 6; i++) {
    host.audio.playSfx(`sfx-${i}.mp3`);
  }
  assert.equal(createdAudio, 7); // 1 BGM + 6 SFX
  assert.equal(destroyedAudio, 2, 'cache overflow must destroy evicted SFX instances (6 - 4 = 2)');
  assert.ok(stoppedAudio >= 2, 'concurrency limit must stop older SFX instances');

  host.dispose();
  assert.equal(destroyedAudio, 7, 'dispose must destroy all remaining cached audio instances');
});

test('Review regressions: Button2D disabled mid-press releases pointer lock and audio concurrency evicts active SFX even with older idle SFX', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  app.mount(scene);

  let taps = 0;
  const btn = new Button2D({ x: 195, y: 400, width: 120, height: 80, text: 'Go', onTap: () => { taps += 1; } });
  scene.add(btn);

  host.simulatePointer('down', 195, 400, 1);
  assert.equal(btn._pressed, true);
  btn.disabled = true;
  assert.equal(btn._pressed, false);
  assert.equal(btn._activePointerId, null);
  btn.disabled = false;

  // Different pointer ID must work immediately after re-enable
  host.simulatePointer('down', 195, 400, 2);
  assert.equal(btn._pressed, true);
  host.simulatePointer('up', 195, 400, 2);
  assert.equal(taps, 1);
  app.destroy();

  // Audio concurrency: oldest cached entry is IDLE; newer entries are PLAYING; hitting concurrency cap must stop a PLAYING entry
  const instances = new Map();
  const fakeApi = {
    createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
    getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 1 }),
    createInnerAudioContext() {
      const inst = {
        src: '',
        playing: false,
        stoppedCount: 0,
        play() { this.playing = true; instances.set(this.src, this); },
        stop() { this.playing = false; this.stoppedCount += 1; },
        seek() {},
        pause() { this.playing = false; },
        destroy() { this.playing = false; },
        onEnded(fn) { this._onEnded = fn; },
        onStop(fn) { this._onStop = fn; },
        onError(fn) { this._onError = fn; },
      };
      return inst;
    },
  };
  const mg = createMinigameHost({ api: fakeApi, maxSfxCache: 6, maxConcurrentAudio: 2 });
  mg.audio.playSfx('idle.mp3');
  instances.get('idle.mp3')._onEnded(); // idle.mp3 finishes -> playing=false, lastUsed=1
  instances.get('idle.mp3').playing = false;

  mg.audio.playSfx('a.mp3');
  mg.audio.playSfx('b.mp3');
  // Now 2 active (a, b) + 1 idle (idle). Playing c.mp3 must stop a.mp3 (oldest active), NOT idle.mp3!
  mg.audio.playSfx('c.mp3');
  assert.equal(instances.get('a.mp3').playing, false, 'oldest active SFX must be stopped');
  assert.equal(instances.get('idle.mp3').stoppedCount, 0, 'already-idle SFX must not be chosen to free concurrency');
  mg.dispose();
});

test('v1.0: createApp({ renderer: "none" }) runs without acquiring a 2D context', () => {
  let getContextCalled = false;
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  host.canvas.getContext = () => {
    getContextCalled = true;
    return null;
  };
  const app = createApp({ host, renderer: 'none' });
  assert.equal(getContextCalled, false);
  assert.equal(app.ctx, null);
  let ticks = 0;
  app.on('beforeTick', () => { ticks += 1; });
  app.step(16);
  assert.equal(ticks, 1);
  app.destroy();
});

test('Review regressions: disabling, hiding, or removing a pressed node notifies cancel and suppresses tap', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  app.mount(scene);

  // 1. Disabling a Button2D cancels other onPointerUp listeners on the same node
  let cancelNotified = 0;
  let taps = 0;
  const btn = new Button2D({ x: 100, y: 100, width: 100, height: 60, text: 'Go', onTap: () => { taps += 1; } });
  btn.onPointerUp((e) => { if (e.cancelled) cancelNotified += 1; });
  scene.add(btn);

  host.simulatePointer('down', 100, 100, 1);
  btn.disabled = true;
  assert.equal(cancelNotified, 1, 'disabling pressed button must notify onPointerUp with cancelled:true');
  host.simulatePointer('up', 100, 100, 1);
  assert.equal(taps, 0);

  // 2. Hiding an ancestor cancels child pointers and prevents tap on release
  const group = new Rect2D({ x: 0, y: 0, width: 390, height: 400 });
  const child = new Button2D({ x: 200, y: 200, width: 100, height: 60, text: 'Hide', onTap: () => { taps += 1; } });
  let childCancelled = 0;
  child.onPointerUp((e) => { if (e.cancelled) childCancelled += 1; });
  group.add(child);
  scene.add(group);

  host.simulatePointer('down', 200, 200, 2);
  assert.equal(child._pressed, true);
  group.visible = false;
  assert.equal(child._pressed, false);
  assert.equal(childCancelled, 1);
  host.simulatePointer('up', 200, 200, 2);
  assert.equal(taps, 0);

  // 3. Removing a pressed node cancels pointers and prevents tap on release
  group.visible = true;
  host.simulatePointer('down', 200, 200, 3);
  assert.equal(child._pressed, true);
  child.remove();
  assert.equal(child._pressed, false);
  assert.equal(childCancelled, 2);
  host.simulatePointer('up', 200, 200, 3);
  assert.equal(taps, 0);

  app.destroy();
});
