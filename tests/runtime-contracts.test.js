// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, EventBus } from '../src/core/index.js';
import { Scene2D, Node2D, Button2D, Rect2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { makeDraggable } from '../src/dnd/index.js';

function fixture(t, opts = {}) {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844, ...opts });
  t.after(() => app.destroy());
  const scene = new Scene2D();
  app.mount(scene);
  return { host, app, scene };
}
test('a fixed-step scene replacement has the same outcome across frame boundaries', (t) => {
  function run(steps) {
    const { app, scene } = fixture(t, { fixedStepMs: 10 });
    const next = new Scene2D();
    const log = [];
    scene.onUpdate = () => log.push('A');
    next.onUpdate = () => log.push('B');
    scene.after(10, () => app.replaceScene(next));
    scene.after(20, () => log.push('old reward'));
    steps.forEach((ms) => app.step(ms));
    return log;
  }
  assert.deepEqual(run([30]), run([10, 10, 10]));
});
test('destroying a tween target from its first setter cancels remaining writes', (t) => {
  const { app, scene } = fixture(t);
  class Limited extends Node2D {
    get life() {
      return 1;
    }
    set life(value) {
      if (value <= 0) this.destroy();
    }
  }
  const node = new Limited();
  scene.add(node);
  scene.tweens.to(node, { life: 0, alpha: 0 }, 10);
  app.step(10);
  assert.equal(node.destroyed, true);
  assert.equal(node.alpha, 1);
});
test('once runs once when sceneChange is delivered recursively', (t) => {
  const { app } = fixture(t);
  const a = new Scene2D(),
    b = new Scene2D();
  let count = 0;
  app.on('sceneChange', (s) => {
    if (s === a) app.mount(b);
  });
  app.once('sceneChange', () => count++);
  app.mount(a);
  assert.equal(count, 1);
});
test('clearing the safe area removes old pointer exclusions', (t) => {
  const { host, app } = fixture(t);
  host.setSafeArea({
    safeArea: { left: 0, top: 60, right: 390, bottom: 844 },
    avoidAreas: [{ left: 10, top: 90, right: 80, bottom: 150 }],
  });
  assert.equal(app.layout.isPointInteractive(40, 110), false);
  host.setSafeArea(null);
  assert.equal(app.layout.isPointInteractive(40, 110), true);
  assert.equal(app.layout.getAvoidRects().length, 0);
});
test('visibility loss releases button ownership in externally driven mode', (t) => {
  const { host, app, scene } = fixture(t);
  let taps = 0;
  scene.add(new Button2D({ width: 120, height: 80, onTap: () => taps++ }));
  app.step(16);
  host.simulatePointer('down', 30, 30, 5);
  host.setVisible(false);
  host.setVisible(true);
  host.simulateTap(30, 30, 6);
  assert.equal(taps, 1);
});
test('a newly mounted scene cannot report ready before its first draw', (t) => {
  const { app, scene } = fixture(t);
  const b = new Scene2D();
  const log = [];
  app.on('afterRender', () => log.push(app.scene === scene ? 'A' : 'B'));
  app.once('afterRender', () => app.replaceScene(b));
  const mount = b.onMount.bind(b);
  b.onMount = (a) => {
    mount(a);
    a.afterNextRender(() => log.push('ready B'));
  };
  app.step(16);
  app.step(16);
  assert.deepEqual(log, ['A', 'B', 'ready B']);
});
test('a scene being disposed cannot become the active scene', (t) => {
  const { app, scene } = fixture(t);
  scene.trackMount(() => app.mount(scene));
  app.replaceScene(new Scene2D());
  assert.notEqual(app.scene?.destroyed, true);
});
test('remove then destroy cancels both app and scene tweens', (t) => {
  const { app, scene } = fixture(t);
  const n = new Node2D();
  scene.add(n);
  scene.tweens.to(n, { x: 111 }, 20);
  app.tweens.to(n, { y: 222 }, 20);
  n.remove();
  n.destroy();
  app.step(25);
  assert.deepEqual([n.x, n.y], [0, 0]);
});
test('a paused drag resets after unmount and remount', (t) => {
  const { app, host, scene } = fixture(t);
  const node = new Rect2D({ x: 50, y: 50, width: 50, height: 50 });
  scene.add(node);
  makeDraggable(node, { tweens: scene.tweens });
  host.simulatePointer('down', 55, 55, 1);
  host.simulatePointer('move', 155, 55, 1);
  app.pause();
  app.mount(new Scene2D());
  app.mount(scene);
  app.resume();
  for (let i = 0; i < 5; i++) app.step(100);
  assert.equal(node.x, 50);
});
test('an unmounted scene releases mount-scoped resources on disposal', () => {
  const s = new Scene2D();
  let calls = 0;
  s.trackMount(() => calls++);
  s.dispose();
  assert.equal(calls, 1);
});
test('self-removal during update does not skip the next live sibling', (t) => {
  const { app, scene } = fixture(t);
  const a = new Node2D(),
    b = new Node2D(),
    c = new Node2D();
  const log = [];
  a.onUpdate = () => {
    log.push('a');
    a.destroy();
  };
  b.onUpdate = () => log.push('b');
  c.onUpdate = () => log.push('c');
  scene.add(a, b, c);
  app.step(16);
  assert.deepEqual(log, ['a', 'b', 'c']);
});
test('zero-scale button should not consume taps while invisible', (t) => {
  const { host, app, scene } = fixture(t);
  let taps = 0;
  const btn = new Button2D({
    x: 50,
    y: 50,
    width: 100,
    height: 60,
    scale: 0,
    onTap() {
      taps++;
    },
  });
  scene.add(btn);
  app.step(16);
  host.simulateTap(60, 60);
  assert.equal(taps, 0);
});
test('mounting a new scene in onMount emits one change for the final scene', (t) => {
  const { app } = fixture(t);
  const next = new Scene2D(),
    log = [];
  app.on('sceneChange', (s) => {
    if (s === next) log.push('next');
  });
  app.mount({
    onMount() {
      app.mount(next);
    },
  });
  assert.equal(app.scene, next);
  assert.deepEqual(log, ['next']);
});
test('destroying inside first afterNextRender suppresses pending callbacks', (t) => {
  const { app } = fixture(t);
  let count = 0;
  app.afterNextRender(() => app.destroy());
  app.afterNextRender(() => count++);
  app.step(16);
  assert.equal(count, 0);
});

test('recursive emission cannot replay a consumed once handler', () => {
  const events = new EventBus();
  const log = [];
  events.on('event', (depth) => {
    if (depth === 0) events.emit('event', 1);
  });
  events.once('event', (depth) => log.push(depth));
  events.emit('event', 0);
  assert.deepEqual(log, [1]);
});
