// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createWebHost } from 'fizzjs/host/web';

const DEFAULT_TOP_INSET = 88;
const DEFAULT_CAPSULE_WIDTH = 88;
const DEFAULT_CAPSULE_HEIGHT = 32;
const DEFAULT_CAPSULE_TOP = 44;
const DEFAULT_CAPSULE_RIGHT = 12;

function toFinite(value, fallback = 0) {
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampRect(rect, width, height) {
  const left = Math.max(0, Math.min(width, toFinite(rect.left, 0)));
  const top = Math.max(0, Math.min(height, toFinite(rect.top, 0)));
  const right = Math.max(left, Math.min(width, toFinite(rect.right, width)));
  const bottom = Math.max(top, Math.min(height, toFinite(rect.bottom, height)));
  return { left, top, right, bottom };
}

function readRuntimeMetrics(xhs) {
  if (!xhs || typeof xhs !== 'object') return null;

  let sys = null;
  try {
    if (typeof xhs.getSystemInfoSync === 'function') sys = xhs.getSystemInfoSync();
  } catch (_err) {
    sys = null;
  }

  let menu = null;
  try {
    if (typeof xhs.getMenuButtonBoundingClientRect === 'function') {
      menu = xhs.getMenuButtonBoundingClientRect();
    }
  } catch (_err) {
    menu = null;
  }

  if (!sys && !menu) return null;
  return { sys, menu };
}

export function resolveXiaohongshuSafeArea(viewport, options = {}) {
  const width = Math.max(1, toFinite(viewport?.width, 390));
  const height = Math.max(1, toFinite(viewport?.height, 844));
  const win = options.window !== undefined ? options.window : globalThis;
  const xhs = options.xhs !== undefined ? options.xhs : (win && win.xhs ? win.xhs : null);

  const insets = options.safeInsets || {};
  const minTop = Math.max(0, toFinite(options.topInset, DEFAULT_TOP_INSET));
  const extraLeft = Math.max(0, toFinite(insets.left, toFinite(options.leftInset, 0)));
  const extraRight = Math.max(0, toFinite(insets.right, toFinite(options.rightInset, 0)));
  const extraBottom = Math.max(0, toFinite(insets.bottom, toFinite(options.bottomInset, 0)));
  const explicitTop = insets.top !== undefined ? Math.max(0, toFinite(insets.top, 0)) : null;

  const avoidAreas = [];
  let top = explicitTop !== null ? explicitTop : minTop;
  let left = extraLeft;
  let right = width - extraRight;
  let bottom = height - extraBottom;

  const runtime = readRuntimeMetrics(xhs);
  if (runtime) {
    const { sys, menu } = runtime;
    const statusBar = Math.max(0, toFinite(sys?.statusBarHeight, 0));
    const sysSafe = sys?.safeArea;
    if (sysSafe && typeof sysSafe === 'object') {
      const sLeft = toFinite(sysSafe.left, 0);
      const sTop = toFinite(sysSafe.top, statusBar);
      const sRight = sysSafe.right !== undefined
        ? toFinite(sysSafe.right, width)
        : (sysSafe.width !== undefined ? sLeft + toFinite(sysSafe.width, width) : width);
      const sBottom = sysSafe.bottom !== undefined
        ? toFinite(sysSafe.bottom, height)
        : (sysSafe.height !== undefined ? sTop + toFinite(sysSafe.height, height) : height);
      left = Math.max(left, sLeft);
      right = Math.min(right, sRight);
      bottom = Math.min(bottom, sBottom);
      if (explicitTop !== null) {
        top = explicitTop;
      } else if (menu && toFinite(menu.height, 0) > 0) {
        top = Math.max(0, sTop);
      } else if (sTop > 0) {
        top = Math.max(minTop, sTop);
      }
    } else if (statusBar > 0 && explicitTop === null) {
      top = Math.max(minTop, statusBar + 44);
    }

    if (menu && toFinite(menu.width, 0) > 0 && toFinite(menu.height, 0) > 0) {
      const mLeft = toFinite(menu.left, width - DEFAULT_CAPSULE_WIDTH - DEFAULT_CAPSULE_RIGHT);
      const mTop = toFinite(menu.top, statusBar || DEFAULT_CAPSULE_TOP);
      const mRight = toFinite(menu.right, mLeft + toFinite(menu.width, DEFAULT_CAPSULE_WIDTH));
      const mBottom = toFinite(menu.bottom, mTop + toFinite(menu.height, DEFAULT_CAPSULE_HEIGHT));
      const gap = Math.max(0, mTop - statusBar);
      if (explicitTop === null) {
        top = Math.max(top, mBottom + Math.min(gap, 12));
      }
      avoidAreas.push(clampRect({ left: mLeft, top: mTop, right: mRight, bottom: mBottom }, width, height));
    }
  }

  if (avoidAreas.length === 0 && options.capsuleAvoid !== false) {
    const cWidth = Math.max(0, toFinite(options.capsuleWidth, DEFAULT_CAPSULE_WIDTH));
    const cHeight = Math.max(0, toFinite(options.capsuleHeight, DEFAULT_CAPSULE_HEIGHT));
    const cTop = Math.max(0, toFinite(options.capsuleTop, DEFAULT_CAPSULE_TOP));
    const cRight = Math.max(0, toFinite(options.capsuleRight, DEFAULT_CAPSULE_RIGHT));
    if (cWidth > 0 && cHeight > 0) {
      avoidAreas.push(clampRect({
        left: width - cWidth - cRight,
        top: cTop,
        right: width - cRight,
        bottom: cTop + cHeight,
      }, width, height));
    }
  }

  return {
    safeArea: clampRect({ left, top, right, bottom }, width, height),
    avoidAreas,
  };
}

export function createXiaohongshuHost(options) {
  const safeAreaResolver = typeof options?.safeArea === 'function'
    ? options.safeArea
    : (options?.safeArea !== undefined
      ? options.safeArea
      : (viewport) => resolveXiaohongshuSafeArea(viewport, options));

  const host = createWebHost({
    ...options,
    safeArea: safeAreaResolver,
  });
  if (typeof host.onSafeAreaChange !== 'function') {
    host.dispose();
    throw new Error('Xiaohongshu host requires fizzjs >=0.10.0 <0.11.0 with WebHost safe areas');
  }
  return host;
}
