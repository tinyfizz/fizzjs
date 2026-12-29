// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createHostAudio } from './host-audio.js';
import { notifyAll, createRelay, createHostResources, createNativeStorage } from './host-resources.js';

function exportStationImage(dy, canvas, options = {}) {
  if (dy && typeof dy.canvasToTempFilePath === 'function') {
    return new Promise((resolve) => {
      dy.canvasToTempFilePath({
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
}

function normalizeSafeSnapshot(raw, vp) {
  if (!raw) return null;
  const sa = raw.safeArea && typeof raw.safeArea === 'object' ? raw.safeArea : raw;
  const left = Number(sa.left) || 0;
  const top = Number(sa.top) || 0;
  const right = sa.right !== undefined ? (Number(sa.right) || vp.width) : vp.width;
  const bottom = sa.bottom !== undefined ? (Number(sa.bottom) || vp.height) : vp.height;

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

function stationStorage(dy, win, memory = new Map()) {
  const storage = createNativeStorage(dy);
  if (storage) return storage;
  try { if (win?.localStorage) return win.localStorage; } catch { /* Storage access denied. */ }
  return {
    temporary: true,
    getItem(key) { return memory.get(key) ?? null; },
    setItem(key, value) { memory.set(key, String(value)); },
    removeItem(key) { memory.delete(key); },
    clear() { memory.clear(); },
  };
}

function createStationAudio(dy, win, options) {
  return createHostAudio(dy, options, (src) => typeof win?.Audio === 'function' ? new win.Audio(src) : null);
}

export function createDouyinStationHost(options = {}) {
  const dy = options.dy || (typeof globalThis !== 'undefined' ? globalThis.dy : null);
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const win = options.window !== undefined ? options.window : (typeof window !== 'undefined' ? window : g);
  const doc = options.document !== undefined ? options.document : (typeof document !== 'undefined' ? document : null);

  const canvas = options.canvas || (dy && typeof dy.createCanvas === 'function' ? dy.createCanvas() : null);
  if (!canvas) {
    throw new Error('FizzJS: createDouyinStationHost requires options.canvas or dy.createCanvas()');
  }

  const audio = createStationAudio(dy, win, options);
  let latestSafeArea = null;

  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const muteListeners = new Set();
  const storage = stationStorage(dy, win);
  const resources = createHostResources(audio, resizeListeners, visibilityListeners, pointerListeners, muteListeners);
  const initialWidth = Number(canvas.width) || 390;
  const initialHeight = Number(canvas.height) || 844;
  // A restricted runtime may provide an HTMLCanvasElement shim with no DOM events.
  const inputMode = options.inputMode ?? (typeof win?.EventTarget === 'function' && canvas instanceof win.EventTarget &&
    typeof win?.HTMLCanvasElement === 'function' && canvas instanceof win.HTMLCanvasElement &&
    typeof canvas.addEventListener === 'function' && typeof canvas.removeEventListener === 'function'
    ? 'dom' : 'native');
  if (inputMode !== 'dom' && inputMode !== 'native') throw new TypeError('Unknown station input mode');
  const domCanvas = inputMode === 'dom' ? canvas : null;

  // An intrinsic axis follows backing-buffer writes. Track CSS sizing per axis.
  function axis(key, initial) {
    let matched = initial;
    return (size) => {
      if (!size) return win?.[key === 'width' ? 'innerWidth' : 'innerHeight'] || initial;
      const style = domCanvas.style?.[key];
      if (size !== domCanvas[key] || (style && style !== 'auto')) {
        matched = 0;
        return size;
      }
      // CSS can resize to exactly the old buffer. Never follow subsequent buffer writes.
      return matched ||= size;
    };
  }
  const width = axis('width', initialWidth);
  const height = axis('height', initialHeight);
  const measure = () => {
    if (dy && typeof dy.getSystemInfoSync === 'function') {
      try {
        const sys = dy.getSystemInfoSync();
        if (sys && sys.windowWidth && sys.windowHeight) {
          return {
            width: Math.max(1, Number(sys.windowWidth)),
            height: Math.max(1, Number(sys.windowHeight)),
            dpr: Number(sys.pixelRatio) || 1,
          };
        }
      } catch (_err) {}
    }
    const rect = domCanvas?.getBoundingClientRect?.();
    return {
      width: Math.max(1, width(domCanvas?.clientWidth || rect?.width)),
      height: Math.max(1, height(domCanvas?.clientHeight || rect?.height)),
      dpr: win?.devicePixelRatio || 1,
    };
  };
  let viewport;
  const getViewport = () => {
    viewport = measure();
    return viewport;
  };

  const emitResize = () => {
    const vp = getViewport();
    resizeListeners.forEach((fn) => fn(vp));
  };

  const active = new Map();
  const touch = domCanvas && win && !('PointerEvent' in win) && 'ontouchstart' in win;
  const dispatch = (point) => pointerListeners.forEach((fn) => fn(point));
  const finish = (id, cancel) => {
    const point = active.get(id);
    if (!active.delete(id)) return false;
    if (!touch) {
      try { domCanvas.releasePointerCapture?.(id); } catch { /* Capture was lost. */ }
    }
    if (cancel) notifyAll(pointerListeners, (fn) => fn({ ...point, type: 'cancel' }));
    return true;
  };
  const cancelAll = () => notifyAll(active.keys(), (id) => finish(id, true));

  const pointerId = (point, fallback = 0) => typeof point.identifier === 'number' ? point.identifier
    : typeof point.pointerId === 'number' ? point.pointerId : fallback;
  const emitPointer = (type, event) => {
    const rect = domCanvas?.getBoundingClientRect?.();
    if (rect && !viewport) getViewport();
    const sx = rect?.width ? viewport.width / rect.width : 1;
    const sy = rect?.height ? viewport.height / rect.height : 1;
    const list = event?.changedTouches?.length ? event.changedTouches
      : (type === 'down' || type === 'move') && event?.touches?.length ? event.touches : [event];
    for (let i = 0; i < list.length; i++) {
      const pt = list[i] || {};
      const id = pointerId(pt, i);
      const point = {
        type, id,
        clientX: ((pt.clientX ?? pt.x ?? 0) - (rect?.left || 0)) * sx,
        clientY: ((pt.clientY ?? pt.y ?? 0) - (rect?.top || 0)) * sy,
      };
      if (domCanvas) {
        if (type === 'down') {
          active.set(id, point);
          if (!touch) {
            try { domCanvas.setPointerCapture?.(id); } catch { /* Window fallback below. */ }
          }
        } else if (type === 'move') {
          if (active.has(id)) active.set(id, point);
        } else if (!finish(id, false)) continue;
      }
      dispatch(point);
    }
  };

  resources.install(() => {
    const bindDom = (target, name, callback, options) => {
      const relay = createRelay(callback);
      resources.track(() => {
        relay.detach();
        target.removeEventListener(name, relay, options);
      });
      target.addEventListener(name, relay, options);
    };
    if (typeof dy?.watchSafeArea === 'function') {
      const relay = createRelay((snapshot) => {
        latestSafeArea = normalizeSafeSnapshot(snapshot, getViewport());
        emitResize();
      });
      let off;
      resources.track(() => {
        relay.detach();
        if (typeof off === 'function') off();
        else off?.unsubscribe?.();
      });
      off = dy.watchSafeArea(relay);
    }
    if (typeof win?.addEventListener === 'function') bindDom(win, 'resize', emitResize);
    else resources.bind(dy, 'WindowResize', emitResize);

    const visible = (show) => notifyAll(visibilityListeners, (fn) => fn(show), show ? null : cancelAll);
    if (typeof doc?.addEventListener === 'function') {
      bindDom(doc, 'visibilitychange', () => visible(doc.visibilityState !== 'hidden'));
    } else {
      resources.bind(dy, 'Show', () => visible(true));
      resources.bind(dy, 'Hide', () => visible(false));
    }

    resources.bind(dy, 'AudioInterruptionBegin', () => muteListeners.forEach((fn) => fn(true)));
    resources.bind(dy, 'AudioInterruptionEnd', () => muteListeners.forEach((fn) => fn(false)));

    if (domCanvas) {
      resources.track(() => active.forEach((_point, id) => finish(id, false)));
      if (!touch) bindDom(domCanvas, 'lostpointercapture', (event) => finish(pointerId(event), true));
      if (typeof win?.addEventListener === 'function') {
        bindDom(win, 'blur', cancelAll);
        if (!touch) {
          for (const type of ['move', 'up', 'cancel']) {
            bindDom(win, 'pointer' + type, (event) => {
              if (event.target !== domCanvas && active.has(pointerId(event))) emitPointer(type, event);
            });
          }
        }
      }
      const names = touch ? ['touchstart', 'touchmove', 'touchend', 'touchcancel']
        : ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
      ['down', 'move', 'up', 'cancel'].forEach((type, index) => {
        bindDom(domCanvas, names[index], (event) => emitPointer(type, event), touch ? { passive: true } : undefined);
      });
    } else {
      resources.bind(dy, 'TouchStart', (event) => emitPointer('down', event));
      resources.bind(dy, 'TouchMove', (event) => emitPointer('move', event));
      resources.bind(dy, 'TouchEnd', (event) => emitPointer('up', event));
      resources.bind(dy, 'TouchCancel', (event) => emitPointer('cancel', event));
    }
  });

  let nextFallbackId = 1;
  const fallbackTimers = new Map();
  const scheduler = [dy, win, g].find((provider) => typeof provider?.requestAnimationFrame === 'function');
  const now = () => scheduler?.performance?.now?.() ?? g.performance?.now?.() ?? Date.now();

  return {
    canvas,
    audio,

    now,

    requestFrame(callback) {
      if (scheduler) return scheduler.requestAnimationFrame(callback);
      const id = nextFallbackId++;
      const t = setTimeout(() => {
        fallbackTimers.delete(id);
        callback(now());
      }, 16);
      fallbackTimers.set(id, t);
      return id;
    },

    cancelFrame(id) {
      if (scheduler) return scheduler.cancelAnimationFrame?.(id);
      const t = fallbackTimers.get(id);
      if (t !== undefined) {
        clearTimeout(t);
        fallbackTimers.delete(id);
      }
    },

    createImage() {
      if (dy && typeof dy.createImage === 'function') return dy.createImage();
      if (win && typeof win.Image === 'function') return new win.Image();
      throw new Error('FizzJS: no image constructor available in Douyin Station host');
    },

    createOffscreenCanvas(width, height) {
      if (dy && typeof dy.createCanvas === 'function') {
        const off = dy.createCanvas();
        off.width = width;
        off.height = height;
        return off;
      }
      if (doc && typeof doc.createElement === 'function') {
        const off = doc.createElement('canvas');
        off.width = width;
        off.height = height;
        return off;
      }
      return null;
    },

    getViewport,

    getSafeArea() {
      return latestSafeArea;
    },

    exportImage(options = {}) {
      return exportStationImage(dy, canvas, options);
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
      fallbackTimers.forEach((t) => clearTimeout(t));
      fallbackTimers.clear();
      resources.dispose();
    },
  };
}

export function createStationBridgeHost(stationApp, options = {}) {
  const designWidth = options.designWidth || 720;
  const designHeight = options.designHeight || 1560;
  const dy = options.dy || (typeof globalThis !== 'undefined' ? globalThis.dy : null);
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const win = options.window !== undefined ? options.window : (typeof window !== 'undefined' ? window : g);
  const audio = createStationAudio(dy, win, options);
  const pointerListeners = new Set();
  const safeListeners = new Set();
  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const storageMap = new Map();
  const frames = new Map();
  let nextFrameId = 1;

  // Read the initial buffer once, before createApp applies its render DPR cap.
  const size = (value) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;
  const readWidth = () => size(stationApp.logicalW) || size(stationApp.w);
  const readHeight = () => size(stationApp.logicalH) || size(stationApp.h);
  const bufferWidth = size(stationApp.canvas?.width);
  const bufferHeight = size(stationApp.canvas?.height);
  const inferred = readWidth() ? bufferWidth / readWidth() : readHeight() ? bufferHeight / readHeight() : 1;
  const initialDpr = Math.max(1, size(stationApp.dpr) || inferred);
  const initialWidth = bufferWidth / initialDpr || designWidth;
  const initialHeight = bufferHeight / initialDpr || designHeight;
  const getViewport = () => ({
    width: readWidth() || initialWidth,
    height: readHeight() || initialHeight,
    dpr: Math.max(1, size(stationApp.dpr) || initialDpr),
  });

  const getSafeArea = () => {
    const vp = getViewport();
    const s = Math.min(vp.width / designWidth, vp.height / designHeight);
    const ox = (vp.width - designWidth * s) * 0.5;
    const oy = (vp.height - designHeight * s) * 0.5;
    const box = stationApp.box || { left: 24, top: 200, right: designWidth - 24, bottom: designHeight - 280 };
    return {
      safeArea: {
        left: box.left * s + ox,
        top: box.top * s + oy,
        right: box.right * s + ox,
        bottom: box.bottom * s + oy,
      },
      avoidAreas: [],
    };
  };

  return {
    canvas: stationApp.canvas,
    audio,
    storage: stationStorage(dy, win, storageMap),
    getCanvas: () => stationApp.canvas,
    getViewport,
    getSafeArea,
    exportImage(options = {}) {
      return exportStationImage(dy, stationApp.canvas, options);
    },
    now: () => Date.now(),
    requestFrame(callback) {
      const id = nextFrameId++;
      frames.set(id, callback);
      return id;
    },
    cancelFrame(id) { frames.delete(id); },
    createImage() {
      if (dy && typeof dy.createImage === 'function') return dy.createImage();
      if (win && typeof win.Image === 'function') return new win.Image();
      throw new Error('FizzJS: no image constructor available');
    },
    onResize(fn) {
      resizeListeners.add(fn);
      return () => resizeListeners.delete(fn);
    },
    onSafeAreaChange(fn) {
      safeListeners.add(fn);
      return () => safeListeners.delete(fn);
    },
    onVisibilityChange(fn) {
      visibilityListeners.add(fn);
      return () => visibilityListeners.delete(fn);
    },
    setVisible(visible) {
      const v = Boolean(visible);
      notifyAll(visibilityListeners, (fn) => fn(v));
    },
    onPointer(fn) {
      pointerListeners.add(fn);
      return () => pointerListeners.delete(fn);
    },
    onKey() { return () => {}; },
    getGamepad() { return null; },

    forwardPointer(type, designPoint, rawEvent, layout) {
      if (!designPoint) return;
      const mapped = type === 'pointerdown' ? 'down'
        : type === 'pointerup' ? 'up'
        : type === 'pointermove' ? 'move'
        : type === 'pointercancel' ? 'cancel'
        : type;
      const pt = layout && typeof layout.designToScreen === 'function'
        ? layout.designToScreen(designPoint.x, designPoint.y)
        : (() => {
            const vp = getViewport();
            const s = Math.min(vp.width / designWidth, vp.height / designHeight);
            const ox = (vp.width - designWidth * s) * 0.5;
            const oy = (vp.height - designHeight * s) * 0.5;
            return { x: designPoint.x * s + ox, y: designPoint.y * s + oy };
          })();
      const id = rawEvent && rawEvent.pointerId !== undefined ? rawEvent.pointerId : 0;
      const payload = { type: mapped, clientX: pt.x, clientY: pt.y, x: pt.x, y: pt.y, id };
      pointerListeners.forEach((fn) => fn(payload));
    },

    syncLayout() {
      const vp = getViewport();
      for (const fn of resizeListeners) fn(vp);
      const sa = getSafeArea();
      for (const fn of safeListeners) fn(sa);
    },

    flushFrame() {
      const boundary = nextFrameId;
      const now = Date.now();
      for (const [id, callback] of frames) {
        if (id >= boundary) break;
        frames.delete(id);
        callback(now);
      }
    },

    dispose() {
      frames.clear();
      pointerListeners.clear();
      safeListeners.clear();
      resizeListeners.clear();
      visibilityListeners.clear();
      storageMap.clear();
      audio.dispose();
    },
  };
}
