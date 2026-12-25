// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createWebHost } from './web.js';

function normalizeSafeSnapshot(raw, vp) {
  if (!raw) return null;
  const sa = raw.safeArea || raw;
  const hasNested = raw.safeArea && typeof raw.safeArea === 'object';
  const left = Number(hasNested ? sa.left : 0) || 0;
  const top = Number(hasNested ? sa.top : 0) || 0;
  const right = Number(hasNested ? sa.right : vp.width) || vp.width;
  const bottom = Number(hasNested ? sa.bottom : vp.height) || vp.height;

  const avoidAreas = Array.isArray(raw.avoidAreas)
    ? raw.avoidAreas.map((a) => ({
        left: Number(a.left) || 0,
        top: Number(a.top) || 0,
        right: Number(a.right) || 0,
        bottom: Number(a.bottom) || 0,
      }))
    : [];

  return {
    safeArea: { left, top, right, bottom },
    avoidAreas,
  };
}

export function createDouyinStationHost(options) {
  const dy = options.dy;
  const baseHost = createWebHost(options);
  let latestSafeArea = null;
  const resizeHooks = new Set();
  let unwatchSafe = null;

  if (dy && typeof dy.watchSafeArea === 'function') {
    const off = dy.watchSafeArea((snapshot) => {
      latestSafeArea = normalizeSafeSnapshot(snapshot, baseHost.getViewport());
      const vp = baseHost.getViewport();
      resizeHooks.forEach((fn) => fn(vp));
    });
    if (typeof off === 'function') {
      unwatchSafe = off;
    }
  }

  return {
    canvas: baseHost.canvas,
    now: () => baseHost.now(),
    requestFrame: (cb) => baseHost.requestFrame(cb),
    cancelFrame: (id) => baseHost.cancelFrame(id),
    createImage: () => baseHost.createImage(),
    createOffscreenCanvas: (w, h) => baseHost.createOffscreenCanvas(w, h),
    getViewport: () => baseHost.getViewport(),
    getSafeArea() {
      return latestSafeArea;
    },
    onResize(fn) {
      resizeHooks.add(fn);
      const offBase = baseHost.onResize(fn);
      return () => {
        resizeHooks.delete(fn);
        offBase();
      };
    },
    onVisibilityChange(fn) {
      return baseHost.onVisibilityChange(fn);
    },
    onPointer(fn) {
      return baseHost.onPointer(fn);
    },
    dispose() {
      if (unwatchSafe) {
        unwatchSafe();
        unwatchSafe = null;
      }
      resizeHooks.clear();
      baseHost.dispose();
    },
  };
}
