// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { AssetLoader } from './assets.js';
import { EventBus } from './events.js';
import { createResponsiveMetrics } from './metrics.js';
import { createRng } from './rng.js';
import { SafeLayout } from './safe-layout.js';
import { createScope } from './scope.js';
import { TimerManager } from './timer.js';
import { TweenManager } from './tween.js';

const MAX_DT_MS = 100;
const MAX_FIXED_STEPS_PER_FRAME = 5;

export function createApp(options) {
  if (!options || !options.host) {
    throw new Error('FizzJS: createApp requires a valid HostAdapter in options.host');
  }

  const host = options.host;
  const designWidth = options.designWidth || 720;
  const designHeight = options.designHeight || 1560;
  const maxDpr = options.maxDpr || 2;
  const fixedStepMs = options.fixedStepMs > 0 ? options.fixedStepMs : 0;
  const fontFamily = options.fontFamily || 'sans-serif';

  const events = new EventBus();
  const layout = new SafeLayout(designWidth, designHeight);
  const metricOverrides = {
    ...(options.theme && options.theme.metrics ? options.theme.metrics : null),
    ...(options.uiScale !== undefined ? { uiScale: options.uiScale } : null),
  };
  const metrics = createResponsiveMetrics(layout, metricOverrides, () => {
    events.emit('metricsChange', metrics);
  });
  const assets = new AssetLoader(host, options.theme || null);
  const tweens = new TweenManager();
  const timers = new TimerManager();
  const rng = createRng(options.seed !== undefined ? options.seed : 0x6d2b79f5);

  let timeScale = options.timeScale !== undefined ? Math.max(0, options.timeScale) : 1;
  let activeScene = null;
  let pendingMount = null;
  let running = false;
  let startedByLoop = false;
  let paused = false;
  let destroyed = false;
  let userMuted = Boolean(host.audio && typeof host.audio.isMuted === 'function' && host.audio.isMuted());
  let suspendedByVisibility = false;
  let pausedByVisibility = false;
  let inFrame = false;
  let mounting = false;

  const syncAudioMute = () => {
    if (host.audio && typeof host.audio.setMuted === 'function') {
      host.audio.setMuted(userMuted || suspendedByVisibility);
    }
  };
  let firstRendered = false;
  let rafId = 0;
  let lastTimeMs = 0;
  let hasLastTime = false;
  let accumulatorMs = 0;
  const afterRenderQueue = [];
  let appScope = null;

  const canvas = host.canvas || (typeof host.getCanvas === 'function' ? host.getCanvas() : null);
  if (!canvas) {
    throw new Error('FizzJS: host adapter must provide canvas or getCanvas()');
  }

  const rendererMode = options.renderer || '2d';

  const applyViewport = (vp) => {
    const safeVp = vp || { width: designWidth, height: designHeight, dpr: 1 };
    const clampedDpr = Math.min(Math.max(1, safeVp.dpr || 1), maxDpr);
    layout.updateViewport(safeVp.width, safeVp.height, clampedDpr);
    if (rendererMode !== 'none') {
      if (canvas.width !== layout.physicalWidth) {
        canvas.width = layout.physicalWidth;
      }
      if (canvas.height !== layout.physicalHeight) {
        canvas.height = layout.physicalHeight;
      }
    }
  };

  // Initialize backing canvas size before acquiring the 2D context
  applyViewport(host.getViewport());
  const ctx = rendererMode === 'none' ? null : canvas.getContext('2d');
  if (rendererMode !== 'none' && !ctx) {
    throw new Error('FizzJS: failed to acquire 2D rendering context from host canvas');
  }

  const initialSafeArea = host.getSafeArea ? host.getSafeArea() : null;
  if (initialSafeArea) {
    layout.updateSafeArea(initialSafeArea);
  }

  // Serialize mount requests made by lifecycle callbacks. The newest request wins.
  const flushPendingMount = () => {
    if (mounting || !pendingMount) return;
    mounting = true;
    try {
      while (pendingMount && !destroyed) {
        const { scene, disposePrev } = pendingMount;
        pendingMount = null;
        const prev = activeScene;
        if (scene === prev || scene?.destroyed) continue;
        if (prev) {
          activeScene = null;
          prev.onUnmount?.();
          prev.tweens?.clear();
          prev.timers?.clear();
          if (disposePrev) prev.dispose?.();
          if (destroyed) return;
          if (pendingMount && (pendingMount.scene?.destroyed || (disposePrev && pendingMount.scene === prev))) {
            pendingMount = null;
          }
          if (pendingMount) continue;
        }
        activeScene = scene?.destroyed ? null : scene;
        activeScene?.onMount?.(app);
        if (!destroyed && (!pendingMount || pendingMount.scene === activeScene)) {
          events.emit('sceneChange', activeScene, prev);
        }
      }
    } finally {
      mounting = false;
    }
  };

  const handlePointer = (evt) => {
    if (destroyed || paused || suspendedByVisibility || !activeScene || !evt) return;
    const sx = evt.clientX !== undefined ? evt.clientX : evt.x;
    const sy = evt.clientY !== undefined ? evt.clientY : evt.y;
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
    const pt = layout.screenToDesign(sx, sy);
    if (!layout.isPointInteractive(pt.x, pt.y) && evt.type === 'down') {
      return;
    }
    const outerFrame = inFrame;
    inFrame = true;
    try {
      if (typeof activeScene._handlePointer === 'function') {
        activeScene._handlePointer(evt.type, pt.x, pt.y, evt.id || 0, layout);
      }
    } finally {
      inFrame = outerFrame;
    }
    if (!outerFrame) flushPendingMount();
  };

  const unsubs = [];
  if (host.onResize) {
    unsubs.push(
      host.onResize((vp) => {
        if (destroyed) return;
        applyViewport(vp);
        if (host.getSafeArea && !host.onSafeAreaChange) {
          layout.updateSafeArea(host.getSafeArea());
          events.emit('safeAreaChange', layout);
        }
        events.emit('resize', layout);
      }),
    );
  }
  if (host.onSafeAreaChange) {
    unsubs.push(
      host.onSafeAreaChange((sa) => {
        if (destroyed) return;
        layout.updateSafeArea(sa);
        events.emit('safeAreaChange', layout);
      }),
    );
  }
  if (host.onVisibilityChange) {
    unsubs.push(
      host.onVisibilityChange((visible) => {
        if (destroyed) return;
        if (visible) {
          suspendedByVisibility = false;
          syncAudioMute();
          if (pausedByVisibility) {
            pausedByVisibility = false;
            app.resume();
          }
        } else {
          suspendedByVisibility = true;
          syncAudioMute();
          if (!paused) {
            pausedByVisibility = true;
            app.pause();
          }
        }
      }),
    );
  }
  if (host.onMuteChange) {
    unsubs.push(
      host.onMuteChange((muted) => {
        if (destroyed) return;
        userMuted = Boolean(muted);
        syncAudioMute();
        events.emit('muteChange', userMuted);
      }),
    );
  }
  if (host.onPointer) {
    unsubs.push(host.onPointer(handlePointer));
  }

  const updateWorld = (dtMs) => {
    timers.update(dtMs);
    if (destroyed) return;
    tweens.update(dtMs);
    if (destroyed) return;
    if (activeScene) {
      if (activeScene.timers) activeScene.timers.update(dtMs);
      if (destroyed) return;
      if (activeScene.tweens) activeScene.tweens.update(dtMs);
      if (destroyed) return;
      if (typeof activeScene._update === 'function') {
        activeScene._update(dtMs);
      }
    }
  };

  const stepSimulation = (dtMs) => {
    events.emit('beforeTick', dtMs);
    if (destroyed) return;
    const scaledDt = dtMs * timeScale;
    if (fixedStepMs > 0) {
      accumulatorMs += scaledDt;
      let steps = 0;
      while (!destroyed && !paused && accumulatorMs >= fixedStepMs && steps < MAX_FIXED_STEPS_PER_FRAME) {
        updateWorld(fixedStepMs);
        if (!destroyed) events.emit('afterFixedUpdate', fixedStepMs);
        flushPendingMount();
        accumulatorMs -= fixedStepMs;
        steps += 1;
      }
      if (steps === MAX_FIXED_STEPS_PER_FRAME && accumulatorMs > fixedStepMs) {
        accumulatorMs = 0;
      }
    } else {
      updateWorld(scaledDt);
    }
    if (!destroyed) events.emit('afterUpdate', scaledDt);
  };

  const finalizeFrame = (didRender, readyCount) => {
    if (destroyed) return;
    if (!inFrame) flushPendingMount();
    if (destroyed || !didRender) return;

    if (!firstRendered) {
      firstRendered = true;
      events.emit('firstRender');
    }

    if (!destroyed && readyCount) {
      const callbacks = afterRenderQueue.splice(0, readyCount);
      for (let i = 0; !destroyed && i < callbacks.length; i++) {
        callbacks[i]();
      }
    }
  };

  const renderOnly = () => {
    if (destroyed) return;
    const readyCount = afterRenderQueue.length;
    let didRender = false;
    const outerFrame = inFrame;
    inFrame = true;
    try {
      if (!destroyed && ctx && activeScene && typeof activeScene._render === 'function') {
        activeScene._render(ctx, layout);
        didRender = true;
        if (!destroyed) events.emit('afterRender', ctx, layout);
      }
    } finally {
      inFrame = outerFrame;
    }
    finalizeFrame(didRender, readyCount);
  };

  const runUpdate = (dtMs) => {
    if (destroyed) return;
    const outerFrame = inFrame;
    inFrame = true;
    try {
      stepSimulation(dtMs);
    } finally {
      inFrame = outerFrame;
    }
    if (!outerFrame) flushPendingMount();
  };

  const renderFrame = (dtMs) => {
    runUpdate(dtMs);
    renderOnly();
  };

  const tick = (nowMs) => {
    if (!running || destroyed) return;
    rafId = host.requestFrame(tick);
    if (paused) {
      lastTimeMs = nowMs;
      hasLastTime = true;
      return;
    }
    const rawDt = hasLastTime ? nowMs - lastTimeMs : 16.67;
    lastTimeMs = nowMs;
    hasLastTime = true;
    const dtMs = Math.max(0, Math.min(rawDt, MAX_DT_MS));
    renderFrame(dtMs);
  };

  const app = {
    host,
    ctx,
    layout,
    metrics,
    assets,
    tweens,
    timers,
    rng,
    designWidth,
    designHeight,
    fontFamily,
    dp(pt) {
      return metrics.dp(pt);
    },

    get scene() {
      return activeScene;
    },

    get isRunning() {
      return running;
    },

    get isPaused() {
      return paused;
    },

    get timeScale() {
      return timeScale;
    },

    set timeScale(v) {
      timeScale = Math.max(0, Number(v) || 0);
    },

    on(event, fn) {
      return events.on(event, fn);
    },

    once(event, fn) {
      return events.once(event, fn);
    },

    off(event, fn) {
      events.off(event, fn);
    },

    track(item) {
      if (destroyed) {
        const tmp = createScope('FizzJS app');
        tmp.track(item);
        tmp.flush();
        return item;
      }
      if (!appScope) appScope = createScope('FizzJS app');
      return appScope.track(item);
    },

    untrack(item) {
      if (appScope) appScope.untrack(item);
    },

    mount(nextScene, opts) {
      if (destroyed || nextScene?.destroyed) return;
      pendingMount = { scene: nextScene || null, disposePrev: Boolean(opts?.disposePrev) };
      if (!inFrame) flushPendingMount();
    },

    replaceScene(nextScene) {
      app.mount(nextScene, { disposePrev: true });
    },

    cancelPointers(immediate = false) {
      if (activeScene && typeof activeScene.cancelPointers === 'function') {
        activeScene.cancelPointers(immediate);
      }
    },

    start() {
      if (destroyed || running) return;
      running = true;
      startedByLoop = true;
      paused = false;
      lastTimeMs = host.now();
      hasLastTime = true;
      rafId = host.requestFrame(tick);
    },

    stop() {
      if (!running) return;
      running = false;
      startedByLoop = false;
      if (rafId) {
        host.cancelFrame(rafId);
        rafId = 0;
      }
    },

    pause() {
      if (destroyed || paused) return;
      paused = true;
      app.cancelPointers(true);
      events.emit('pause');
    },

    resume() {
      if (destroyed) return;
      const wasPaused = paused;
      paused = false;
      lastTimeMs = host.now();
      hasLastTime = true;
      if (startedByLoop && !running) {
        app.start();
      }
      if (wasPaused) {
        events.emit('resume');
      }
    },

    afterNextRender(fn) {
      if (!destroyed && typeof fn === 'function') {
        afterRenderQueue.push(fn);
      }
    },

    update(dtMs = 16.67) {
      if (destroyed || paused) return;
      runUpdate(Math.max(0, Math.min(dtMs, MAX_DT_MS)));
    },

    render() {
      renderOnly();
    },

    step(dtMs = 16.67) {
      if (destroyed || paused) return;
      renderFrame(Math.max(0, Math.min(dtMs, MAX_DT_MS)));
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      app.stop();
      pendingMount = null;
      const sceneToDispose = activeScene;
      activeScene = null;
      try {
        if (sceneToDispose) {
          if (typeof sceneToDispose.onUnmount === 'function') {
            sceneToDispose.onUnmount();
          }
          if (typeof sceneToDispose.dispose === 'function') {
            sceneToDispose.dispose();
          }
        }
      } finally {
        if (appScope) appScope.flush();
        tweens.clear();
        timers.clear();
        assets.clear();
        events.clear();
        afterRenderQueue.length = 0;
        for (let i = 0; i < unsubs.length; i++) {
          if (typeof unsubs[i] === 'function') {
            try { unsubs[i](); } catch (_err) {}
          }
        }
        unsubs.length = 0;
        if (typeof host.dispose === 'function') {
          host.dispose();
        }
      }
    },
  };

  return app;
}
