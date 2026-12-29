// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { AssetLoader, createApp, TimerManager, TweenManager } from '../src/core/index.js';
import { Node2D, Rect2D, Scene2D } from '../src/2d/index.js';
import { createDropZone, makeDraggable } from '../src/dnd/index.js';
import { createJuice } from '../src/juice/index.js';
import { createAudioSynth } from '../src/audio-synth/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

test('M1A: makeDraggable ignores cancelled pointerUp, restores state, and removes listeners on destroy', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  app.mount(scene);

  const zoneNode = new Rect2D({ x: 100, y: 100, width: 120, height: 120, fill: '#333' });
  const item = new Rect2D({ x: 120, y: 120, width: 40, height: 40, fill: '#f97316', zIndex: 2 });
  scene.add(zoneNode, item);

  let dropCount = 0;
  let cancelCount = 0;
  let leaveCount = 0;
  const zone = createDropZone(zoneNode, {
    onLeave: () => { leaveCount += 1; },
    onDrop: () => { dropCount += 1; },
  });

  const drag = makeDraggable(item, {
    zones: [zone],
    onDrop: () => { dropCount += 1; },
    onCancel: () => { cancelCount += 1; },
  });

  host.simulatePointer('down', 130, 130, 1);
  host.simulatePointer('move', 135, 135, 1);
  assert.equal(item.zIndex, 1000);
  host.simulatePointer('cancel', 135, 135, 1);

  assert.equal(dropCount, 0, 'cancelled drag must never trigger onDrop');
  assert.equal(cancelCount, 1, 'cancelled drag must trigger onCancel');
  assert.equal(leaveCount, 1, 'cancelled drag must clear hoveredZone via onLeave');
  assert.equal(item.zIndex, 2, 'cancelled drag must restore original zIndex');
  assert.equal(item.x, 120);
  assert.equal(item.y, 120);
  drag.destroy();

  // Bind and destroy 50 times on the same node — zero lingering handlers
  const fresh = new Rect2D({ x: 0, y: 0, width: 40, height: 40 });
  for (let i = 0; i < 50; i++) {
    const d = makeDraggable(fresh, { zones: [zone] });
    d.destroy();
  }
  assert.equal(fresh._downHandlers.length, 0);
  assert.equal(fresh._dragHandlers.length, 0);
  assert.equal(fresh._upHandlers.length, 0);
  assert.equal(fresh.interactive, false, 'interactive restored when drag was sole listener');

  app.destroy();
});

test('M1A: Node2D.off* preserves explicit interactive and removes only matching handler', () => {
  const node = new Rect2D({ width: 40, height: 40, interactive: true });
  const a = () => {};
  const b = () => {};
  node.onTap(a).onTap(b);
  node.offTap(a);
  assert.deepEqual(node._tapHandlers, [b]);
  node.offTap(b);
  assert.equal(node._tapHandlers.length, 0);
  assert.equal(node.interactive, true, 'explicit interactive flag must remain true');
});

test('M1A: TimerManager and TweenManager handle clear() and app.destroy() inside callbacks without throwing', () => {
  const timers = new TimerManager();
  let secondTimerCalled = false;
  let newTimerCalled = false;
  const h1 = timers.after(10, () => {
    timers.clear();
    timers.after(10, () => { newTimerCalled = true; });
  });
  timers.after(10, () => { secondTimerCalled = true; });
  assert.doesNotThrow(() => timers.update(16));
  assert.equal(secondTimerCalled, false, 'cleared batch must stop immediately');
  assert.equal(newTimerCalled, false, 'newly scheduled timer must wait for next update');
  assert.equal(h1._item.fn, null, 'completed/cleared timer handle releases callback');
  timers.update(16);
  assert.equal(newTimerCalled, true);

  const tweens = new TweenManager();
  const target = { x: 0 };
  let secondTweenCalled = false;
  const th1 = tweens.to(target, { x: 10 }, 10).onComplete(() => {
    tweens.clear();
  });
  tweens.to(target, { x: 20 }, 10).onComplete(() => {
    secondTweenCalled = true;
  });
  assert.doesNotThrow(() => tweens.update(16));
  assert.equal(secondTweenCalled, false);
  assert.equal(th1._item.target, null, 'cleared tween handle releases target');

  // Destroying app from inside timer/tween callback must not throw
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  app.mount(scene);
  scene.after(5, () => app.destroy());
  scene.after(5, () => { throw new Error('should not run after destroy'); });
  assert.doesNotThrow(() => app.step(16));
});

test('M1A: destroying parent kills descendant scene and app tweens, clears sort cache, and guards juice chains', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const juice = createJuice(scene);
  app.mount(scene);

  const parent = new Node2D();
  const child = new Rect2D({ x: 0, y: 0, width: 40, height: 40, zIndex: 2 });
  const other = new Rect2D({ x: 0, y: 0, width: 40, height: 40, zIndex: 1 });
  parent.add(child, other);
  scene.add(parent);

  // Trigger render so _sortedCache is populated
  app.step(16);
  assert.ok(parent._sortedCache && parent._sortedCache.length === 2);

  scene.tweens.to(child, { x: 100 }, 100);
  app.tweens.to(child, { y: 100 }, 100);
  juice.pop(other);
  juice.shake(other, 6, 100);

  // Removing both children clears _sortedCache immediately
  child.remove();
  assert.equal(parent._sortedCache, null);
  parent.add(child);
  app.step(16);

  const xBeforeDestroy = child.x;
  const yBeforeDestroy = child.y;
  parent.destroy();
  assert.equal(scene.tweens.count, 0, 'descendant scene tweens must be killed');
  assert.equal(app.tweens.count, 0, 'descendant app tweens must be killed');
  assert.equal(parent._sortedCache, null, 'destroyed parent must not retain sortedCache');

  app.step(100);
  app.step(100);
  assert.equal(child.x, xBeforeDestroy, 'destroyed child must not be mutated by scene tween');
  assert.equal(child.y, yBeforeDestroy, 'destroyed child must not be mutated by app tween');
  assert.equal(scene.tweens.count, 0, 'juice chained callbacks must not spawn new tweens on destroyed node');

  app.destroy();
});

test('M1A: Scene2D unmounts once on App.destroy and kills subtree app tweens on switch', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const sceneA = new Scene2D();
  const nodeA = new Rect2D({ x: 0, y: 0, width: 40, height: 40 });
  sceneA.add(nodeA);

  let unmountCalls = 0;
  const origUnmount = sceneA.onUnmount.bind(sceneA);
  sceneA.onUnmount = () => {
    unmountCalls += 1;
    origUnmount();
  };

  app.mount(sceneA);
  app.tweens.to(nodeA, { x: 123 }, 100);

  const sceneB = new Scene2D();
  app.mount(sceneB);
  assert.equal(unmountCalls, 1, 'unmount called once on switch');
  assert.equal(sceneA.app, null, 'sceneA.app cleared after unmount');
  app.step(100);
  assert.equal(nodeA.x, 0, 'app tween targeting unmounted scene node must be killed');

  // Mount sceneA again and destroy app — onUnmount must run once, not twice
  app.mount(sceneA);
  assert.equal(unmountCalls, 1);
  app.destroy();
  assert.equal(unmountCalls, 2, 'app.destroy() + scene.dispose() must not double-unmount');
});

test('M1A: AssetLoader discards stale clear/unload/reload image loads and unbinds handlers', async () => {
  const created = [];
  const host = {
    createImage() {
      const img = { id: created.length + 1, onload: null, onerror: null, _src: '' };
      Object.defineProperty(img, 'src', {
        get() { return this._src; },
        set(val) { this._src = val; },
      });
      created.push(img);
      return img;
    },
  };

  const loader = new AssetLoader(host);

  // Case 1: clear() while loading
  const p1 = loader.load({ hero: 'hero-v1.png' });
  const img1 = created[0];
  loader.clear();
  img1.onload();
  await p1;
  assert.equal(loader.has('hero'), false, 'stale image after clear() must not populate cache');
  assert.equal(img1.onload, null);
  assert.equal(img1.onerror, null);

  // Case 2: unload() + reload same key; newer load finishes before older load
  const pOld = loader.load({ icon: 'icon-old.png' });
  const imgOld = created[1];
  loader.unload('icon');
  const pNew = loader.load({ icon: 'icon-new.png' });
  const imgNew = created[2];

  imgNew.onload();
  await pNew;
  assert.equal(loader.get('icon'), imgNew);

  imgOld.onload();
  await pOld;
  assert.equal(loader.get('icon'), imgNew, 'stale older load must not overwrite newer image');
  assert.equal(imgOld.onload, null);
  assert.equal(imgOld.onerror, null);
});

test('M1A: createAudioSynth disconnects nodes onended and does not close borrowed AudioContext', () => {
  let closed = false;
  let oscDisconnected = 0;
  let gainDisconnected = 0;
  let lastOsc = null;

  const borrowedAc = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createOscillator() {
      lastOsc = {
        type: 'sine',
        onended: null,
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() { oscDisconnected += 1; },
        start() {},
        stop() {},
      };
      return lastOsc;
    },
    createGain() {
      return {
        gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() { gainDisconnected += 1; },
      };
    },
    close() { closed = true; },
  };

  const synth = createAudioSynth({ audioContext: borrowedAc });
  synth.tone(440, { durationMs: 60 });
  assert.equal(typeof lastOsc.onended, 'function');
  lastOsc.onended();
  assert.equal(oscDisconnected, 1);
  assert.equal(gainDisconnected, 1);
  assert.equal(lastOsc.onended, null);

  synth.dispose();
  assert.equal(closed, false, 'borrowed AudioContext must not be closed by synth.dispose()');
});

test('pop and shake finish independently and preserve unrelated movement', () => {
  for (const shakeFirst of [true, false]) {
    const scene = new Scene2D();
    const juice = createJuice(scene);
    const node = new Node2D({ x: 100 });
    scene.add(node);
    scene.tweens.to(node, { y: 50 }, 500);
    const pop = () => juice.pop(node);
    const shake = () => juice.shake(node, 10, 100);
    (shakeFirst ? shake : pop)();
    scene.tweens.update(shakeFirst ? 25 : 65);
    (shakeFirst ? pop : shake)();
    for (let i = 0; i < 10; i++) scene.tweens.update(100);
    assert.deepEqual([node.x, node.y, node.scaleX, node.scaleY], [100, 50, 1, 1]);
  }
});
