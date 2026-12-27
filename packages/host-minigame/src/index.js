// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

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

function createMinigameAudio(api, audioMap, opts = {}) {
  const sfxCache = new Map();
  const maxSfxCache = opts.maxSfxCache !== undefined ? Math.max(1, opts.maxSfxCache) : 8;
  const maxConcurrent = opts.maxConcurrentAudio !== undefined ? Math.max(1, opts.maxConcurrentAudio) : 9;
  let bgmCtx = null;
  let bgmSrc = '';
  let bgmPlaying = false;
  let muted = false;
  let seq = 0;

  let playback = 0;
  const startBgm = () => {
    const token = ++playback;
    const fail = () => { if (token === playback) bgmPlaying = false; };
    try {
      const result = bgmCtx.play();
      if (result && typeof result.catch === 'function') result.catch(fail);
    } catch (_err) { fail(); }
  };
  const watchBgm = (track) => {
    const end = () => { if (bgmCtx === track) bgmPlaying = false; };
    track.onEnded?.(end);
    track.onError?.(end);
  };

  const resolveSrc = (keyOrUrl) => {
    if (audioMap && audioMap[keyOrUrl]) return audioMap[keyOrUrl];
    return keyOrUrl;
  };

  const countActiveSfx = () => {
    let n = 0;
    sfxCache.forEach((e) => { if (e.playing) n += 1; });
    return n;
  };

  const destroyEntry = (entry) => {
    entry.playing = false;
    try {
      if (typeof entry.ctx.stop === 'function') entry.ctx.stop();
      if (typeof entry.ctx.destroy === 'function') entry.ctx.destroy();
    } catch (_err) {}
  };

  const evict = (removeFromCache, allowActive) => {
    let victimKey = null;
    let victimSeq = Infinity;
    sfxCache.forEach((e, k) => {
      if (!removeFromCache && !e.playing) return;
      if (removeFromCache && !allowActive && e.playing) return;
      if (e.lastUsed < victimSeq) {
        victimSeq = e.lastUsed;
        victimKey = k;
      }
    });
    if (victimKey === null) return false;
    const victim = sfxCache.get(victimKey);
    if (removeFromCache) {
      sfxCache.delete(victimKey);
      destroyEntry(victim);
    } else {
      victim.playing = false;
      try { if (typeof victim.ctx.stop === 'function') victim.ctx.stop(); } catch (_err) {}
    }
    return true;
  };

  return {
    playSfx(keyOrUrl, playOpts = {}) {
      if (muted || !keyOrUrl || typeof api.createInnerAudioContext !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        let entry = sfxCache.get(src);
        if (!entry) {
          if (sfxCache.size >= maxSfxCache) {
            if (!evict(true, false)) evict(true, true);
          }
          const ctx = api.createInnerAudioContext();
          ctx.src = src;
          entry = { ctx, playing: false, lastUsed: 0 };
          if (typeof ctx.onEnded === 'function') ctx.onEnded(() => { entry.playing = false; });
          if (typeof ctx.onStop === 'function') ctx.onStop(() => { entry.playing = false; });
          if (typeof ctx.onError === 'function') ctx.onError(() => { entry.playing = false; });
          sfxCache.set(src, entry);
        } else {
          if (typeof entry.ctx.stop === 'function') entry.ctx.stop();
          if (typeof entry.ctx.seek === 'function') entry.ctx.seek(0);
          entry.playing = false;
        }
        const reservedBgm = bgmCtx && bgmPlaying ? 1 : 0;
        if (countActiveSfx() + reservedBgm >= maxConcurrent) {
          evict(false, true);
          if (countActiveSfx() + reservedBgm >= maxConcurrent) return;
        }
        entry.ctx.volume = playOpts.volume !== undefined ? playOpts.volume : 0.7;
        entry.playing = true;
        entry.lastUsed = ++seq;
        entry.ctx.play();
      } catch (_err) {
        // Ignore transient native audio errors
      }
    },

    playBgm(keyOrUrl, playOpts = {}) {
      if (!keyOrUrl || typeof api.createInnerAudioContext !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        if (!bgmCtx || bgmSrc !== src) {
          this.stopBgm();
          bgmCtx?.destroy?.();
          bgmCtx = api.createInnerAudioContext();
          bgmSrc = src;
          watchBgm(bgmCtx);
          bgmCtx.src = src;
        }
        bgmPlaying = true;
        bgmCtx.loop = playOpts.loop !== undefined ? Boolean(playOpts.loop) : true;
        bgmCtx.volume = playOpts.volume !== undefined ? playOpts.volume : 0.4;
        if (!muted) {
          if (countActiveSfx() >= maxConcurrent) evict(false, true);
          startBgm();
        }
      } catch (_err) {
        // Ignore native BGM errors
      }
    },

    stopBgm() {
      playback += 1;
      bgmPlaying = false;
      if (bgmCtx && typeof bgmCtx.stop === 'function') {
        try {
          bgmCtx.stop();
        } catch (_err) {}
      }
    },

    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (muted) {
        playback += 1;
        sfxCache.forEach((e) => {
          e.playing = false;
          try {
            if (typeof e.ctx.stop === 'function') e.ctx.stop();
          } catch (_err) {}
        });
        if (bgmCtx && typeof bgmCtx.pause === 'function') {
          try {
            bgmCtx.pause();
          } catch (_err) {}
        }
      } else if (bgmCtx && bgmPlaying && typeof bgmCtx.play === 'function') {
        try {
          startBgm();
        } catch (_err) {}
      }
    },

    isMuted() {
      return muted;
    },

    dispose() {
      sfxCache.forEach((e) => destroyEntry(e));
      sfxCache.clear();
      if (bgmCtx) {
        try {
          if (typeof bgmCtx.stop === 'function') bgmCtx.stop();
          if (typeof bgmCtx.destroy === 'function') bgmCtx.destroy();
        } catch (_err) {}
        bgmCtx = null;
      }
    },
  };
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
  const audio = createMinigameAudio(api, options.audioMap || null, options);

  const resizeListeners = new Set();
  const visibilityListeners = new Set();
  const pointerListeners = new Set();
  const muteListeners = new Set();
  const cleanups = [];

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
    width: Math.max(1, Number(sys.windowWidth) || canvas.width || 390),
    height: Math.max(1, Number(sys.windowHeight) || canvas.height || 844),
    dpr: Number(sys.pixelRatio) || 1,
  });

  const getSafeArea = () => {
    const vp = getViewport();
    const raw = sys.safeArea || {};
    const left = Math.max(0, Number(raw.left) || 0);
    const right = Math.min(vp.width, raw.right !== undefined ? Number(raw.right) : vp.width);
    let top = Math.max(0, Number(raw.top) || 0);
    const bottom = Math.min(vp.height, raw.bottom !== undefined ? Number(raw.bottom) : vp.height);
    const avoidAreas = [];

    if (typeof api.getMenuButtonBoundingClientRect === 'function') {
      try {
        const menu = api.getMenuButtonBoundingClientRect();
        if (menu && menu.width > 0 && menu.height > 0) {
          const mLeft = Number(menu.left) || 0;
          const mTop = Number(menu.top) || 0;
          const mRight = menu.right !== undefined ? Number(menu.right) : mLeft + Number(menu.width);
          const mBottom = menu.bottom !== undefined ? Number(menu.bottom) : mTop + Number(menu.height);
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

  const bindApiEvent = (onName, offName, handler) => {
    if (typeof api[onName] !== 'function') return;
    api[onName](handler);
    cleanups.push(() => {
      if (typeof api[offName] === 'function') {
        api[offName](handler);
      }
    });
  };

  bindApiEvent('onTouchStart', 'offTouchStart', (e) => emitPointer('down', e));
  bindApiEvent('onTouchMove', 'offTouchMove', (e) => emitPointer('move', e));
  bindApiEvent('onTouchEnd', 'offTouchEnd', (e) => emitPointer('up', e));
  bindApiEvent('onTouchCancel', 'offTouchCancel', (e) => emitPointer('cancel', e));

  bindApiEvent('onWindowResize', 'offWindowResize', (res) => {
    sys = readSysInfo();
    if (res && res.windowWidth) {
      sys = { ...sys, windowWidth: res.windowWidth, windowHeight: res.windowHeight };
    }
    const vp = getViewport();
    resizeListeners.forEach((fn) => fn(vp));
  });

  bindApiEvent('onShow', 'offShow', () => {
    visibilityListeners.forEach((fn) => fn(true));
  });

  bindApiEvent('onHide', 'offHide', () => {
    visibilityListeners.forEach((fn) => fn(false));
  });

  bindApiEvent('onAudioInterruptionBegin', 'offAudioInterruptionBegin', () => {
    muteListeners.forEach((fn) => fn(true));
  });

  bindApiEvent('onAudioInterruptionEnd', 'offAudioInterruptionEnd', () => {
    muteListeners.forEach((fn) => fn(false));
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

    requestFrame(cb) {
      if (typeof api.requestAnimationFrame === 'function') {
        return api.requestAnimationFrame(cb);
      }
      if (typeof g.requestAnimationFrame === 'function') {
        return g.requestAnimationFrame(cb);
      }
      const id = nextFallbackId++;
      const timer = setTimeout(() => {
        fallbackTimers.delete(id);
        cb(now());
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

    exportImage(opts = {}) {
      if (typeof api.canvasToTempFilePath === 'function') {
        return new Promise((resolve) => {
          api.canvasToTempFilePath({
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
    },

    storage: {
      getItem(key) {
        try {
          if (typeof api.getStorageSync === 'function') {
            const v = api.getStorageSync(key);
            return v === undefined || v === '' ? null : String(v);
          }
        } catch (_err) {}
        return null;
      },
      setItem(key, value) {
        try {
          if (typeof api.setStorageSync === 'function') api.setStorageSync(key, String(value));
        } catch (_err) {}
      },
      removeItem(key) {
        try {
          if (typeof api.removeStorageSync === 'function') api.removeStorageSync(key);
        } catch (_err) {}
      },
      clear() {
        try {
          if (typeof api.clearStorageSync === 'function') api.clearStorageSync();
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
      fallbackTimers.forEach((timer) => clearTimeout(timer));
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
