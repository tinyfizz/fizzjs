// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/core/index.js';
import {
  ProgressBar2D,
  Rect2D,
  Scene2D,
  drawRoundedRectPath,
} from '../src/2d/index.js';
import { DPad2D, VirtualJoystick2D } from '../src/input/controls.js';
import { createHeadlessHost } from '../src/host/headless.js';

function createTestEnv() {
  const host = createHeadlessHost({ width: 360, height: 780, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  app.mount(scene);
  app.start();
  return { host, app, scene };
}

test('Node2D.onSwipe detects cardinal direction once per gesture and respects threshold', () => {
  const { host, app, scene } = createTestEnv();
  const board = new Rect2D({ x: 360, y: 780, width: 400, height: 400, anchor: 'center', interactive: true });
  const events = [];
  board.onSwipe((evt) => events.push(evt), 20);
  scene.add(board);
  host.advanceFrame(16.67);

  // Move below threshold: should not fire
  const p0 = app.layout.designToScreen(360, 780);
  const pSmall = app.layout.designToScreen(370, 780);
  const pRight = app.layout.designToScreen(400, 785);
  const pFurther = app.layout.designToScreen(460, 785);

  host.simulatePointer('down', p0.x, p0.y);
  host.simulatePointer('move', pSmall.x, pSmall.y);
  assert.equal(events.length, 0);

  // Move past threshold: fires once
  host.simulatePointer('move', pRight.x, pRight.y);
  assert.equal(events.length, 1);
  assert.equal(events[0].direction, 'right');
  assert.ok(Math.abs(events[0].startLocalX) < 0.01);
  assert.ok(Math.abs(events[0].startLocalY) < 0.01);

  // Continuing drag in same gesture must NOT fire a second swipe
  host.simulatePointer('move', pFurther.x, pFurther.y);
  assert.equal(events.length, 1);

  host.simulatePointer('up', pFurther.x, pFurther.y);

  // New gesture swiping up
  const pUp = app.layout.designToScreen(360, 720);
  host.simulatePointer('down', p0.x, p0.y);
  host.simulatePointer('move', pUp.x, pUp.y);
  host.simulatePointer('up', pUp.x, pUp.y);
  assert.equal(events.length, 2);
  assert.equal(events[1].direction, 'up');

  app.destroy();
});

test('ProgressBar2D clamps value to [0, 1] and draws track and fill safely', () => {
  const { host, app, scene } = createTestEnv();
  const bar = new ProgressBar2D({ x: 100, y: 100, width: 200, height: 16, value: 1.8 });
  assert.equal(bar.value, 1);
  bar.value = -0.5;
  assert.equal(bar.value, 0);
  bar.value = Number.NaN;
  assert.equal(bar.value, 0);
  bar.value = 0.5;
  assert.equal(bar.value, 0.5);

  scene.add(bar);
  host.advanceFrame(16.67);
  const fills = host.ctx.ops.filter((op) => op.op === 'fill');
  assert.ok(fills.length >= 2);
  assert.equal(typeof drawRoundedRectPath, 'function');

  app.destroy();
});

test('VirtualJoystick2D applies dead zone, clamps vector, and resets on pointer up', () => {
  const { host, app, scene } = createTestEnv();
  const emitted = [];
  const joy = new VirtualJoystick2D({
    x: 200,
    y: 1200,
    radius: 80,
    deadZone: 0.2,
    onChange: (e) => emitted.push(e),
  });
  scene.hud.add(joy);
  host.advanceFrame(16.67);

  // Small tap near center (inside dead zone)
  const center = app.layout.designToScreen(200, 1200);
  const tiny = app.layout.designToScreen(205, 1200);
  host.simulatePointer('down', center.x, center.y);
  host.simulatePointer('move', tiny.x, tiny.y);
  assert.equal(joy.vectorX, 0);
  assert.equal(joy.vectorY, 0);

  // Drag far to the right (clamped to strength 1)
  const farRight = app.layout.designToScreen(350, 1200);
  host.simulatePointer('move', farRight.x, farRight.y);
  assert.ok(joy.vectorX > 0.99 && joy.vectorX <= 1.001);
  assert.ok(Math.abs(joy.vectorY) < 0.01);
  assert.equal(joy.active, true);

  // Release resets to zero
  host.simulatePointer('up', farRight.x, farRight.y);
  assert.equal(joy.active, false);
  assert.equal(joy.vectorX, 0);
  assert.equal(joy.vectorY, 0);
  assert.equal(emitted[emitted.length - 1].strength, 0);

  app.destroy();
});

test('DPad2D tracks cardinal direction across down/drag and resets on pointer up', () => {
  const { host, app, scene } = createTestEnv();
  const dirs = [];
  const dpad = new DPad2D({
    x: 180,
    y: 1260,
    size: 180,
    onDirection: (d) => dirs.push(d),
  });
  scene.hud.add(dpad);
  host.advanceFrame(16.67);

  const left = app.layout.designToScreen(120, 1260);
  const down = app.layout.designToScreen(180, 1320);

  host.simulatePointer('down', left.x, left.y);
  assert.equal(dpad.direction, 'left');

  host.simulatePointer('move', down.x, down.y);
  assert.equal(dpad.direction, 'down');

  host.simulatePointer('up', down.x, down.y);
  assert.equal(dpad.direction, null);
  assert.deepEqual(dirs, ['left', 'down', null]);

  app.destroy();
});
