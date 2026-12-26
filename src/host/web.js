// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function getCanvasPoint(e, canvas) {
  const src =
    (e.changedTouches && e.changedTouches[0]) ||
    (e.touches && e.touches[0]) ||
    e;
  const cx = typeof src.clientX === 'number' ? src.clientX : 0;
  const cy = typeof src.clientY === 'number' ? src.clientY : 0;
  const rect = typeof canvas.getBoundingClientRect === 'function'
    ? canvas.getBoundingClientRect()
    : { left: 0, top: 0 };
  return {
    clientX: cx - (rect.left || 0),
    clientY: cy - (rect.top || 0),
    id: typeof src.identifier === 'number' ? src.identifier : (typeof e.pointerId === 'number' ? e.pointerId : 0),
  };
}

function createWebAudio(win, audioMap) {
  const sfxCache = new Map();
  let bgm = null;
  let bgmSrc = '';
  let bgmPlaying = false;
  let muted = false;

  const resolveSrc = (keyOrUrl) => (audioMap && audioMap[keyOrUrl]) || keyOrUrl;

  return {
    playSfx(keyOrUrl, opts = {}) {
      if (muted || !keyOrUrl || !win || typeof win.Audio !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        let el = sfxCache.get(src);
        if (!el) {
          el = new win.Audio(src);
          sfxCache.set(src, el);
        }
        el.currentTime = 0;
        el.volume = opts.volume !== undefined ? opts.volume : 0.7;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_err) {}
    },
    playBgm(keyOrUrl, opts = {}) {
      if (!keyOrUrl || !win || typeof win.Audio !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        if (!bgm || bgmSrc !== src) {
          if (bgm && typeof bgm.pause === 'function') bgm.pause();
          bgmSrc = src;
          bgm = new win.Audio(src);
        }
        bgmPlaying = true;
        bgm.loop = opts.loop !== undefined ? Boolean(opts.loop) : true;
        bgm.volume = opts.volume !== undefined ? opts.volume : 0.4;
        if (!muted) {
          const p = bgm.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_err) {}
    },
    stopBgm() {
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
        sfxCache.forEach((el) => {
          try { el.pause(); } catch (_err) {}
        });
        if (bgm) {
          try { bgm.pause(); } catch (_err) {}
        }
      } else if (bgm && bgmPlaying) {
        try {
          const p = bgm.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_err) {}
      }
    },
    isMuted() {
      return muted;
    },
    dispose() {
      this.stopBgm();
      sfxCache.forEach((el) => {
        try { el.pause(); } catch (_err) {}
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
  const audio = createWebAudio(win, options.audioMap || null);

  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const keyListeners = new Set();
  const muteListeners = new Set();
  const cleanups = [];

  const getViewport = () => ({
    width: Math.max(1, win.innerWidth || canvas.clientWidth || canvas.width || 390),
    height: Math.max(1, win.innerHeight || canvas.clientHeight || canvas.height || 844),
    dpr: win.devicePixelRatio || 1,
  });

  const emitResize = () => {
    const vp = getViewport();
    resizeListeners.forEach((fn) => fn(vp));
  };

  if (typeof win.addEventListener === 'function') {
    win.addEventListener('resize', emitResize);
    cleanups.push(() => win.removeEventListener('resize', emitResize));
  }

  if (doc && typeof doc.addEventListener === 'function') {
    const onVis = () => {
      const visible = doc.visibilityState !== 'hidden';
      visibilityListeners.forEach((fn) => fn(visible));
    };
    doc.addEventListener('visibilitychange', onVis);
    cleanups.push(() => doc.removeEventListener('visibilitychange', onVis));
  }

  const emitPointer = (type, e) => {
    const pt = getCanvasPoint(e, canvas);
    const payload = { type, clientX: pt.clientX, clientY: pt.clientY, id: pt.id };
    pointerListeners.forEach((fn) => fn(payload));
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
      resizeListeners.clear();
      visibilityListeners.clear();
      pointerListeners.clear();
      keyListeners.clear();
      muteListeners.clear();
      audio.dispose();
    },
  };
}
