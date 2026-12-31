// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createMinigameHost } from '../src/index.js';
import { createDouyinStationHost, createStationBridgeHost } from '../src/douyin-station.js';
import { createXiaohongshuHost, resolveXiaohongshuSafeArea } from '../src/xiaohongshu.js';

test('createMinigameHost auto-detects TikTok TTMinis.game API and stays zero-DOM', () => {
  const prev = globalThis.TTMinis;
  globalThis.TTMinis = {
    game: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    },
  };
  try {
    const host = createMinigameHost();
    assert.deepEqual(host.getViewport(), { width: 390, height: 844, dpr: 2 });
    assert.equal(host.ads, undefined, 'core HostAdapter must not expose ads');
    host.dispose();
  } finally {
    if (prev === undefined) delete globalThis.TTMinis;
    else globalThis.TTMinis = prev;
  }
});

test('createDouyinStationHost initializes cleanly with dy API', () => {
  const host = createDouyinStationHost({
    dy: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    },
    window: null,
    document: null,
  });
  assert.deepEqual(host.getViewport(), { width: 390, height: 844, dpr: 2 });
  host.dispose();
});

test('createDouyinStationHost and createStationBridgeHost implement exportImage via dy or toDataURL', async () => {
  const nativeCanvas = { width: 390, height: 844, getContext: () => ({}) };
  const dyHost = createDouyinStationHost({
    dy: {
      createCanvas: () => nativeCanvas,
      getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
      canvasToTempFilePath({ success }) {
        success({ tempFilePath: 'dy://tmp/poster.png' });
      },
    },
    window: null,
    document: null,
  });
  assert.equal(await dyHost.exportImage(), 'dy://tmp/poster.png');
  dyHost.dispose();

  const bridgeHost = createStationBridgeHost({
    canvas: { width: 720, height: 1560, toDataURL: (t) => `data:${t};base64,OK` },
    dpr: 2,
  });
  assert.equal(await bridgeHost.exportImage({ type: 'image/jpeg' }), 'data:image/jpeg;base64,OK');
  bridgeHost.dispose();
});

test('createXiaohongshuHost provides default top safe inset and capsule avoid area', () => {
  const listeners = new Map();
  const fakeWin = {
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 3,
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type) { listeners.delete(type); },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };
  const canvas = { width: 390, height: 844, clientWidth: 390, clientHeight: 844 };

  const host = createXiaohongshuHost({ canvas, window: fakeWin, document: null });
  const snap = host.getSafeArea();
  assert.deepEqual(snap.safeArea, { left: 0, top: 88, right: 390, bottom: 844 });
  assert.equal(snap.avoidAreas.length, 1);
  assert.deepEqual(snap.avoidAreas[0], { left: 290, top: 44, right: 378, bottom: 76 });

  let notified = null;
  host.onSafeAreaChange((next) => { notified = next; });
  canvas.clientWidth = 430;
  canvas.clientHeight = 932;
  listeners.get('resize')?.();
  assert.deepEqual(notified.safeArea, { left: 0, top: 88, right: 430, bottom: 932 });
  assert.deepEqual(notified.avoidAreas[0], { left: 330, top: 44, right: 418, bottom: 76 });
  host.dispose();
});

test('resolveXiaohongshuSafeArea prefers xhs runtime menuButton and systemInfo metrics', () => {
  const snap = resolveXiaohongshuSafeArea(
    { width: 390, height: 844 },
    {
      xhs: {
        getSystemInfoSync: () => ({
          statusBarHeight: 47,
          safeArea: { left: 0, top: 47, right: 390, bottom: 810 },
        }),
        getMenuButtonBoundingClientRect: () => ({
          left: 291,
          top: 51,
          right: 378,
          bottom: 83,
          width: 87,
          height: 32,
        }),
      },
    },
  );
  assert.deepEqual(snap.safeArea, { left: 0, top: 87, right: 390, bottom: 810 });
  assert.deepEqual(snap.avoidAreas, [{ left: 291, top: 51, right: 378, bottom: 83 }]);
});

test('resolveXiaohongshuSafeArea keeps fallback topInset when Android WebView reports zero safeArea without menuButton', () => {
  const snap = resolveXiaohongshuSafeArea(
    { width: 390, height: 844 },
    {
      xhs: {
        getSystemInfoSync: () => ({
          statusBarHeight: 0,
          safeArea: { left: 0, top: 0, width: 390, height: 844 },
        }),
      },
    },
  );
  assert.deepEqual(snap.safeArea, { left: 0, top: 88, right: 390, bottom: 844 });
  assert.equal(snap.avoidAreas.length, 1);
});
