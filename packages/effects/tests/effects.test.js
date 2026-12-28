// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from 'fizzjs/core';
import { Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createHitStop, createOffscreenMask, ScreenFX2D, Trail2D } from '../src/index.js';

test('createHitStop auto-recovers via app beforeTick even when timeScale is 0', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, timeScale: 0.8 });
  const scene = new Scene2D();
  app.mount(scene);

  const hitStop = app.track(createHitStop(app));
  hitStop.trigger(50, 0);
  assert.equal(app.timeScale, 0);
  assert.equal(hitStop.active, true);

  // Overlapping trigger preserves original 0.8 scale
  hitStop.trigger(80, 0.05);
  assert.equal(app.timeScale, 0.05);

  app.step(40);
  assert.equal(hitStop.active, true);
  app.step(50);
  assert.equal(hitStop.active, false);
  assert.equal(app.timeScale, 0.8);

  app.destroy();
});

test('multiple createHitStop controllers on the same app arbitrate without freezing timeScale', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, timeScale: 1 });
  app.mount(new Scene2D());

  const a = app.track(createHitStop(app));
  const b = app.track(createHitStop(app));

  a.trigger(20, 0);
  b.trigger(60, 0);
  assert.equal(app.timeScale, 0);

  app.step(20);
  assert.equal(a.active, false);
  assert.equal(b.active, true);
  assert.equal(app.timeScale, 0, 'timeScale stays at 0 while B is still active');

  app.step(40);
  assert.equal(b.active, false);
  assert.equal(app.timeScale, 1, 'timeScale restores cleanly to 1 after both controllers finish');

  app.destroy();
});

test('Trail2D extends Node2D, uses zero-GC ring buffer, and renders in Scene2D', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const scene = new Scene2D();
  const trail = new Trail2D({ maxPoints: 3, lifeMs: 100, lineWidth: 10 });
  scene.add(trail);
  app.mount(scene);

  trail.push(0, 0);
  trail.push(10, 10);
  trail.push(20, 20);
  trail.push(30, 30);
  assert.equal(trail.length, 3, 'ring buffer clamps to maxPoints');
  assert.equal(trail.blendMode, 'lighter');

  host.ctx.ops.length = 0;
  app.step(16);
  assert.ok(host.ctx.ops.some((o) => o.op === 'stroke'), 'Trail2D renders automatically inside Scene2D');

  app.step(100);
  assert.equal(trail.length, 0, 'points expire automatically via _update');
  app.destroy();
});

test('ScreenFX2D auto-sizes to viewport inside scene.hud and decays flash', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  const fx = new ScreenFX2D();
  scene.hud.add(fx);
  app.mount(scene);

  fx.flash('#ffffff', 80, 0.6);
  fx.vignette({ color: 'rgba(0,0,0,0.8)', strength: 0.4 });
  app.step(16);
  assert.equal(fx.width, 390);
  assert.equal(fx.height, 844);

  app.step(80);
  assert.equal(fx._flashLife, 0);
  app.destroy();
});

test('createOffscreenMask uses safe destination-in/source-in compositing and degrades cleanly', () => {
  assert.equal(createOffscreenMask({}, 100, 100), null);

  const modes = [];
  const mockCtx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    set globalCompositeOperation(v) { modes.push(v); },
  };
  const mask = createOffscreenMask({
    createOffscreenCanvas: (w, h) => ({ width: w, height: h, getContext: () => mockCtx }),
  }, 64, 64);

  mask.apply(() => {}, () => {}, 'destination-in');
  assert.deepEqual(modes, ['source-over', 'destination-in']);
  mask.dispose();
  assert.equal(mask.canvas.width, 0);
});

test('HitStop integrates partial frames across overlapping expirations', t => {
  const app = createApp({ host: createHeadlessHost(), timeScale: 0.8 });
  t.after(() => app.destroy());
  let elapsed = 0;
  app.mount({ update(dt) { elapsed += dt; } });
  const hold = app.track(createHitStop(app));
  const slow = app.track(createHitStop(app));
  hold.trigger(60, 0);
  slow.trigger(80, 0.5);
  app.step(60);
  assert.equal(elapsed, 0);
  app.step(40);
  assert.equal(elapsed, 26);
  assert.equal(app.timeScale, 0.8);
  hold.dispose();
  hold.trigger(10, 0);
  assert.equal(app.timeScale, 0.8);
});

test('HitStop does not speed up timeScale above baseScale when already frozen or slower', (t) => {
  const app = createApp({ host: createHeadlessHost(), timeScale: 0 });
  t.after(() => app.destroy());
  app.mount(new Scene2D());
  const hitStop = app.track(createHitStop(app));
  hitStop.trigger(50, 0.05);
  assert.equal(app.timeScale, 0, 'must not raise timeScale from 0 to 0.05');
  app.step(60);
  assert.equal(app.timeScale, 0);
});

test('a throwing mask callback cannot leak the compositing state', () => {
  let depth = 0;
  const ctx = {
    save() { depth++; },
    restore() { depth--; },
    setTransform() {},
    clearRect() {},
  };
  const mask = createOffscreenMask({ createOffscreenCanvas: () => ({ getContext: () => ctx }) }, 32, 32);
  const fail = () => { throw new Error('invalid mask'); };
  const draw = () => {};
  assert.throws(() => mask.apply(draw, fail), /invalid mask/);
  assert.throws(() => mask.apply(fail, draw), /invalid mask/);
  mask.apply(draw, draw);
  assert.equal(depth, 0);
});
