// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/core/index.js';
import { Rect2D, Scene2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';
import { createStorage } from '../src/storage/index.js';
import { createDropZone, makeDraggable } from '../src/dnd/index.js';
import {
  aabbOverlap,
  checkStackBalance,
  circleOverlap,
  circleRectOverlap,
  predictTrajectory,
  stepBody,
} from '../src/physics/index.js';

test('fizzjs/storage works with HeadlessHost, namespace isolation, JSON, and MinigameHost sync API', () => {
  const host = createHeadlessHost();
  const sA = createStorage(host, { namespace: 'gameA' });
  const sB = createStorage(host, { namespace: 'gameB' });

  sA.set('best', '120');
  sA.setJSON('unlocks', ['cat', 'capybara']);
  sB.set('best', '5');

  assert.equal(sA.get('best'), '120');
  assert.deepEqual(sA.getJSON('unlocks'), ['cat', 'capybara']);
  assert.equal(sB.get('best'), '5');
  assert.equal(sA.get('missing', 'fallback'), 'fallback');

  // Clear gameA namespace only
  sA.clear();
  assert.equal(sA.get('best'), null);
  assert.equal(sB.get('best'), '5');

  // Minigame host storage bridge
  const mgStore = new Map();
  const mgHost = createMinigameHost({
    api: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
      getStorageSync: (k) => mgStore.get(k),
      setStorageSync: (k, v) => mgStore.set(k, v),
      removeStorageSync: (k) => mgStore.delete(k),
      clearStorageSync: () => mgStore.clear(),
    },
  });
  const sMg = createStorage(mgHost, { namespace: 'pet' });
  sMg.setJSON('score', { high: 99 });
  assert.deepEqual(sMg.getJSON('score'), { high: 99 });
  mgHost.dispose();
  host.dispose();

  // Namespaced clear() removes pre-existing keys via length/key(i)
  const backing = new Map([['app:old', '1'], ['other:keep', '2']]);
  const indexedStorage = {
    get length() { return backing.size; },
    key: (i) => Array.from(backing.keys())[i] ?? null,
    getItem: (k) => (backing.has(k) ? backing.get(k) : null),
    setItem: (k, v) => backing.set(k, String(v)),
    removeItem: (k) => backing.delete(k),
    clear: () => backing.clear(),
  };
  const sApp = createStorage({ storage: indexedStorage }, { namespace: 'app' });
  sApp.clear();
  assert.equal(backing.has('app:old'), false);
  assert.equal(backing.get('other:keep'), '2');
});

test('fizzjs/dnd lifts dragged node, highlights zone, snaps on drop, and tweens back on miss', () => {
  const host = createHeadlessHost({ width: 360, height: 780, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  app.mount(scene);
  app.start();

  const events = [];
  const slot = new Rect2D({ x: 500, y: 780, width: 140, height: 140, anchor: 'center', fill: '#334155' });
  const cup = new Rect2D({ x: 200, y: 780, width: 80, height: 80, anchor: 'center', fill: '#f97316', zIndex: 10 });
  scene.add(slot, cup);

  const zone = createDropZone(slot, {
    id: 'counter',
    accept: (d) => d && d.kind === 'tea',
    onEnter: () => events.push('enter'),
    onLeave: () => events.push('leave'),
    onDrop: () => events.push('zone-drop'),
  });

  makeDraggable(cup, {
    data: { kind: 'tea' },
    zones: [zone],
    tweens: scene.tweens,
    returnDurationMs: 100,
    onDrop: () => events.push('drag-drop'),
    onCancel: () => events.push('cancel'),
  });

  host.advanceFrame(16.67);

  // 1. Drop onto empty area -> cancels and tweens back to origin (200, 780)
  const pStart = app.layout.designToScreen(200, 780);
  const pMiss = app.layout.designToScreen(260, 500);
  host.simulatePointer('down', pStart.x, pStart.y);
  assert.equal(cup.zIndex, 1000);
  host.simulatePointer('move', pMiss.x, pMiss.y);
  host.simulatePointer('up', pMiss.x, pMiss.y);
  assert.equal(cup.zIndex, 10);
  assert.deepEqual(events, ['cancel']);
  host.advanceFrame(120);
  assert.ok(Math.abs(cup.x - 200) < 1 && Math.abs(cup.y - 780) < 1);

  // 2. Drag into miss, re-drag mid-return tween -> origin remains (200, 780)
  host.simulatePointer('down', pStart.x, pStart.y);
  host.simulatePointer('move', pMiss.x, pMiss.y);
  host.simulatePointer('up', pMiss.x, pMiss.y);
  host.advanceFrame(40); // mid-tween
  const pMid = app.layout.designToScreen(cup.x, cup.y);
  host.simulatePointer('down', pMid.x, pMid.y);
  host.simulatePointer('move', pMiss.x, pMiss.y);
  host.simulatePointer('up', pMiss.x, pMiss.y);
  host.advanceFrame(120);
  assert.ok(Math.abs(cup.x - 200) < 1 && Math.abs(cup.y - 780) < 1);

  // 3. Drag into drop zone -> snaps to slot center (500, 780)
  const pTarget = app.layout.designToScreen(500, 780);
  host.simulatePointer('down', pStart.x, pStart.y);
  host.simulatePointer('move', pTarget.x, pTarget.y);
  host.simulatePointer('up', pTarget.x, pTarget.y);
  assert.ok(Math.abs(cup.x - 500) < 1 && Math.abs(cup.y - 780) < 1);
  assert.deepEqual(events, ['cancel', 'cancel', 'cancel', 'enter', 'leave', 'zone-drop', 'drag-drop']);

  app.destroy();
});

test('fizzjs/physics covers overlaps, body bounce/grounding, trajectory prediction, and stack balance', () => {
  assert.equal(aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.equal(aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 20, w: 5, h: 5 }), false);
  assert.equal(circleOverlap({ x: 0, y: 0, r: 5 }, { x: 8, y: 0, r: 5 }), true);
  assert.equal(circleOverlap({ x: 0, y: 0, r: 5 }, { x: 12, y: 0, r: 5 }), false);
  assert.equal(circleRectOverlap({ x: 15, y: 5, r: 6 }, { x: 0, y: 0, w: 10, h: 10 }), true);

  // Body falls and bounces on floor
  const ball = { x: 100, y: 0, vx: 100, vy: 0 };
  let sawBounce = false;
  for (let i = 0; i < 60; i++) {
    const r = stepBody(ball, 16.67, { gravity: 1400, bounce: 0.5, radius: 10, bounds: { left: 0, right: 300, bottom: 200 } });
    if (r.bounced) sawBounce = true;
  }
  assert.equal(sawBounce, true);
  assert.ok(ball.y <= 190.1);

  // Parabolic trajectory points curve downward under gravity
  const pts = predictTrajectory({ x: 0, y: 100, vx: 200, vy: -300 }, { gravity: 1000, steps: 6, stepMs: 100 });
  assert.equal(pts.length, 6);
  assert.ok(pts[0].y < 100);
  assert.ok(pts[5].x > pts[0].x);

  // Stack balance (e.g. capybara orange stacking)
  assert.equal(checkStackBalance([{ x: 100, width: 80 }, { x: 110, width: 40 }]).balanced, true);
  const tipped = checkStackBalance([{ x: 100, width: 40 }, { x: 135, width: 30 }]);
  assert.equal(tipped.balanced, false);
  assert.equal(tipped.tipIndex, 1);
  assert.ok(tipped.overhang > 0);
});
