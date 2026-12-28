// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function getCanvasPoints(e, canvas, viewport, allowTouchesFallback = false) {
  const rect = typeof canvas.getBoundingClientRect === 'function'
    ? canvas.getBoundingClientRect()
    : { left: 0, top: 0 };
  const sx = rect.width ? viewport.width / rect.width : 1;
  const sy = rect.height ? viewport.height / rect.height : 1;
  const ox = rect.left || 0;
  const oy = rect.top || 0;
  const list = e && e.changedTouches && e.changedTouches.length > 0
    ? e.changedTouches
    : (allowTouchesFallback && e && e.touches && e.touches.length > 0 ? e.touches : null);
  if (list) {
    const pts = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      pts.push({
        clientX: ((typeof t.clientX === 'number' ? t.clientX : 0) - ox) * sx,
        clientY: ((typeof t.clientY === 'number' ? t.clientY : 0) - oy) * sy,
        id: typeof t.identifier === 'number' ? t.identifier : i,
      });
    }
    return pts;
  }
  const cx = e && typeof e.clientX === 'number' ? e.clientX : 0;
  const cy = e && typeof e.clientY === 'number' ? e.clientY : 0;
  return [{
    clientX: (cx - ox) * sx,
    clientY: (cy - oy) * sy,
    id: e && typeof e.pointerId === 'number' ? e.pointerId : 0,
  }];
}

function createWebAudio(win, audioMap, opts = {}) {
  const sfxCache = new Map();
  const maxSfxCache = opts.maxSfxCache !== undefined ? Math.max(1, opts.maxSfxCache) : 16;
  const maxConcurrent = opts.maxConcurrentAudio !== undefined ? Math.max(1, opts.maxConcurrentAudio) : 12;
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
      const result = bgm.play();
      if (result && typeof result.catch === 'function') result.catch(fail);
    } catch (_err) { fail(); }
  };
  const watchBgm = (track) => {
    const end = () => { if (bgm === track) bgmPlaying = false; };
    track.addEventListener?.('ended', end);
    track.addEventListener?.('error', end);
  };

  const resolveSrc = (keyOrUrl) => (audioMap && audioMap[keyOrUrl]) || keyOrUrl;

  const countActiveSfx = () => {
    let n = 0;
    sfxCache.forEach((e) => { if (e.playing) n += 1; });
    return n;
  };

  const evictIfNeeded = (limitMap, evictActive) => {
    let victimKey = null;
    let victimSeq = Infinity;
    sfxCache.forEach((e, k) => {
      if (!limitMap && !e.playing) return;
      if (limitMap && !evictActive && e.playing) return;
      if (e.lastUsed < victimSeq) {
        victimSeq = e.lastUsed;
        victimKey = k;
      }
    });
    if (victimKey !== null && limitMap) {
      const victim = sfxCache.get(victimKey);
      sfxCache.delete(victimKey);
      try { victim.el.pause(); } catch (_err) {}
    } else if (victimKey !== null) {
      const victim = sfxCache.get(victimKey);
      victim.playing = false;
      try { victim.el.pause(); } catch (_err) {}
    }
  };

  return {
    playSfx(keyOrUrl, playOpts = {}) {
      if (muted || !keyOrUrl || !win || typeof win.Audio !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        let entry = sfxCache.get(src);
        if (!entry) {
          if (sfxCache.size >= maxSfxCache) {
            evictIfNeeded(true, false);
            if (sfxCache.size >= maxSfxCache) evictIfNeeded(true, true);
          }
          const el = new win.Audio(src);
          entry = { el, playing: false, lastUsed: 0 };
          if (typeof el.addEventListener === 'function') {
            el.addEventListener('ended', () => { entry.playing = false; });
            el.addEventListener('pause', () => { entry.playing = false; });
          }
          sfxCache.set(src, entry);
        }
        const reservedBgm = bgm && bgmPlaying ? 1 : 0;
        if (!entry.playing && countActiveSfx() + reservedBgm >= maxConcurrent) {
          evictIfNeeded(false, true);
          if (countActiveSfx() + reservedBgm >= maxConcurrent) return;
        }
        entry.el.currentTime = 0;
        entry.el.volume = playOpts.volume !== undefined ? playOpts.volume : 0.7;
        entry.playing = true;
        entry.lastUsed = ++seq;
        const p = entry.el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => { entry.playing = false; });
        }
      } catch (_err) {}
    },
    playBgm(keyOrUrl, playOpts = {}) {
      if (!keyOrUrl || !win || typeof win.Audio !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        if (!bgm || bgmSrc !== src) {
          if (bgm && typeof bgm.pause === 'function') bgm.pause();
          bgmSrc = src;
          bgm = new win.Audio(src);
          watchBgm(bgm);
        }
        bgmPlaying = true;
        bgm.loop = playOpts.loop !== undefined ? Boolean(playOpts.loop) : true;
        bgm.volume = playOpts.volume !== undefined ? playOpts.volume : 0.4;
        if (!muted) {
          if (countActiveSfx() >= maxConcurrent) evictIfNeeded(false, true);
          startBgm();
        }
      } catch (_err) {}
    },
    stopBgm() {
      playback += 1;
      bgmPlaying = false;
      if (bgm) {
        try {
          bgm.pause();
          bgm.currentTime = 0;
        } catch (_err) {}
      }
    },
    setMuted(v) {
      muted = Boolean(v);
      if (muted) {
        playback += 1;
        sfxCache.forEach((e) => {
          e.playing = false;
          try { e.el.pause(); } catch (_err) {}
        });
        if (bgm) {
          try { bgm.pause(); } catch (_err) {}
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
      sfxCache.forEach((e) => {
        e.playing = false;
        try { e.el.pause(); } catch (_err) {}
      });
      sfxCache.clear();
      bgm = null;
    },
  };
}

export function createWebHost(options) {
  const canvas = options.canvas;
  const win = options.window || (typeof window !== 'undefined' ? window : globalThis);
  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  const audio = createWebAudio(win, options.audioMap || null, options);

  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const keyListeners = new Set();
  const muteListeners = new Set();
  const cleanups = [];

  // Measure in the same CSS space as clientX/clientY. Buffer pixels include DPR.
  const measure = () => {
    const rect = canvas.getBoundingClientRect?.();
    return {
      width: Math.max(1, rect?.width || canvas.clientWidth || win.innerWidth || canvas.width || 390),
      height: Math.max(1, rect?.height || canvas.clientHeight || win.innerHeight || canvas.height || 844),
      dpr: win.devicePixelRatio || 1,
    };
  };
  let viewport = measure();
  const getViewport = () => viewport;
  const emitResize = () => {
    const next = measure();
    if (next.width === viewport.width && next.height === viewport.height && next.dpr === viewport.dpr) return;
    viewport = next;
    resizeListeners.forEach((fn) => fn(next));
  };

  if (typeof win.addEventListener === 'function') {
    win.addEventListener('resize', emitResize);
    cleanups.push(() => win.removeEventListener('resize', emitResize));
  }

  if (typeof win.ResizeObserver === 'function' && canvas.nodeType === 1) {
    let cssSized = Boolean(canvas.style && (canvas.style.width || canvas.style.height));
    let lastBackingW = canvas.width;
    let lastBackingH = canvas.height;
    const observer = new win.ResizeObserver(() => {
      // An intrinsically sized canvas can follow backing-store writes. Avoid a DPR feedback loop.
      if (canvas.clientWidth !== canvas.width || canvas.clientHeight !== canvas.height) {
        cssSized = true;
        lastBackingW = canvas.width;
        lastBackingH = canvas.height;
        emitResize();
      } else if (cssSized && canvas.width === lastBackingW && canvas.height === lastBackingH) {
        emitResize();
      } else {
        lastBackingW = canvas.width;
        lastBackingH = canvas.height;
      }
    });
    observer.observe(canvas);
    cleanups.push(() => observer.disconnect());
  }

  const active = new Map();
  const finish = (id, notify) => {
    const point = active.get(id);
    if (!active.delete(id)) return false;
    if (hasPointer) {
      try { canvas.releasePointerCapture?.(id); } catch { /* Already released by the browser. */ }
    }
    if (notify) pointerListeners.forEach((fn) => fn({ ...point, type: 'cancel' }));
    return true;
  };
  const cancelAll = () => active.forEach((_, id) => finish(id, true));

  if (doc && typeof doc.addEventListener === 'function') {
    const onVis = () => {
      const visible = doc.visibilityState !== 'hidden';
      if (!visible) cancelAll();
      visibilityListeners.forEach((fn) => fn(visible));
    };
    doc.addEventListener('visibilitychange', onVis);
    cleanups.push(() => doc.removeEventListener('visibilitychange', onVis));
  }

  const emitPointer = (type, e) => {
    const pts = getCanvasPoints(e, canvas, viewport, type === 'down' || type === 'move');
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const payload = { type, clientX: pt.clientX, clientY: pt.clientY, id: pt.id };
      if (type === 'down') {
        active.set(pt.id, payload);
        if (hasPointer) {
          try { canvas.setPointerCapture?.(pt.id); } catch { /* Window fallback below. */ }
        }
      } else if (type === 'move') {
        if (active.has(pt.id)) active.set(pt.id, payload);
      } else if (!finish(pt.id, false)) continue;
      pointerListeners.forEach((fn) => fn(payload));
    }
  };

  const bindEvent = (target, name, handler, opts) => {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(name, handler, opts);
    cleanups.push(() => target.removeEventListener(name, handler, opts));
  };

  const hasPointer = 'PointerEvent' in win;
  const useTouch = !hasPointer && 'ontouchstart' in win;
  if (hasPointer) {
    bindEvent(canvas, 'pointerdown', (e) => emitPointer('down', e));
    bindEvent(canvas, 'pointermove', (e) => emitPointer('move', e));
    bindEvent(canvas, 'pointerup', (e) => emitPointer('up', e));
    bindEvent(canvas, 'pointercancel', (e) => emitPointer('cancel', e));
    bindEvent(canvas, 'lostpointercapture', (e) => emitPointer('cancel', e));
  } else if (useTouch) {
    bindEvent(canvas, 'touchstart', (e) => emitPointer('down', e), { passive: true });
    bindEvent(canvas, 'touchmove', (e) => emitPointer('move', e), { passive: true });
    bindEvent(canvas, 'touchend', (e) => emitPointer('up', e), { passive: true });
    bindEvent(canvas, 'touchcancel', (e) => emitPointer('cancel', e), { passive: true });
  } else {
    bindEvent(canvas, 'mousedown', (e) => emitPointer('down', e));
    bindEvent(canvas, 'mousemove', (e) => emitPointer('move', e));
    bindEvent(canvas, 'mouseup', (e) => emitPointer('up', e));
  }

  bindEvent(win, 'blur', cancelAll);
  if (!useTouch) {
    const outside = (type) => (e) => {
      if (e.target !== canvas && active.has(e.pointerId ?? 0)) emitPointer(type, e);
    };
    const prefix = hasPointer ? 'pointer' : 'mouse';
    bindEvent(win, prefix + 'move', outside('move'));
    bindEvent(win, prefix + 'up', outside('up'));
    if (hasPointer) bindEvent(win, 'pointercancel', outside('cancel'));
  }

  const emitKey = (type, e) => {
    const payload = {
      type,
      code: e.code || '',
      key: e.key || '',
      repeat: Boolean(e.repeat),
    };
    keyListeners.forEach((fn) => fn(payload));
  };
  bindEvent(win, 'keydown', (e) => emitKey('down', e));
  bindEvent(win, 'keyup', (e) => emitKey('up', e));

  return {
    canvas,
    audio,
    storage: (() => {
      try {
        return win && win.localStorage ? win.localStorage : undefined;
      } catch (_err) {
        return undefined;
      }
    })(),
    now() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    },
    requestFrame(cb) {
      return win.requestAnimationFrame(cb);
    },
    cancelFrame(id) {
      if (typeof win.cancelAnimationFrame === 'function') {
        win.cancelAnimationFrame(id);
      }
    },
    createImage() {
      return new win.Image();
    },
    createOffscreenCanvas(width, height) {
      if (!doc) return null;
      const off = doc.createElement('canvas');
      off.width = width;
      off.height = height;
      return off;
    },
    getViewport,
    getSafeArea() {
      return null;
    },
    exportImage(opts = {}) {
      if (!canvas || typeof canvas.toDataURL !== 'function') return null;
      return canvas.toDataURL(opts.type || 'image/png', opts.quality !== undefined ? opts.quality : 0.92);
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
    getGamepad(index = 0) {
      const nav = win && win.navigator;
      if (!nav || typeof nav.getGamepads !== 'function') return null;
      const pads = nav.getGamepads();
      const pad = pads && pads[index];
      if (!pad || !pad.connected) return null;
      return {
        id: pad.id || '',
        connected: true,
        axes: pad.axes ? Array.from(pad.axes) : [],
        buttons: pad.buttons ? pad.buttons.map((b) => Boolean(b && b.pressed)) : [],
      };
    },
    dispose() {
      for (let i = 0; i < cleanups.length; i++) {
        cleanups[i]();
      }
      cleanups.length = 0;
      active.forEach((_, id) => finish(id, false));
      resizeListeners.clear();
      visibilityListeners.clear();
      pointerListeners.clear();
      keyListeners.clear();
      muteListeners.clear();
      audio.dispose();
    },
  };
}
