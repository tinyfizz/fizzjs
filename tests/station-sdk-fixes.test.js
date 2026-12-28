// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp, TweenManager } from '../src/core/index.js';
import { buildLinearGradient, Button2D, drawBoxSurface, Scene2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createDouyinStationHost } from '../packages/host-minigame/src/douyin-station.js';
import { ParticlePool } from '../src/juice/particles.js';

function createRecordingContext() {
  const calls = [];
  const makeGrad = () => ({ addColorStop() {} });
  return {
    calls,
    globalAlpha: 1,
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    closePath() {},
    fill() { calls.push('fill'); },
    stroke() { calls.push('stroke'); },
    clearRect() { calls.push('clearRect'); },
    fillRect() { calls.push('fillRect'); },
    drawImage() { calls.push('drawImage'); },
    fillText() {},
    strokeText() {},
    measureText: (t) => ({ width: String(t || '').length * 10 }),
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

test('createApp accepts pointer events with x/y fallback when clientX/clientY are omitted', () => {
  const base = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  let pointerCb = null;
  const host = {
    ...base,
    onPointer(fn) {
      pointerCb = fn;
      return () => { pointerCb = null; };
    },
  };
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  let tapped = false;
  const btn = new Button2D({ x: 360, y: 780, width: 240, height: 80, text: 'Go', onTap: () => { tapped = true; } });
  scene.hud.add(btn);
  app.mount(scene);
  app.step(16);

  // Send x/y instead of clientX/clientY
  pointerCb({ type: 'down', x: 360, y: 780, id: 1 });
  pointerCb({ type: 'up', x: 360, y: 780, id: 1 });
  assert.equal(tapped, true);

  // NaN / undefined coordinates are ignored safely
  pointerCb({ type: 'down' });
  app.destroy();
});

test('createApp subscribes to host.onSafeAreaChange and emits safeAreaChange', () => {
  const base = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  let safeCb = null;
  const host = {
    ...base,
    onSafeAreaChange(fn) {
      safeCb = fn;
      return () => { safeCb = null; };
    },
  };
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  let emitted = 0;
  app.on('safeAreaChange', () => { emitted += 1; });

  safeCb({ safeArea: { left: 20, top: 100, right: 700, bottom: 1400 }, avoidAreas: [] });
  assert.equal(emitted, 1);
  assert.equal(app.layout.getSafeRect().top, 100);
  app.destroy();
});

test('TweenManager preserves chained tweens created in onComplete and excludes cancelled tweens from count', () => {
  const tm = new TweenManager();
  const obj = { x: 0 };
  const h1 = tm.to(obj, { x: 10 }, 100);
  const h2 = tm.to({ y: 0 }, { y: 5 }, 100);
  h2.cancel();
  assert.equal(tm.count, 1);

  let chainedStarted = false;
  h1.onComplete(() => {
    chainedStarted = true;
    tm.to(obj, { x: 20 }, 100);
  });

  tm.update(100);
  assert.equal(chainedStarted, true);
  assert.equal(obj.x, 10, 'chained tween must not advance during the same frame it was spawned');
  assert.equal(tm.count, 1);

  tm.update(50);
  assert.ok(obj.x > 10 && obj.x < 20);
});

test('drawBoxSurface and buildLinearGradient render gradient + gloss without calling ctx.clip()', () => {
  const ctx = createRecordingContext();
  assert.equal(typeof buildLinearGradient, 'function');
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
  assert.equal(transparentScene.clearBeforeRender, false);
  transparentScene.add(new Button2D({ text: 'tmp' }));
  transparentScene.clear();
  assert.equal(transparentScene.children.length, 0, 'Scene2D.clear() must remain inherited Node2D.clear() method');
  transparentScene.render(ctx, layout);
  assert.ok(!ctx.calls.includes('clearRect'));
  assert.ok(!ctx.calls.includes('fillRect'));

  const ctx2 = createRecordingContext();
  const imgScene = new Scene2D({
    clear: false,
    background: { type: 'image', image: { width: 360, height: 780 } },
  });
  imgScene.render(ctx2, layout);
  assert.ok(ctx2.calls.includes('drawImage'));
});

test('createDouyinStationHost prefers PointerEvent when present, binds native onShow/onHide, and rewinds pooled audio', () => {
  const boundEvents = [];
  const canvas = {
    width: 390,
    height: 761,
    addEventListener(name) { boundEvents.push(name); },
    removeEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  };
  let onShowCb = null;
  let onHideCb = null;
  let seekCount = 0;
  const mockDy = {
    onShow(fn) { onShowCb = fn; },
    onHide(fn) { onHideCb = fn; },
    createInnerAudioContext: () => ({
      src: '',
      volume: 1,
      stop() {},
      seek() { seekCount += 1; },
      play() {},
      destroy() {},
    }),
  };

  const host = createDouyinStationHost({
    canvas,
    inputMode: 'dom',
    dy: mockDy,
    window: { PointerEvent: function PointerEvent() {}, ontouchstart: null },
    document: null,
  });

  assert.ok(boundEvents.includes('pointerdown'), 'should bind pointerdown even when ontouchstart exists');
  const visStates = [];
  host.onVisibilityChange((v) => visStates.push(v));
  onHideCb();
  onShowCb();
  assert.deepEqual(visStates, [false, true]);

  host.audio.playSfx('click.mp3');
  host.audio.playSfx('click.mp3');
  assert.equal(seekCount, 1);
  host.dispose();
});

test('ParticlePool._drawSelf preserves inherited ctx.globalAlpha', () => {
  const ctx = createRecordingContext();
  ctx.globalAlpha = 0.4;
  const pool = new ParticlePool();
  pool.burst({ x: 100, y: 100, count: 4 });
  pool._drawSelf(ctx);
  assert.equal(ctx.globalAlpha, 0.4);
});
