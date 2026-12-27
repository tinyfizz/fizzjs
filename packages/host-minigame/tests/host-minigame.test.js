// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createMinigameHost } from '../src/index.js';
import { createDouyinStationHost, createStationBridgeHost } from '../src/douyin-station.js';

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
