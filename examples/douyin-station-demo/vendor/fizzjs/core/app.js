// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { AssetLoader } from './assets.js';
import { SafeLayout } from './safe-layout.js';
import { TweenManager } from './tween.js';

const MAX_DT_MS = 100;

export function createApp(options) {
  if (!options || !options.host) {
    throw new Error('FizzJS: createApp requires a valid HostAdapter in options.host');
  }

  const host = options.host;
  const designWidth = options.designWidth || 720;
  const designHeight = options.designHeight || 1560;
  const maxDpr = options.maxDpr || 2;

  const layout = new SafeLayout(designWidth, designHeight);
  const assets = new AssetLoader(host, options.theme || null);
  const tweens = new TweenManager();

  const applyViewport = (vp) => {
    const clampedDpr = Math.min(Math.max(1, vp.dpr || 1), maxDpr);
    layout.updateViewport(vp.width, vp.height, clampedDpr);
    if (host.canvas.width !== layout.physicalWidth) {
      host.canvas.width = layout.physicalWidth;
    }
    if (host.canvas.height !== layout.physicalHeight) {
      host.canvas.height = layout.physicalHeight;
    }
  };

  // Initialize backing canvas size before acquiring the 2D context
  applyViewport(host.getViewport());
  const ctx = host.canvas.getContext('2d');
  if (!ctx) {
    throw new Error('FizzJS: failed to acquire 2D rendering context from host canvas');
  }

  const initialSafeArea = host.getSafeArea ? host.getSafeArea() : null;
  if (initialSafeArea) {
    layout.updateSafeArea(initialSafeArea);
  }

  let activeScene = null;
  let running = false;
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastTimeMs = 0;
  let hasLastTime = false;
  const afterRenderQueue = [];

  const handlePointer = (evt) => {
    if (destroyed || paused || !activeScene) return;
    const pt = layout.screenToDesign(evt.clientX, evt.clientY);
    if (!layout.isPointInteractive(pt.x, pt.y) && evt.type === 'down') {
      return;
    }
    if (typeof activeScene._handlePointer === 'function') {
      activeScene._handlePointer(evt.type, pt.x, pt.y, evt.id || 0);
    }
  };

  const unsubs = [];
  if (host.onResize) {
    unsubs.push(
      host.onResize((vp) => {
        if (destroyed) return;
        applyViewport(vp);
        const sa = host.getSafeArea ? host.getSafeArea() : null;
        if (sa) layout.updateSafeArea(sa);
      }),
    );
  }
  if (host.onVisibilityChange) {
    unsubs.push(
      host.onVisibilityChange((visible) => {
        if (destroyed) return;
        if (visible) app.resume();
        else app.pause();
      }),
    );
  }
  if (host.onPointer) {
    unsubs.push(host.onPointer(handlePointer));
  }

  const renderFrame = (dtMs) => {
    tweens.update(dtMs);
    if (activeScene) {
      if (activeScene.tweens) activeScene.tweens.update(dtMs);
      if (typeof activeScene._update === 'function') {
        activeScene._update(dtMs);
      }
      if (typeof activeScene._render === 'function') {
        activeScene._render(ctx, layout);
      }
    }

    if (afterRenderQueue.length > 0) {
      const callbacks = afterRenderQueue.splice(0, afterRenderQueue.length);
      for (let i = 0; i < callbacks.length; i++) {
        callbacks[i]();
      }
    }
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
    assets,
    tweens,
    designWidth,
    designHeight,

    get scene() {
      return activeScene;
    },

    get isRunning() {
      return running;
    },

    get isPaused() {
      return paused;
    },

    mount(nextScene) {
      if (destroyed) return;
      if (activeScene && activeScene !== nextScene) {
        if (typeof activeScene.onUnmount === 'function') {
          activeScene.onUnmount();
        }
        if (activeScene.tweens) {
          activeScene.tweens.clear();
        }
      }
      activeScene = nextScene || null;
      if (activeScene && typeof activeScene.onMount === 'function') {
        activeScene.onMount(app);
      }
    },

    start() {
      if (destroyed || running) return;
      running = true;
      paused = false;
      lastTimeMs = host.now();
      hasLastTime = true;
      rafId = host.requestFrame(tick);
    },

    stop() {
      if (!running) return;
      running = false;
      if (rafId) {
        host.cancelFrame(rafId);
        rafId = 0;
      }
    },

    pause() {
      paused = true;
    },

    resume() {
      if (destroyed) return;
      paused = false;
      lastTimeMs = host.now();
      hasLastTime = true;
      if (!running) {
        app.start();
      }
    },

    afterNextRender(fn) {
      if (typeof fn === 'function') {
        afterRenderQueue.push(fn);
      }
    },

    step(dtMs = 16.67) {
      if (destroyed || paused) return;
      renderFrame(Math.max(0, Math.min(dtMs, MAX_DT_MS)));
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      app.stop();
      if (activeScene) {
        if (typeof activeScene.onUnmount === 'function') {
          activeScene.onUnmount();
        }
        if (typeof activeScene.dispose === 'function') {
          activeScene.dispose();
        }
        activeScene = null;
      }
      tweens.clear();
      assets.clear();
      afterRenderQueue.length = 0;
      for (let i = 0; i < unsubs.length; i++) {
        if (typeof unsubs[i] === 'function') unsubs[i]();
      }
      unsubs.length = 0;
      if (typeof host.dispose === 'function') {
        host.dispose();
      }
    },
  };

  return app;
}
