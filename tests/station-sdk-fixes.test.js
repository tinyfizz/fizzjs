// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/core/index.js';
import { drawBoxSurface, Scene2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

function createRecordingContext() {
  const calls = [];
  const makeGrad = () => ({ addColorStop() {} });
  return {
    calls,
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    closePath() {},
    fill() { calls.push('fill'); },
    stroke() { calls.push('stroke'); },
    clearRect() { calls.push('clearRect'); },
    fillRect() { calls.push('fillRect'); },
    drawImage() { calls.push('drawImage'); },
    translate() {},
    scale() {},
    setTransform() {},
    clip() { calls.push('clip'); },
    createLinearGradient() {
      calls.push('createLinearGradient');
      return makeGrad();
    },
  };
}

test('createApp accepts host adapters providing getCanvas() without host.canvas property', () => {
  const base = createHeadlessHost({ width: 390, height: 761, dpr: 1 });
  const canvasOnlyGetterHost = {
    ...base,
    canvas: undefined,
    getCanvas() {
      return base.canvas;
    },
  };
  const app = createApp({ host: canvasOnlyGetterHost, designWidth: 720, designHeight: 1560 });
  assert.ok(app);
  app.destroy();
});

test('drawBoxSurface renders linear gradient fill and gloss highlight without calling ctx.clip()', () => {
  const ctx = createRecordingContext();
  drawBoxSurface(ctx, 10, 20, 240, 80, {
    fill: {
      type: 'linear',
      stops: [
        { offset: 0, color: '#38bdf8' },
        { offset: 1, color: '#0284c7' },
      ],
    },
    gloss: 0.2,
    radius: 20,
    stroke: '#ffffff',
    strokeWidth: 2,
  });
  assert.ok(ctx.calls.includes('createLinearGradient'));
  assert.ok(!ctx.calls.includes('clip'), 'gloss highlight must not call ctx.clip() for Douyin Station SDK compatibility');
});

test('Scene2D supports clear: false with transparent background and cover-fit image background', () => {
  const ctx = createRecordingContext();
  const layout = {
    physicalWidth: 390,
    physicalHeight: 761,
    designWidth: 720,
    designHeight: 1560,
    scale: 0.5,
    offsetX: 15,
    offsetY: 0,
  };

  const transparentScene = new Scene2D({ clear: false, background: 'transparent' });
  transparentScene._render(ctx, layout);
  assert.ok(!ctx.calls.includes('clearRect'));
  assert.ok(!ctx.calls.includes('fillRect'));

  const ctx2 = createRecordingContext();
  const imgScene = new Scene2D({
    clear: false,
    background: { type: 'image', image: { width: 360, height: 780 } },
  });
  imgScene._render(ctx2, layout);
  assert.ok(ctx2.calls.includes('drawImage'));
});
