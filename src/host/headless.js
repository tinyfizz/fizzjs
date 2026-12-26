// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function parseMockFontSize(font) {
  const m = typeof font === 'string' && font.match(/(\d+(?:\.\d+)?)px/);
  return m ? Number(m[1]) : 16;
}

function isWideCharCode(code) {
  return (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

function createMockContext2D() {
  const ops = [];
  const noop = (name) => (...args) => {
    ops.push({ op: name, args });
  };
  const ctx = {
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
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save: noop('save'),
    restore: noop('restore'),
    setTransform: noop('setTransform'),
    clearRect: noop('clearRect'),
    fillRect: noop('fillRect'),
    strokeRect: noop('strokeRect'),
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
      const s = String(str || '');
      const fs = parseMockFontSize(ctx.font);
      let width = 0;
      for (let i = 0; i < s.length; i++) {
        width += isWideCharCode(s.charCodeAt(i)) ? fs : fs * 0.56;
      }
      return { width };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
  };
  return ctx;
}

export function createHeadlessHost(options = {}) {
  let width = options.width || 390;
  let height = options.height || 844;
  let dpr = options.dpr || 2;
  let currentTimeMs = 0;
  let nextFrameId = 1;
  let safeArea = options.safeArea || null;
  let muted = false;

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
  const keyListeners = new Set();
  const muteListeners = new Set();
  const storageMap = new Map();
  let gamepadState = null;
  let rewardedAdResult = { rewarded: true };

  return {
    canvas,
    ctx,
    audio: {
      playSfx() {},
      playBgm() {},
      stopBgm() {},
      setMuted(v) {
        muted = Boolean(v);
      },
      isMuted() {
        return muted;
      },
    },
    storage: {
      getItem(key) {
        return storageMap.has(key) ? storageMap.get(key) : null;
      },
      setItem(key, value) {
        storageMap.set(key, String(value));
      },
      removeItem(key) {
        storageMap.delete(key);
      },
      clear() {
        storageMap.clear();
      },
    },
    ads: {
      showRewardedVideo() {
        return Promise.resolve(rewardedAdResult);
      },
    },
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
    onMuteChange(fn) {
      muteListeners.add(fn);
      return () => muteListeners.delete(fn);
    },
    onPointer(fn) {
      pointerListeners.add(fn);
      return () => pointerListeners.delete(fn);
    },
    onKey(fn) {
      keyListeners.add(fn);
      return () => keyListeners.delete(fn);
    },
    getGamepad() {
      return gamepadState;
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
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      muteListeners.forEach((fn) => fn(muted));
    },
    simulatePointer(type, clientX, clientY, id = 0) {
      const evt = { type, clientX, clientY, id };
      pointerListeners.forEach((fn) => fn(evt));
    },
    simulateTap(clientX, clientY, id = 0) {
      this.simulatePointer('down', clientX, clientY, id);
      this.simulatePointer('up', clientX, clientY, id);
    },
    simulateKey(type, code, key = code, repeat = false) {
      const evt = { type, code, key, repeat };
      keyListeners.forEach((fn) => fn(evt));
    },
    setGamepad(state) {
      gamepadState = state || null;
    },
    setRewardedAdResult(result) {
      rewardedAdResult = typeof result === 'boolean' ? { rewarded: result } : (result || { rewarded: false });
    },
    dispose() {
      pendingFrames.clear();
      resizeListeners.clear();
      visibilityListeners.clear();
      pointerListeners.clear();
      keyListeners.clear();
      muteListeners.clear();
      storageMap.clear();
      gamepadState = null;
    },
  };
}

export function getNodeCenterScreen(app, node) {
  if (!app || !node) return null;
  if (app.scene && typeof app.scene._syncLayout === 'function') {
    app.scene._syncLayout(app.ctx, app.layout);
    if (app.scene.hud) app.scene.hud._syncLayout(app.ctx, app.layout);
  }
  const ax = node.anchor ? node.anchor[0] : 0;
  const ay = node.anchor ? node.anchor[1] : 0;
  const localCx = (node.width || 0) * (0.5 - ax);
  const localCy = (node.height || 0) * (0.5 - ay);
  const center = typeof node.localToGlobal === 'function'
    ? node.localToGlobal(localCx, localCy)
    : (() => {
        const g = node.getGlobalPosition();
        return { x: g.x + localCx * (node.scaleX || 1), y: g.y + localCy * (node.scaleY || 1) };
      })();
  let designX = center.x;
  let designY = center.y;

  // Apply camera transform for world-layer nodes (HUD nodes are camera-immune)
  if (app.scene && app.scene.camera) {
    let cur = node;
    let inHud = false;
    while (cur) {
      if (cur === app.scene.hud) { inHud = true; break; }
      cur = cur.parent;
    }
    if (!inHud) {
      const cam = app.scene.camera;
      const zoom = cam.zoom || 1;
      const cx = app.layout.designWidth * 0.5;
      const cy = app.layout.designHeight * 0.5;
      designX = (designX + cam.renderX - cx) * zoom + cx;
      designY = (designY + cam.renderY - cy) * zoom + cy;
    }
  }
  return app.layout.designToScreen(designX, designY);
}

export function tapNode(app, node, id = 0) {
  const pt = getNodeCenterScreen(app, node);
  if (!pt || !app.host || typeof app.host.simulateTap !== 'function') return false;
  app.host.simulateTap(pt.x, pt.y, id);
  return true;
}

export function swipeNode(app, node, direction, distance = 80, id = 0) {
  const pt = getNodeCenterScreen(app, node);
  if (!pt || !app.host || typeof app.host.simulatePointer !== 'function') return false;
  const dx = direction === 'right' ? distance : direction === 'left' ? -distance : 0;
  const dy = direction === 'down' ? distance : direction === 'up' ? -distance : 0;
  app.host.simulatePointer('down', pt.x, pt.y, id);
  app.host.simulatePointer('move', pt.x + dx, pt.y + dy, id);
  app.host.simulatePointer('up', pt.x + dx, pt.y + dy, id);
  return true;
}
