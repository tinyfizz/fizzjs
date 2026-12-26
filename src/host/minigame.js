// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

function resolveMinigameApi(explicitApi) {
  if (explicitApi) return explicitApi;
  const g = typeof globalThis !== 'undefined' ? globalThis : null;
  if (!g) return null;
  return g.wx || g.tt || g.ks || g.my || null;
}

function getTouchPoint(e) {
  const src =
    (e && e.changedTouches && e.changedTouches[0]) ||
    (e && e.touches && e.touches[0]) ||
    e ||
    {};
  const clientX = typeof src.clientX === 'number' ? src.clientX : (typeof src.x === 'number' ? src.x : 0);
  const clientY = typeof src.clientY === 'number' ? src.clientY : (typeof src.y === 'number' ? src.y : 0);
  const id = typeof src.identifier === 'number' ? src.identifier : 0;
  return { clientX, clientY, id };
}

function createMinigameAudio(api, audioMap) {
  const sfxCache = new Map();
  let bgmCtx = null;
  let bgmSrc = '';
  let bgmPlaying = false;
  let muted = false;

  const resolveSrc = (keyOrUrl) => {
    if (audioMap && audioMap[keyOrUrl]) return audioMap[keyOrUrl];
    return keyOrUrl;
  };

  return {
    playSfx(keyOrUrl, opts = {}) {
      if (muted || !keyOrUrl || typeof api.createInnerAudioContext !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        let ctx = sfxCache.get(src);
        if (!ctx) {
          ctx = api.createInnerAudioContext();
          ctx.src = src;
          sfxCache.set(src, ctx);
        } else {
          if (typeof ctx.stop === 'function') ctx.stop();
          if (typeof ctx.seek === 'function') ctx.seek(0);
        }
        ctx.volume = opts.volume !== undefined ? opts.volume : 0.7;
        ctx.play();
      } catch (_err) {
        // Ignore transient native audio errors
      }
    },

    playBgm(keyOrUrl, opts = {}) {
      if (!keyOrUrl || typeof api.createInnerAudioContext !== 'function') return;
      const src = resolveSrc(keyOrUrl);
      try {
        if (!bgmCtx) {
          bgmCtx = api.createInnerAudioContext();
        }
        if (bgmSrc !== src) {
          bgmSrc = src;
          bgmCtx.src = src;
        }
        bgmPlaying = true;
        bgmCtx.loop = opts.loop !== undefined ? Boolean(opts.loop) : true;
        bgmCtx.volume = opts.volume !== undefined ? opts.volume : 0.4;
        if (!muted) bgmCtx.play();
      } catch (_err) {
        // Ignore native BGM errors
      }
    },

    stopBgm() {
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
        sfxCache.forEach((ctx) => {
          try {
            if (typeof ctx.stop === 'function') ctx.stop();
          } catch (_err) {}
        });
        if (bgmCtx && typeof bgmCtx.pause === 'function') {
          try {
            bgmCtx.pause();
          } catch (_err) {}
        }
      } else if (bgmCtx && bgmPlaying && typeof bgmCtx.play === 'function') {
        try {
          bgmCtx.play();
        } catch (_err) {}
      }
    },

    isMuted() {
      return muted;
    },

    dispose() {
      sfxCache.forEach((ctx) => {
        try {
          if (typeof ctx.stop === 'function') ctx.stop();
          if (typeof ctx.destroy === 'function') ctx.destroy();
        } catch (_err) {}
      });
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
  const audio = createMinigameAudio(api, options.audioMap || null);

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
    const pt = getTouchPoint(e);
    const payload = { type, clientX: pt.clientX, clientY: pt.clientY, id: pt.id };
    pointerListeners.forEach((fn) => fn(payload));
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

  return {
    canvas,
    audio,

    now() {
      if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return performance.now();
      }
      return Date.now();
    },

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
        cb(Date.now());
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

    ads: typeof api.createRewardedVideoAd === 'function'
      ? {
          showRewardedVideo({ adUnitId }) {
            return new Promise((resolve) => {
              let ad;
              try {
                ad = api.createRewardedVideoAd({ adUnitId });
              } catch (_err) {
                resolve({ rewarded: false, reason: 'create-failed' });
                return;
              }
              let settled = false;
              const cleanup = () => {
                if (typeof ad.offClose === 'function') ad.offClose(onClose);
                if (typeof ad.offError === 'function') ad.offError(onError);
              };
              const finish = (result) => {
                if (settled) return;
                settled = true;
                cleanup();
                resolve(result);
              };
              const onClose = (res) => {
                const ended = !res || res.isEnded !== false;
                finish({ rewarded: ended, reason: ended ? undefined : 'skipped' });
              };
              const onError = (err) => {
                finish({ rewarded: false, reason: (err && err.errMsg) || 'ad-error' });
              };
              if (typeof ad.onClose === 'function') ad.onClose(onClose);
              if (typeof ad.onError === 'function') ad.onError(onError);
              try {
                const showP = ad.show();
                if (showP && typeof showP.catch === 'function') {
                  showP.catch(() => {
                    if (settled) return;
                    if (typeof ad.load === 'function') {
                      ad.load()
                        .then(() => (settled ? undefined : ad.show()))
                        .catch(() => onError({ errMsg: 'load-failed' }));
                    } else {
                      onError({ errMsg: 'show-failed' });
                    }
                  });
                }
              } catch (_err) {
                onError({ errMsg: 'show-threw' });
              }
            });
          },
        }
      : undefined,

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
