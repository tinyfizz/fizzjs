// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { Scene2D } from 'fizzjs/2d';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createStagePad } from '../examples/fizz-runway/stage-controls.js';

test('Runway rig drags aim without jumping or navigating and taps jump on release', (t) => {
  const host = createHeadlessHost({ width: 720, height: 1280, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1280 });
  t.after(() => app.destroy());
  const scene = new Scene2D();
  let feature = 'rig';
  const events = [];
  scene.add(createStagePad({
    feature: () => feature,
    aim: (x, y) => events.push(['aim', x, y]),
    navigate: (delta) => events.push(['navigate', delta]),
    jump: () => events.push(['jump']),
    trail: () => events.push(['trail']),
  }));
  app.mount(scene);
  app.start();
  host.advanceFrame(16);
  for (const x of [100, 600]) {
    host.simulatePointer('down', 360, 540);
    host.simulatePointer('move', x, 420);
    host.simulatePointer('up', x, 420);
    assert.deepEqual(events.splice(0), [['aim', 360, 540], ['aim', x, 420]]);
  }
  host.simulatePointer('down', 360, 540);
  assert.deepEqual(events.splice(0), [['aim', 360, 540]]);
  host.simulatePointer('up', 360, 540);
  assert.deepEqual(events.splice(0), [['jump']]);

  feature = 'motion';
  host.simulatePointer('down', 360, 540);
  host.simulatePointer('move', 100, 540);
  host.simulatePointer('up', 100, 540);
  assert.deepEqual(events, [['navigate', 1], ['trail']]);
});
