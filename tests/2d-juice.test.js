// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from '../src/core/index.js';
import { CustomNode2D, NineSlice, Scene2D, Text2D } from '../src/2d/index.js';
import { createJuice } from '../src/juice/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

test('Scene2D hit testing, NineSlice, CustomNode2D, Text2D, and createJuice work end-to-end', async () => {
  const host = createHeadlessHost({ width: 360, height: 780, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });

  await app.assets.load({ 'ui/btn': 'btn.png' });

  const scene = new Scene2D({ background: '#101218' });
  const juice = createJuice(scene);

  let customDrawn = 0;
  const board = new CustomNode2D({
    x: 360,
    y: 500,
    width: 400,
    height: 400,
    anchor: [0.5, 0.5],
    draw() {
      customDrawn += 1;
    },
  });

  let taps = 0;
  const button = new NineSlice({
    texture: app.assets.get('ui/btn'),
    slice: [12, 12, 12, 12],
    x: 360,
    y: 1000,
    width: 300,
    height: 100,
    anchor: [0.5, 0.5],
  });

  const label = new Text2D({
    text: 'Tap Me Now',
    x: 360,
    y: 1000,
    fontSize: 36,
    maxWidth: 100,
    autoFit: true,
    align: 'center',
  });

  button.onTap((pt) => {
    taps += 1;
    juice.pop(button);
    juice.burst(pt, { count: 8 });
    juice.floatText(pt, '+10');
    juice.shake(scene.camera, 8, 120);
  });

  scene.add(board, button, label);

  let readyFired = false;
  app.afterNextRender(() => {
    readyFired = true;
  });

  app.mount(scene);
  app.start();
  host.advanceFrame(16);

  assert.equal(readyFired, true);
  assert.equal(customDrawn, 1);

  // Convert design center of button (360, 1000) to screen coords and simulate tap
  const screenPt = app.layout.designToScreen(360, 1000);
  host.simulateTap(screenPt.x, screenPt.y);

  assert.equal(taps, 1);
  assert.equal(juice.particles.activeCount, 8);

  // Advance frames to verify tween, particle, and camera shake updates
  host.advanceFrame(40);
  assert.notEqual(button.scaleX, 1);

  // NineSlice with texture should have issued 9 drawImage calls per rendered frame
  const drawImageCalls = host.ctx.ops.filter((o) => o.op === 'drawImage');
  assert.ok(drawImageCalls.length >= 9);

  app.destroy();
});
