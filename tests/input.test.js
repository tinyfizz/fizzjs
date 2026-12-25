// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHeadlessHost } from '../src/host/headless.js';
import { createWebHost } from '../src/host/web.js';
import { createInput } from '../src/input/index.js';

test('createInput maps keyboard WASD/arrows/Enter/Esc with justPressed edge detection', () => {
  const host = createHeadlessHost();
  const input = createInput(host);
  const seen = [];
  input.onKey((e) => seen.push(`${e.type}:${e.code}`));

  let snap = input.read();
  assert.equal(snap.x, 0);
  assert.equal(snap.y, 0);
  assert.equal(snap.direction, null);
  assert.equal(snap.confirm, false);
  assert.equal(snap.confirmJustPressed, false);

  host.simulateKey('down', 'KeyD', 'd');
  host.simulateKey('down', 'KeyW', 'w');
  assert.equal(input.isDown('KeyD'), true);
  snap = input.read();
  assert.ok(snap.x > 0.7 && snap.x < 0.72);
  assert.ok(snap.y < -0.7 && snap.y > -0.72);

  host.simulateKey('up', 'KeyW', 'w');
  snap = input.read();
  assert.equal(snap.x, 1);
  assert.equal(snap.y, 0);
  assert.equal(snap.direction, 'right');

  host.simulateKey('down', 'Space', ' ');
  snap = input.read();
  assert.equal(snap.confirm, true);
  assert.equal(snap.confirmJustPressed, true);

  // Held on next frame: confirm is true, confirmJustPressed is false
  snap = input.read();
  assert.equal(snap.confirm, true);
  assert.equal(snap.confirmJustPressed, false);

  host.simulateKey('up', 'Space', ' ');
  assert.equal(input.read().confirm, false);
  assert.ok(seen.includes('down:KeyD'));

  input.dispose();
  host.dispose();
});

test('createInput reads gamepad analog stick, dead zone, d-pad, and A/B buttons', () => {
  const host = createHeadlessHost();
  const input = createInput(host, { deadZone: 0.2 });

  // Inside dead zone -> zero
  host.setGamepad({
    id: 'MockPad',
    connected: true,
    axes: [0.1, -0.05],
    buttons: [],
  });
  let snap = input.read();
  assert.equal(snap.gamepadConnected, true);
  assert.equal(snap.x, 0);
  assert.equal(snap.y, 0);
  assert.equal(snap.direction, null);

  // Full stick down + A button pressed
  host.setGamepad({
    id: 'MockPad',
    connected: true,
    axes: [0, 1],
    buttons: [true, false],
  });
  snap = input.read();
  assert.equal(snap.y, 1);
  assert.equal(snap.direction, 'down');
  assert.equal(snap.confirm, true);
  assert.equal(snap.confirmJustPressed, true);

  // D-pad left overrides stick
  const buttons = new Array(16).fill(false);
  buttons[14] = true; // left
  buttons[1] = true; // cancel
  host.setGamepad({ id: 'MockPad', connected: true, axes: [0, 1], buttons });
  snap = input.read();
  assert.equal(snap.x, -1);
  assert.equal(snap.y, 0);
  assert.equal(snap.direction, 'left');
  assert.equal(snap.cancel, true);
  assert.equal(snap.cancelJustPressed, true);

  input.dispose();
  host.dispose();
});

test('createWebHost binds pointer events even when ontouchstart exists, plus key and gamepad APIs', () => {
  const canvasListeners = new Map();
  const winListeners = new Map();
  const mockCanvas = {
    width: 390,
    height: 844,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    addEventListener: (name, fn) => canvasListeners.set(name, fn),
    removeEventListener: (name) => canvasListeners.delete(name),
  };
  const mockWin = {
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 2,
    ontouchstart: null,
    PointerEvent: function PointerEvent() {},
    addEventListener: (name, fn) => winListeners.set(name, fn),
    removeEventListener: (name) => winListeners.delete(name),
    navigator: {
      getGamepads: () => [
        { id: 'WebPad', connected: true, axes: [0.5, 0], buttons: [{ pressed: true }] },
      ],
    },
  };

  const host = createWebHost({ canvas: mockCanvas, window: mockWin, document: null });
  assert.equal(canvasListeners.has('pointerdown'), true);
  assert.equal(canvasListeners.has('touchstart'), false);
  assert.equal(winListeners.has('keydown'), true);

  const keys = [];
  host.onKey((e) => keys.push(e));
  winListeners.get('keydown')({ code: 'ArrowLeft', key: 'ArrowLeft', repeat: false });
  assert.deepEqual(keys, [{ type: 'down', code: 'ArrowLeft', key: 'ArrowLeft', repeat: false }]);

  const pad = host.getGamepad(0);
  assert.equal(pad.id, 'WebPad');
  assert.deepEqual(pad.axes, [0.5, 0]);
  assert.deepEqual(pad.buttons, [true]);

  host.dispose();
  assert.equal(canvasListeners.size, 0);
  assert.equal(winListeners.size, 0);
});
