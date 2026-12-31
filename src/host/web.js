// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { finish as finishTasks } from '../core/scope.js';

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

function createWebAudio(win, audioMap, options = {}) {
  const sfxCache = new Map();
  const maxSfxCache = options.maxSfxCache !== undefined ? Math.max(1, options.maxSfxCache) : 16;
  const maxConcurrent = options.maxConcurrentAudio !== undefined ? Math.max(1, options.maxConcurrentAudio) : 12;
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
            el.addEventListener('error', () => { entry.playing = false; });
            el.addEventListener('pause', () => { if (el.paused !== false) entry.playing = false; });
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
        const token = ++seq;
        entry.lastUsed = token;
        const fail = () => { if (entry.lastUsed === token) entry.playing = false; };
        try { entry.el.play()?.catch?.(fail); } catch { fail(); }
      } catch (_err) {}
    },
    playBgm(keyOrUrl, playOpts = {}) {
      if (!keyOrUrl || !win || typeof win.Audio !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        const next = bgm && bgmSrc === src ? bgm : new win.Audio(src);
        next.loop = playOpts.loop !== undefined ? Boolean(playOpts.loop) : true;
        next.volume = playOpts.volume !== undefined ? playOpts.volume : 0.4;
        if (next !== bgm) {
          watchBgm(next);
          bgm?.pause?.();
          bgmSrc = src;
          bgm = next;
        }
        bgmPlaying = true;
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
  const safeAreaListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const keyListeners = new Set();
  const blurListeners = new Set();
  const focusListeners = new Set();
  const muteListeners = new Set();
  const cleanups = [() => audio.dispose()];

  // Measure in the same CSS space as clientX/clientY. Buffer pixels include DPR.
  const initialWidth = canvas.width || 390;
  const initialHeight = canvas.height || 844;
  // An intrinsic axis follows backing-buffer writes. Track CSS sizing per axis.
  function axis(key, initial) {
    let matched = initial;
    return (size) => {
      if (!size) return win?.[key === 'width' ? 'innerWidth' : 'innerHeight'] || initial;
      const style = canvas.style?.[key];
      if (size !== canvas[key] || (style && style !== 'auto')) {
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
    const rect = canvas.getBoundingClientRect?.();
    return {
      width: Math.max(1, width(canvas.clientWidth || rect?.width)),
      height: Math.max(1, height(canvas.clientHeight || rect?.height)),
      dpr: win.devicePixelRatio || 1,
    };
  };
  let viewport = measure();
  let pushedSafeArea;
  const getViewport = () => viewport;
  const resolveSafeArea = (vp = viewport) => (
    typeof options.safeArea === 'function'
      ? options.safeArea(vp)
      : (pushedSafeArea !== undefined ? pushedSafeArea : (options.safeArea ?? null))
  );
  const emitSafeArea = (snapshot) => {
    if (typeof options.safeArea !== 'function') pushedSafeArea = snapshot ?? null;
    safeAreaListeners.forEach((fn) => fn(snapshot));
  };
  const emitResize = () => {
    const next = measure();
    if (next.width === viewport.width && next.height === viewport.height && next.dpr === viewport.dpr) return;
    viewport = next;
    resizeListeners.forEach((fn) => fn(next));
    if (typeof options.safeArea === 'function') emitSafeArea(resolveSafeArea(next));
  };

  const active = new Map();
  const hasPointer = 'PointerEvent' in win;
  const finish = (id, notify) => {
    const point = active.get(id);
    if (!active.delete(id)) return false;
    if (hasPointer) {
      try { canvas.releasePointerCapture?.(id); } catch { /* Already released by the browser. */ }
    }
    if (notify) finishTasks(Array.from(pointerListeners, (fn) => () => fn({ ...point, type: 'cancel' })));
    return true;
  };
  const cancelAll = () => finishTasks(Array.from(active.keys(), (id) => () => finish(id, true)));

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

  const bindEvent = (target, name, handler, options) => {
    if (!target || typeof target.addEventListener !== 'function') return;
    const relay = (event) => handler?.(event);
    cleanups.push(() => {
      handler = null;
      target.removeEventListener(name, relay, options);
    });
    target.addEventListener(name, relay, options);
  };

  function release(...failures) {
    active.forEach((_point, id) => finish(id, false));
    for (const group of [resizeListeners, safeAreaListeners, visibilityListeners, pointerListeners,
      keyListeners, blurListeners, focusListeners, muteListeners]) group.clear();
    finishTasks(cleanups.splice(0).reverse(), ...failures);
  }

  try {
    bindEvent(win, 'resize', emitResize);

    if (typeof options.onSafeAreaChange === 'function') {
      const offSafeArea = options.onSafeAreaChange((snapshot) => emitSafeArea(snapshot));
      if (typeof offSafeArea === 'function') cleanups.push(offSafeArea);
    }

    if (typeof win.ResizeObserver === 'function' && canvas.nodeType === 1) {
      const observer = new win.ResizeObserver(emitResize);
      cleanups.push(() => observer.disconnect());
      observer.observe(canvas);
    }

    if (doc && typeof doc.addEventListener === 'function') {
      const onVis = () => {
        const visible = doc.visibilityState !== 'hidden';
        const tasks = Array.from(visibilityListeners, (fn) => () => fn(visible));
        if (!visible) tasks.push(cancelAll);
        finishTasks(tasks);
      };
      bindEvent(doc, 'visibilitychange', onVis);
    }

    if (options.pointerInput !== false) {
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

      if (!useTouch) {
        const outside = (type) => (e) => {
          if (e.target !== canvas && active.has(e.pointerId ?? 0)) emitPointer(type, e);
        };
        const prefix = hasPointer ? 'pointer' : 'mouse';
        bindEvent(win, prefix + 'move', outside('move'));
        bindEvent(win, prefix + 'up', outside('up'));
        if (hasPointer) bindEvent(win, 'pointercancel', outside('cancel'));
      }
    }

    bindEvent(win, 'blur', () => {
      finishTasks([cancelAll, () => finishTasks(blurListeners)]);
    });

    bindEvent(win, 'focus', () => focusListeners.forEach((fn) => fn()));

    const emitKey = (type, e) => {
      const payload = {
        type,
        code: e.code || '',
        key: e.key || '',
        repeat: Boolean(e.repeat),
      };
      keyListeners.forEach((fn) => fn(payload));
    };
    if (options.keyboardInput !== false) {
      bindEvent(win, 'keydown', (e) => emitKey('down', e));
      bindEvent(win, 'keyup', (e) => emitKey('up', e));
    }
  } catch (error) {
    release(error);
  }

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
      return win.performance?.now?.() ?? Date.now();
    },
    requestFrame(callback) {
      return win.requestAnimationFrame(callback);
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
      return resolveSafeArea();
    },
    exportImage(options = {}) {
      if (!canvas || typeof canvas.toDataURL !== 'function') return null;
      return canvas.toDataURL(options.type || 'image/png', options.quality !== undefined ? options.quality : 0.92);
    },
    onResize(fn) {
      resizeListeners.add(fn);
      return () => resizeListeners.delete(fn);
    },
    onSafeAreaChange(fn) {
      safeAreaListeners.add(fn);
      return () => safeAreaListeners.delete(fn);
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
    onBlur(fn) {
      blurListeners.add(fn);
      return () => blurListeners.delete(fn);
    },
    onFocus(fn) {
      focusListeners.add(fn);
      return () => focusListeners.delete(fn);
    },
    onKey(fn) {
      keyListeners.add(fn);
      return () => keyListeners.delete(fn);
    },
    getGamepad(index = 0) {
      let pads;
      try { pads = win.navigator?.getGamepads?.(); } catch (error) {
        if (error?.name === 'SecurityError' || error?.name === 'NotAllowedError') return null;
        throw error;
      }
      const pad = pads && pads[index];
      if (!pad || !pad.connected) return null;
      return {
        id: pad.id || '',
        connected: true,
        axes: pad.axes ? Array.from(pad.axes) : [],
        buttons: pad.buttons ? pad.buttons.map((b) => Boolean(b && b.pressed)) : [],
      };
    },
    dispose() { release(); },
  };
}
