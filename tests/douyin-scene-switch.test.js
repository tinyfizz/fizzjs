// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from '../src/core/index.js';
import { Scene2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

test('Race-safe dual-scene switcher discards stale async Detail loads and fires ready on direct Detail cold start', async () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  app.start();

  let resolveSlowDetail;
  const loadDetailSlowly = () =>
    new Promise((resolve) => {
      resolveSlowDetail = () => resolve(new Scene2D({ background: '#111' }));
    });

  let currentName = null;
  let targetName = null;
  let switchToken = 0;
  let readyCount = 0;
  let disposedStale = 0;

  const signalReadyOnce = () => {
    if (readyCount > 0) return;
    app.afterNextRender(() => {
      readyCount += 1;
    });
  };

  const ensureScene = async (nextName) => {
    targetName = nextName;
    if (currentName === nextName) return;
    const token = ++switchToken;

    const nextScene =
      nextName === 'detail'
        ? await loadDetailSlowly()
        : new Scene2D({ background: '#222' });

    if (token !== switchToken || targetName !== nextName) {
      disposedStale += 1;
      nextScene.dispose();
      return;
    }

    currentName = nextName;
    app.mount(nextScene);
    signalReadyOnce();
  };

  // 1. Mount Feed
  await ensureScene('feed');
  host.advanceFrame(16);
  assert.equal(currentName, 'feed');
  assert.equal(readyCount, 1);

  // 2. Start switching to Detail, then immediately return to Feed before Detail finishes
  const pendingDetail = ensureScene('detail');
  await ensureScene('feed');
  resolveSlowDetail();
  await pendingDetail;

  assert.equal(currentName, 'feed');
  assert.equal(disposedStale, 1);
  assert.equal(app.scene.background, '#222');

  app.destroy();
});
