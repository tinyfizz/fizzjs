// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp, Ease, SafeLayout, TweenManager } from '../src/core/index.js';
import { Scene2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

test('TweenManager interpolates values, honors cancel(), and clears on scene unmount', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });

  const sceneA = new Scene2D();
  const target = { x: 0, scaleX: 1 };
  let completed = 0;

  const h1 = sceneA.tweens.to(target, { x: 100 }, 100, Ease.linear).onComplete(() => {
    completed += 1;
  });

  app.mount(sceneA);
  app.start();
  host.advanceFrame(50);
  assert.ok(Math.abs(target.x - 50) < 1, `expected x ~50, got ${target.x}`);
  assert.equal(h1.active, true);

  host.advanceFrame(60);
  assert.equal(target.x, 100);
  assert.equal(completed, 1);

  // Cancel must not fire completion
  let cancelledCb = 0;
  const h2 = sceneA.tweens.to(target, { scaleX: 2 }, 200).onComplete(() => {
    cancelledCb += 1;
  });
  h2.cancel();
  host.advanceFrame(250);
  assert.equal(cancelledCb, 0);

  // Mounting a new scene must clear old scene tweens
  sceneA.tweens.to(target, { x: 500 }, 300);
  assert.equal(sceneA.tweens.count, 1);
  app.mount(new Scene2D());
  assert.equal(sceneA.tweens.count, 0);

  app.destroy();
});

test('SafeLayout parses nested safeArea + avoidAreas and blocks taps inside avoidAreas', () => {
  const layout = new SafeLayout(720, 1560);
  layout.updateViewport(390, 844, 2);
  layout.updateSafeArea({
    safeArea: { left: 0, top: 40, right: 390, bottom: 800 },
    avoidAreas: [{ left: 320, top: 420, right: 390, bottom: 720 }],
  });

  const safe = layout.getSafeRect();
  assert.ok(safe.top > 0);
  assert.ok(safe.bottom < 1560);

  // Left unobstructed point should be interactive
  const leftPt = layout.screenToDesign(60, 500);
  assert.equal(layout.isPointInteractive(leftPt.x, leftPt.y), true);

  // Right avoid-area point should be rejected
  const rightPt = layout.screenToDesign(360, 500);
  assert.equal(layout.isPointInteractive(rightPt.x, rightPt.y), false);

  // Centered band at avoid Y range should symmetrically narrow around center
  const band = layout.centeredBand(leftPt.y - 20, 80, 10);
  assert.ok(band.width < 720);
  assert.equal(Math.round(band.centerX), 360);
});

test('AssetLoader applies ThemeConfig texture overrides and supports unload/clear', async () => {
  const host = createHeadlessHost();
  const app = createApp({
    host,
    theme: {
      colors: { primary: '#ff6b35' },
      textures: { 'ui/btn': 'brand/btn-custom.png' },
    },
  });

  await app.assets.load({
    'ui/btn': 'default/btn.png',
    'ui/card': 'default/card.png',
  });

  assert.equal(app.assets.get('ui/btn').src, 'brand/btn-custom.png');
  assert.equal(app.assets.get('ui/card').src, 'default/card.png');
  assert.equal(app.assets.color('primary'), '#ff6b35');

  app.assets.unload('ui/btn');
  assert.equal(app.assets.has('ui/btn'), false);
  assert.equal(app.assets.has('ui/card'), true);

  app.assets.clear();
  assert.equal(app.assets.has('ui/card'), false);

  app.destroy();
});

test('Standalone TweenManager handles delay and killOf', () => {
  const tm = new TweenManager();
  const box = { y: 10 };
  let done = false;

  tm.delay(50).onComplete(() => {
    done = true;
  });
  tm.to(box, { y: 110 }, 100, Ease.linear);
  tm.killOf(box);
  tm.update(60);

  assert.equal(done, true);
  assert.equal(box.y, 10);
});
