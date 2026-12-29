// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createHostAudio } from './host-audio.js';
import { notifyAll, createHostResources, createNativeStorage } from './host-resources.js';

function finite(value, fallback) {
  return value != null && Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function dimension(value, fallback) {
  const size = finite(value, 0);
  return size > 0 ? size : fallback;
}

function resolveMinigameApi(explicitApi) {
  if (explicitApi) return explicitApi;
  const g = typeof globalThis !== 'undefined' ? globalThis : null;
  if (!g) return null;
  return g.wx || g.tt || (g.TTMinis && g.TTMinis.game) || g.ks || g.my || null;
}

function getTouchPoints(e, allowTouchesFallback = false) {
  const list = e && e.changedTouches && e.changedTouches.length > 0
    ? e.changedTouches
    : (allowTouchesFallback && e && e.touches && e.touches.length > 0 ? e.touches : null);
  if (list) {
    const pts = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i] || {};
      pts.push({
        clientX: typeof t.clientX === 'number' ? t.clientX : (typeof t.x === 'number' ? t.x : 0),
        clientY: typeof t.clientY === 'number' ? t.clientY : (typeof t.y === 'number' ? t.y : 0),
        id: typeof t.identifier === 'number' ? t.identifier : i,
      });
    }
    return pts;
  }
  const src = e || {};
  return [{
    clientX: typeof src.clientX === 'number' ? src.clientX : (typeof src.x === 'number' ? src.x : 0),
    clientY: typeof src.clientY === 'number' ? src.clientY : (typeof src.y === 'number' ? src.y : 0),
    id: typeof src.identifier === 'number' ? src.identifier : 0,
  }];
}

export function createMinigameHost(options = {}) {
  const api = resolveMinigameApi(options.api);
  if (!api) {
    throw new Error('FizzJS: createMinigameHost requires a minigame API (wx, tt, ks, my) or options.api');
  }

  const canvas = options.canvas || (typeof api.createCanvas === 'function' ? api.createCanvas() : null);
  if (!canvas) {
    throw new Error('FizzJS: failed to obtain main canvas from minigame API');
  }

  const capsuleInsetTop = options.capsuleInsetTop !== undefined ? Boolean(options.capsuleInsetTop) : true;
  const audio = createHostAudio(api, options);

  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const muteListeners = new Set();
  const storage = createNativeStorage(api);
  const resources = createHostResources(audio, resizeListeners, visibilityListeners, pointerListeners, muteListeners);
  const initialWidth = dimension(canvas.width, 390);
  const initialHeight = dimension(canvas.height, 844);

  const readSysInfo = () => {
    try {
      if (typeof api.getWindowInfo === 'function') {
        const w = api.getWindowInfo();
        if (w && w.windowWidth) return w;
      }
      if (typeof api.getSystemInfoSync === 'function') {
        return api.getSystemInfoSync() || {};
      }
    } catch (_err) {}
    return {};
  };

  let sys = readSysInfo();

  const getViewport = () => ({
    width: dimension(sys.windowWidth, initialWidth),
    height: dimension(sys.windowHeight, initialHeight),
    dpr: dimension(sys.pixelRatio, 1),
  });

  const getSafeArea = () => {
    const vp = getViewport();
    const raw = sys.safeArea || {};
    const left = Math.min(vp.width, Math.max(0, finite(raw.left, 0)));
    const right = Math.min(vp.width, finite(raw.right, vp.width));
    let top = Math.max(0, finite(raw.top, 0));
    const bottom = Math.max(0, Math.min(vp.height, finite(raw.bottom, vp.height)));
    const avoidAreas = [];

    if (typeof api.getMenuButtonBoundingClientRect === 'function') {
      try {
        const menu = api.getMenuButtonBoundingClientRect();
        if (menu && finite(menu.width, 0) > 0 && finite(menu.height, 0) > 0) {
          const mLeft = finite(menu.left, 0);
          const mTop = finite(menu.top, 0);
          const mRight = finite(menu.right, mLeft + Number(menu.width));
          const mBottom = finite(menu.bottom, mTop + Number(menu.height));
          avoidAreas.push({ left: mLeft, top: mTop, right: mRight, bottom: mBottom });
          if (capsuleInsetTop && mBottom > 0 && mBottom < vp.height / 3) {
            top = Math.max(top, mBottom + 4);
          }
        }
      } catch (_err) {}
    }

    return {
      safeArea: {
        left,
        top: Math.min(top, bottom),
        right: Math.max(left, right),
        bottom,
      },
      avoidAreas,
    };
  };

  const emitPointer = (type, e) => {
    const pts = getTouchPoints(e, type === 'down' || type === 'move');
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const payload = { type, clientX: pt.clientX, clientY: pt.clientY, id: pt.id };
      pointerListeners.forEach((fn) => fn(payload));
    }
  };

  resources.install(() => {
    resources.bind(api, 'TouchStart', (e) => emitPointer('down', e));
    resources.bind(api, 'TouchMove', (e) => emitPointer('move', e));
    resources.bind(api, 'TouchEnd', (e) => emitPointer('up', e));
    resources.bind(api, 'TouchCancel', (e) => emitPointer('cancel', e));

    resources.bind(api, 'WindowResize', (res) => {
      const latest = readSysInfo();
      const width = dimension(res?.windowWidth, 0);
      const height = dimension(res?.windowHeight, 0);
      // Some platforms report only the changed axis before system info is updated.
      sys = {
        ...sys,
        ...latest,
        pixelRatio: dimension(latest.pixelRatio, sys.pixelRatio),
        windowWidth: width || (height && sys.windowWidth) || dimension(latest.windowWidth, sys.windowWidth),
        windowHeight: height || (width && sys.windowHeight) || dimension(latest.windowHeight, sys.windowHeight),
      };
      const vp = getViewport();
      resizeListeners.forEach((fn) => fn(vp));
    });

    resources.bind(api, 'Show', () => {
      notifyAll(visibilityListeners, (fn) => fn(true));
    });

    resources.bind(api, 'Hide', () => {
      notifyAll(visibilityListeners, (fn) => fn(false));
    });

    resources.bind(api, 'AudioInterruptionBegin', () => {
      muteListeners.forEach((fn) => fn(true));
    });

    resources.bind(api, 'AudioInterruptionEnd', () => {
      muteListeners.forEach((fn) => fn(false));
    });
  });

  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  let nextFallbackId = 1;
  const fallbackTimers = new Map();
  const now = () => typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now() : Date.now();

  return {
    canvas,
    audio,

    now,

    requestFrame(callback) {
      if (typeof api.requestAnimationFrame === 'function') {
        return api.requestAnimationFrame(callback);
      }
      if (typeof g.requestAnimationFrame === 'function') {
        return g.requestAnimationFrame(callback);
      }
      const id = nextFallbackId++;
      const timer = setTimeout(() => {
        fallbackTimers.delete(id);
        callback(now());
      }, 16);
      fallbackTimers.set(id, timer);
      return id;
    },

    cancelFrame(id) {
      if (typeof api.cancelAnimationFrame === 'function') {
        api.cancelAnimationFrame(id);
        return;
      }
      if (typeof g.cancelAnimationFrame === 'function') {
        g.cancelAnimationFrame(id);
        return;
      }
      const timer = fallbackTimers.get(id);
      if (timer !== undefined) {
        clearTimeout(timer);
        fallbackTimers.delete(id);
      }
    },

    createImage() {
      if (typeof api.createImage === 'function') {
        return api.createImage();
      }
      throw new Error('FizzJS: minigame API does not expose createImage()');
    },

    createOffscreenCanvas(width, height) {
      if (typeof api.createCanvas !== 'function') return null;
      const off = api.createCanvas();
      off.width = width;
      off.height = height;
      return off;
    },

    getViewport,
    getSafeArea,

    exportImage(options = {}) {
      if (typeof api.canvasToTempFilePath === 'function') {
        return new Promise((resolve) => {
          api.canvasToTempFilePath({
            canvas,
            fileType: options.type === 'image/jpeg' ? 'jpg' : 'png',
            quality: options.quality !== undefined ? options.quality : 0.92,
            success: (res) => resolve(res && res.tempFilePath ? res.tempFilePath : null),
            fail: () => resolve(null),
          });
        });
      }
      if (canvas && typeof canvas.toDataURL === 'function') {
        return Promise.resolve(canvas.toDataURL(options.type || 'image/png', options.quality !== undefined ? options.quality : 0.92));
      }
      return Promise.resolve(null);
    },

    storage,

    onResize(fn) {
      resizeListeners.add(fn);
      return () => resizeListeners.delete(fn);
    },

    onVisibilityChange(fn) {
      visibilityListeners.add(fn);
      return () => visibilityListeners.delete(fn);
    },

    onMuteChange(fn) {
      muteListeners.add(fn);
      return () => muteListeners.delete(fn);
    },

    onPointer(fn) {
      pointerListeners.add(fn);
      return () => pointerListeners.delete(fn);
    },

    dispose() {
      fallbackTimers.forEach((timer) => clearTimeout(timer));
      fallbackTimers.clear();
      resources.dispose();
    },
  };
}
