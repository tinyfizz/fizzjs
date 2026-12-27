// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function exportStationImage(dy, canvas, opts = {}) {
  if (dy && typeof dy.canvasToTempFilePath === 'function') {
    return new Promise((resolve) => {
      dy.canvasToTempFilePath({
        canvas,
        fileType: opts.type === 'image/jpeg' ? 'jpg' : 'png',
        quality: opts.quality !== undefined ? opts.quality : 0.92,
        success: (res) => resolve(res && res.tempFilePath ? res.tempFilePath : null),
        fail: () => resolve(null),
      });
    });
  }
  if (canvas && typeof canvas.toDataURL === 'function') {
    return Promise.resolve(canvas.toDataURL(opts.type || 'image/png', opts.quality !== undefined ? opts.quality : 0.92));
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

function getPointerPoints(e, canvas, allowTouchesFallback = false) {
  const rect = canvas && typeof canvas.getBoundingClientRect === 'function'
    ? canvas.getBoundingClientRect()
    : { left: 0, top: 0 };
  const ox = rect.left || 0;
  const oy = rect.top || 0;
  const list = e && e.changedTouches && e.changedTouches.length > 0
    ? e.changedTouches
    : (allowTouchesFallback && e && e.touches && e.touches.length > 0 ? e.touches : null);
  if (list) {
    const pts = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i] || {};
      pts.push({
        clientX: (typeof t.clientX === 'number' ? t.clientX : (typeof t.x === 'number' ? t.x : 0)) - ox,
        clientY: (typeof t.clientY === 'number' ? t.clientY : (typeof t.y === 'number' ? t.y : 0)) - oy,
        id: typeof t.identifier === 'number' ? t.identifier : i,
      });
    }
    return pts;
  }
  const src = e || {};
  return [{
    clientX: (typeof src.clientX === 'number' ? src.clientX : (typeof src.x === 'number' ? src.x : 0)) - ox,
    clientY: (typeof src.clientY === 'number' ? src.clientY : (typeof src.y === 'number' ? src.y : 0)) - oy,
    id: typeof src.identifier === 'number' ? src.identifier : (e && typeof e.pointerId === 'number' ? e.pointerId : 0),
  }];
}

function createStationAudio(dy, win, audioMap, opts = {}) {
  const cache = new Map();
  const maxSfxCache = opts.maxSfxCache !== undefined ? Math.max(1, opts.maxSfxCache) : 8;
  const maxConcurrent = opts.maxConcurrentAudio !== undefined ? Math.max(1, opts.maxConcurrentAudio) : 9;
  let bgm = null;
  let bgmSrc = '';
  let bgmPlaying = false;
  let muted = false;
  let seq = 0;
  let playback = 0;
  const startBgm = () => {
    const token = ++playback;
    const fail = () => { if (token === playback) bgmPlaying = false; };
    try {
      const result = bgm.inst.play();
      if (result && typeof result.catch === 'function') result.catch(fail);
    } catch (_err) { fail(); }
  };
  const watchBgm = (track) => {
    const end = () => { if (bgm?.inst === track) bgmPlaying = false; };
    if (typeof track.onEnded === 'function') {
      track.onEnded(end);
      track.onError?.(end);
    } else {
      track.addEventListener?.('ended', end);
      track.addEventListener?.('error', end);
    }
  };

  const resolveSrc = (k) => (audioMap && audioMap[k]) || k;

  const makeAudio = (src) => {
    if (dy && typeof dy.createInnerAudioContext === 'function') {
      const ctx = dy.createInnerAudioContext();
      ctx.src = src;
      return { native: true, inst: ctx, playing: false, lastUsed: 0 };
    }
    if (win && typeof win.Audio === 'function') {
      return { native: false, inst: new win.Audio(src), playing: false, lastUsed: 0 };
    }
    return null;
  };

  const countActiveSfx = () => {
    let n = 0;
    cache.forEach((e) => { if (e.playing) n += 1; });
    return n;
  };

  const destroyEntry = (e) => {
    e.playing = false;
    try {
      if (e.native && typeof e.inst.stop === 'function') e.inst.stop();
      if (e.native && typeof e.inst.destroy === 'function') e.inst.destroy();
      else if (!e.native && typeof e.inst.pause === 'function') e.inst.pause();
    } catch (_err) {}
  };

  const evict = (removeFromCache, allowActive) => {
    let victimKey = null;
    let victimSeq = Infinity;
    cache.forEach((e, k) => {
      if (!removeFromCache && !e.playing) return;
      if (removeFromCache && !allowActive && e.playing) return;
      if (e.lastUsed < victimSeq) {
        victimSeq = e.lastUsed;
        victimKey = k;
      }
    });
    if (victimKey === null) return false;
    const victim = cache.get(victimKey);
    if (removeFromCache) {
      cache.delete(victimKey);
      destroyEntry(victim);
    } else {
      victim.playing = false;
      try {
        if (victim.native && typeof victim.inst.stop === 'function') victim.inst.stop();
        else if (typeof victim.inst.pause === 'function') victim.inst.pause();
      } catch (_err) {}
    }
    return true;
  };

  return {
    playSfx(keyOrUrl, playOpts = {}) {
      if (muted || !keyOrUrl) return;
      const src = resolveSrc(keyOrUrl);
      try {
        let entry = cache.get(src);
        if (!entry) {
          if (cache.size >= maxSfxCache) {
            if (!evict(true, false)) evict(true, true);
          }
          entry = makeAudio(src);
          if (!entry) return;
          if (entry.native) {
            if (typeof entry.inst.onEnded === 'function') entry.inst.onEnded(() => { entry.playing = false; });
            if (typeof entry.inst.onStop === 'function') entry.inst.onStop(() => { entry.playing = false; });
            if (typeof entry.inst.onError === 'function') entry.inst.onError(() => { entry.playing = false; });
          } else if (typeof entry.inst.addEventListener === 'function') {
            entry.inst.addEventListener('ended', () => { entry.playing = false; });
            entry.inst.addEventListener('pause', () => { entry.playing = false; });
          }
          cache.set(src, entry);
        } else if (entry.native) {
          if (typeof entry.inst.stop === 'function') entry.inst.stop();
          if (typeof entry.inst.seek === 'function') entry.inst.seek(0);
          entry.playing = false;
        } else {
          entry.inst.currentTime = 0;
          entry.playing = false;
        }
        const reservedBgm = bgm && bgmPlaying ? 1 : 0;
        if (countActiveSfx() + reservedBgm >= maxConcurrent) {
          evict(false, true);
          if (countActiveSfx() + reservedBgm >= maxConcurrent) return;
        }
        entry.inst.volume = playOpts.volume !== undefined ? playOpts.volume : 0.7;
        entry.playing = true;
        entry.lastUsed = ++seq;
        const p = entry.inst.play();
        if (p && typeof p.catch === 'function') p.catch(() => { entry.playing = false; });
      } catch (_err) {}
    },

    playBgm(keyOrUrl, playOpts = {}) {
      if (!keyOrUrl) return;
      const src = resolveSrc(keyOrUrl);
      try {
        if (!bgm || bgmSrc !== src) {
          this.stopBgm();
          if (bgm && bgm.native && typeof bgm.inst.destroy === 'function') {
            try { bgm.inst.destroy(); } catch (_err) {}
          }
          bgmSrc = src;
          bgm = makeAudio(src);
          if (bgm) watchBgm(bgm.inst);
        }
        if (!bgm) return;
        bgmPlaying = true;
        bgm.inst.loop = playOpts.loop !== undefined ? Boolean(playOpts.loop) : true;
        bgm.inst.volume = playOpts.volume !== undefined ? playOpts.volume : 0.4;
        if (!muted) {
          if (countActiveSfx() >= maxConcurrent) evict(false, true);
          startBgm();
        }
      } catch (_err) {}
    },

    stopBgm() {
      playback += 1;
      bgmPlaying = false;
      if (!bgm) return;
      try {
        if (bgm.native && typeof bgm.inst.stop === 'function') bgm.inst.stop();
        else if (typeof bgm.inst.pause === 'function') {
          bgm.inst.pause();
          bgm.inst.currentTime = 0;
        }
      } catch (_err) {}
    },

    setMuted(v) {
      muted = Boolean(v);
      if (muted) {
        playback += 1;
        cache.forEach((e) => {
          e.playing = false;
          try {
            if (e.native && typeof e.inst.stop === 'function') e.inst.stop();
            else if (typeof e.inst.pause === 'function') e.inst.pause();
          } catch (_err) {}
        });
        if (bgm) {
          try {
            if (typeof bgm.inst.pause === 'function') bgm.inst.pause();
          } catch (_err) {}
        }
      } else if (bgm && bgmPlaying) {
        try {
          startBgm();
        } catch (_err) {}
      }
    },

    isMuted() {
      return muted;
    },

    dispose() {
      this.stopBgm();
      cache.forEach((e) => destroyEntry(e));
      cache.clear();
      if (bgm && bgm.native && typeof bgm.inst.destroy === 'function') {
        try { bgm.inst.destroy(); } catch (_err) {}
      }
      bgm = null;
    },
  };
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

  const audio = createStationAudio(dy, win, options.audioMap || null, options);
  let latestSafeArea = null;

  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const muteListeners = new Set();
  const cleanups = [];

  const getViewport = () => {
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
    return {
      width: Math.max(1, (win && win.innerWidth) || canvas.clientWidth || canvas.width || 390),
      height: Math.max(1, (win && win.innerHeight) || canvas.clientHeight || canvas.height || 844),
      dpr: (win && win.devicePixelRatio) || 1,
    };
  };

  const emitResize = () => {
    const vp = getViewport();
    resizeListeners.forEach((fn) => fn(vp));
  };

  if (dy && typeof dy.watchSafeArea === 'function') {
    const off = dy.watchSafeArea((snapshot) => {
      latestSafeArea = normalizeSafeSnapshot(snapshot, getViewport());
      emitResize();
    });
    if (typeof off === 'function') cleanups.push(off);
    else if (off && typeof off.unsubscribe === 'function') cleanups.push(() => off.unsubscribe());
  }

  if (win && typeof win.addEventListener === 'function') {
    win.addEventListener('resize', emitResize);
    cleanups.push(() => win.removeEventListener('resize', emitResize));
  } else if (dy && typeof dy.onWindowResize === 'function') {
    dy.onWindowResize(emitResize);
    if (typeof dy.offWindowResize === 'function') {
      cleanups.push(() => dy.offWindowResize(emitResize));
    }
  }

  if (doc && typeof doc.addEventListener === 'function') {
    const onVis = () => {
      const visible = doc.visibilityState !== 'hidden';
      visibilityListeners.forEach((fn) => fn(visible));
    };
    doc.addEventListener('visibilitychange', onVis);
    cleanups.push(() => doc.removeEventListener('visibilitychange', onVis));
  } else if (dy) {
    if (typeof dy.onShow === 'function') {
      const onShow = () => visibilityListeners.forEach((fn) => fn(true));
      dy.onShow(onShow);
      if (typeof dy.offShow === 'function') cleanups.push(() => dy.offShow(onShow));
    }
    if (typeof dy.onHide === 'function') {
      const onHide = () => visibilityListeners.forEach((fn) => fn(false));
      dy.onHide(onHide);
      if (typeof dy.offHide === 'function') cleanups.push(() => dy.offHide(onHide));
    }
  }

  const emitPointer = (type, e) => {
    const pts = getPointerPoints(e, canvas, type === 'down' || type === 'move');
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const payload = { type, clientX: pt.clientX, clientY: pt.clientY, id: pt.id };
      pointerListeners.forEach((fn) => fn(payload));
    }
  };

  const bindDomEvent = (target, name, handler, opts) => {
    if (!target || typeof target.addEventListener !== 'function') return false;
    target.addEventListener(name, handler, opts);
    cleanups.push(() => target.removeEventListener(name, handler, opts));
    return true;
  };

  if (canvas && typeof canvas.addEventListener === 'function') {
    const hasPointer = Boolean(win && 'PointerEvent' in win);
    const useTouch = !hasPointer && Boolean(win && 'ontouchstart' in win);
    if (useTouch) {
      bindDomEvent(canvas, 'touchstart', (e) => emitPointer('down', e), { passive: true });
      bindDomEvent(canvas, 'touchmove', (e) => emitPointer('move', e), { passive: true });
      bindDomEvent(canvas, 'touchend', (e) => emitPointer('up', e), { passive: true });
      bindDomEvent(canvas, 'touchcancel', (e) => emitPointer('cancel', e), { passive: true });
    } else {
      bindDomEvent(canvas, 'pointerdown', (e) => emitPointer('down', e));
      bindDomEvent(canvas, 'pointermove', (e) => emitPointer('move', e));
      bindDomEvent(canvas, 'pointerup', (e) => emitPointer('up', e));
      bindDomEvent(canvas, 'pointercancel', (e) => emitPointer('cancel', e));
    }
  } else if (dy) {
    const bindDyTouch = (onName, offName, type) => {
      if (typeof dy[onName] !== 'function') return;
      const fn = (e) => emitPointer(type, e);
      dy[onName](fn);
      if (typeof dy[offName] === 'function') cleanups.push(() => dy[offName](fn));
    };
    bindDyTouch('onTouchStart', 'offTouchStart', 'down');
    bindDyTouch('onTouchMove', 'offTouchMove', 'move');
    bindDyTouch('onTouchEnd', 'offTouchEnd', 'up');
    bindDyTouch('onTouchCancel', 'offTouchCancel', 'cancel');
  }

  let nextFallbackId = 1;
  const fallbackTimers = new Map();
  const now = () => typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now() : Date.now();

  return {
    canvas,
    audio,

    now,

    requestFrame(cb) {
      if (dy && typeof dy.requestAnimationFrame === 'function') return dy.requestAnimationFrame(cb);
      if (win && typeof win.requestAnimationFrame === 'function') return win.requestAnimationFrame(cb);
      if (typeof g.requestAnimationFrame === 'function') return g.requestAnimationFrame(cb);
      const id = nextFallbackId++;
      const t = setTimeout(() => {
        fallbackTimers.delete(id);
        cb(now());
      }, 16);
      fallbackTimers.set(id, t);
      return id;
    },

    cancelFrame(id) {
      if (dy && typeof dy.cancelAnimationFrame === 'function') {
        dy.cancelAnimationFrame(id);
        return;
      }
      if (win && typeof win.cancelAnimationFrame === 'function') {
        win.cancelAnimationFrame(id);
        return;
      }
      if (typeof g.cancelAnimationFrame === 'function') {
        g.cancelAnimationFrame(id);
        return;
      }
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

    exportImage(opts = {}) {
      return exportStationImage(dy, canvas, opts);
    },

    storage: {
      getItem(key) {
        try {
          if (dy && typeof dy.getStorageSync === 'function') {
            const v = dy.getStorageSync(key);
            return v === undefined || v === null || v === '' ? null : String(v);
          }
          if (win && win.localStorage) return win.localStorage.getItem(key);
        } catch (_err) {}
        return null;
      },
      setItem(key, value) {
        try {
          if (dy && typeof dy.setStorageSync === 'function') {
            dy.setStorageSync(key, String(value));
          } else if (win && win.localStorage) {
            win.localStorage.setItem(key, String(value));
          }
        } catch (_err) {}
      },
      removeItem(key) {
        try {
          if (dy && typeof dy.removeStorageSync === 'function') {
            dy.removeStorageSync(key);
          } else if (win && win.localStorage) {
            win.localStorage.removeItem(key);
          }
        } catch (_err) {}
      },
      clear() {
        try {
          if (dy && typeof dy.clearStorageSync === 'function') {
            dy.clearStorageSync();
          } else if (win && win.localStorage) {
            win.localStorage.clear();
          }
        } catch (_err) {}
      },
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

    dispose() {
      fallbackTimers.forEach((t) => clearTimeout(t));
      fallbackTimers.clear();
      for (let i = 0; i < cleanups.length; i++) {
        cleanups[i]();
      }
      cleanups.length = 0;
      resizeListeners.clear();
      visibilityListeners.clear();
      pointerListeners.clear();
      muteListeners.clear();
      audio.dispose();
    },
  };
}

export function createStationBridgeHost(stationApp, options = {}) {
  const designWidth = options.designWidth || 720;
  const designHeight = options.designHeight || 1560;
  const dy = options.dy || (typeof globalThis !== 'undefined' ? globalThis.dy : null);
  const g = typeof globalThis !== 'undefined' ? globalThis : {};
  const win = options.window !== undefined ? options.window : (typeof window !== 'undefined' ? window : g);
  const audio = createStationAudio(dy, win, options.audioMap || null, options);
  const pointerListeners = new Set();
  const safeListeners = new Set();
  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const storageMap = new Map();
  let rafCb = null;

  const getViewport = () => {
    const pw = (stationApp.canvas && stationApp.canvas.width) || designWidth;
    const ph = (stationApp.canvas && stationApp.canvas.height) || designHeight;
    const rawDpr = Number(stationApp.dpr);
    const logicalW = Number(stationApp.w || stationApp.logicalW);
    let dpr = 1;
    if (Number.isFinite(rawDpr) && rawDpr >= 1) {
      dpr = rawDpr;
    } else if (Number.isFinite(logicalW) && logicalW > 0 && pw > logicalW) {
      dpr = Math.max(1, Math.round((pw / logicalW) * 100) / 100);
    }
    return {
      width: pw / dpr,
      height: ph / dpr,
      dpr,
    };
  };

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
    storage: {
      getItem(k) {
        try {
          if (dy && typeof dy.getStorageSync === 'function') {
            const v = dy.getStorageSync(k);
            return v === undefined || v === null || v === '' ? null : String(v);
          }
          if (win && win.localStorage) return win.localStorage.getItem(k);
        } catch (_err) {}
        return storageMap.has(k) ? storageMap.get(k) : null;
      },
      setItem(k, v) {
        const s = String(v);
        storageMap.set(k, s);
        try {
          if (dy && typeof dy.setStorageSync === 'function') dy.setStorageSync(k, s);
          else if (win && win.localStorage) win.localStorage.setItem(k, s);
        } catch (_err) {}
      },
      removeItem(k) {
        storageMap.delete(k);
        try {
          if (dy && typeof dy.removeStorageSync === 'function') dy.removeStorageSync(k);
          else if (win && win.localStorage) win.localStorage.removeItem(k);
        } catch (_err) {}
      },
      clear() {
        storageMap.clear();
        try {
          if (dy && typeof dy.clearStorageSync === 'function') dy.clearStorageSync();
          else if (win && win.localStorage) win.localStorage.clear();
        } catch (_err) {}
      },
    },
    getCanvas: () => stationApp.canvas,
    getViewport,
    getSafeArea,
    exportImage(opts = {}) {
      return exportStationImage(dy, stationApp.canvas, opts);
    },
    now: () => Date.now(),
    requestFrame(cb) { rafCb = cb; return 1; },
    cancelFrame() { rafCb = null; },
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
      visibilityListeners.forEach((fn) => fn(v));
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
      if (rafCb) {
        const cb = rafCb;
        rafCb = null;
        cb(Date.now());
      }
    },

    dispose() {
      rafCb = null;
      pointerListeners.clear();
      safeListeners.clear();
      resizeListeners.clear();
      visibilityListeners.clear();
      storageMap.clear();
      audio.dispose();
    },
  };
}
