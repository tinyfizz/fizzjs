// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function createMockContext2D() {
  const ops = [];
  const noop = (name) => (...args) => {
    ops.push({ op: name, args });
  };
  return {
    ops,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetY: 0,
    save: noop('save'),
    restore: noop('restore'),
    setTransform: noop('setTransform'),
    clearRect: noop('clearRect'),
    fillRect: noop('fillRect'),
    translate: noop('translate'),
    rotate: noop('rotate'),
    scale: noop('scale'),
    beginPath: noop('beginPath'),
    closePath: noop('closePath'),
    moveTo: noop('moveTo'),
    lineTo: noop('lineTo'),
    quadraticCurveTo: noop('quadraticCurveTo'),
    arc: noop('arc'),
    fill: noop('fill'),
    stroke: noop('stroke'),
    drawImage: noop('drawImage'),
    fillText: noop('fillText'),
    strokeText: noop('strokeText'),
    measureText(str) {
      return { width: String(str || '').length * 14 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
  };
}

export function createHeadlessHost(options = {}) {
  let width = options.width || 390;
  let height = options.height || 844;
  let dpr = options.dpr || 2;
  let currentTimeMs = 0;
  let nextFrameId = 1;
  let safeArea = options.safeArea || null;

  const ctx = createMockContext2D();
  const canvas = {
    width: Math.round(width * dpr),
    height: Math.round(height * dpr),
    getContext(type) {
      return type === '2d' ? ctx : null;
    },
  };

  const pendingFrames = new Map();
  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();

  return {
    canvas,
    ctx,
    now() {
      return currentTimeMs;
    },
    requestFrame(cb) {
      const id = nextFrameId++;
      pendingFrames.set(id, cb);
      return id;
    },
    cancelFrame(id) {
      pendingFrames.delete(id);
    },
    createImage() {
      const img = { width: 64, height: 64, onload: null, onerror: null, _src: '' };
      Object.defineProperty(img, 'src', {
        get() {
          return this._src;
        },
        set(val) {
          this._src = val;
          queueMicrotask(() => {
            if (typeof this.onload === 'function') this.onload();
          });
        },
      });
      return img;
    },
    createOffscreenCanvas(w, h) {
      const offCtx = createMockContext2D();
      return {
        width: w,
        height: h,
        getContext(type) {
          return type === '2d' ? offCtx : null;
        },
      };
    },
    getViewport() {
      return { width, height, dpr };
    },
    getSafeArea() {
      return safeArea;
    },
    onResize(fn) {
      resizeListeners.add(fn);
      return () => resizeListeners.delete(fn);
    },
    onVisibilityChange(fn) {
      visibilityListeners.add(fn);
      return () => visibilityListeners.delete(fn);
    },
    onPointer(fn) {
      pointerListeners.add(fn);
      return () => pointerListeners.delete(fn);
    },

    // Deterministic test helpers
    advanceFrame(dtMs = 16.67) {
      currentTimeMs += dtMs;
      const entries = Array.from(pendingFrames.entries());
      pendingFrames.clear();
      for (let i = 0; i < entries.length; i++) {
        entries[i][1](currentTimeMs);
      }
    },
    setViewport(nextW, nextH, nextDpr = dpr) {
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      resizeListeners.forEach((fn) => fn({ width, height, dpr }));
    },
    setSafeArea(snapshot) {
      safeArea = snapshot;
      resizeListeners.forEach((fn) => fn({ width, height, dpr }));
    },
    setVisible(visible) {
      visibilityListeners.forEach((fn) => fn(visible));
    },
    simulatePointer(type, clientX, clientY, id = 0) {
      const evt = { type, clientX, clientY, id };
      pointerListeners.forEach((fn) => fn(evt));
    },
    simulateTap(clientX, clientY, id = 0) {
      this.simulatePointer('down', clientX, clientY, id);
      this.simulatePointer('up', clientX, clientY, id);
    },
    dispose() {
      pendingFrames.clear();
      resizeListeners.clear();
      visibilityListeners.clear();
      pointerListeners.clear();
    },
  };
}
