// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { AssetLoader } from './assets.js';
import { EventBus, emitCleanup } from './events.js';
import { createResponsiveMetrics } from './metrics.js';
import { createRng } from './rng.js';
import { SafeLayout } from './safe-layout.js';
import { createScope, mounts, finish } from './scope.js';
import { TimerManager } from './timer.js';
import { TweenManager } from './tween.js';

const hosts = new WeakSet();
const MAX_DT_MS = 100;
const MAX_STEPS = 5;

function duration(value) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError('Expected finite nonnegative time');
  return value;
}

export function createApp(options = {}) {
  const { host, designWidth = 720, designHeight = 1560, maxDpr = 2, theme, renderer = '2d' } = options;
  if (!host || hosts.has(host)) throw new Error('Expected an available host');
  const fixed = duration(options.fixedStepMs ?? 0);
  let scale = duration(options.timeScale ?? 1);
  let limit = Infinity;
  const layout = new SafeLayout(designWidth, designHeight);
  const events = new EventBus();
  const metrics = createResponsiveMetrics(layout, {
    ...theme?.metrics, uiScale: options.uiScale ?? theme?.metrics?.uiScale,
  }, () => events.emit('metricsChange', metrics));
  const assets = new AssetLoader(host, theme);
  const tweens = new TweenManager();
  const timers = new TimerManager();
  const scope = createScope();
  const subscriptions = createScope();
  const queue = [];
  let scene = null;
  let pending;
  let mounting = false;
  let busy = false;
  let destroyed = false;
  let hidden = false;
  let manualPause = false;
  let paused = false;
  let rendered = false;
  let canvas, ctx = null;
  let loop, frameId, lastTime;
  let elapsed = 0, tickCount = 0, droppedMs = 0;

  function viewport(view = {}) {
    layout.updateViewport(view?.width, view?.height, Math.min(view?.dpr || 1, maxDpr));
    if (canvas) {
      if (canvas.width !== layout.physicalWidth) canvas.width = layout.physicalWidth;
      if (canvas.height !== layout.physicalHeight) canvas.height = layout.physicalHeight;
    }
  }

  function safeArea(snapshot) {
    layout.updateSafeArea(snapshot);
    events.emit('safeAreaChange', layout);
  }

  function syncPause() {
    const next = hidden || manualPause;
    if (destroyed || next === paused) return;
    paused = next;
    if (paused) app.cancelPointers(true);
    else if (loop) lastTime = host.now();
    events.emit(paused ? 'pause' : 'resume');
  }

  function detach(dispose) {
    const prev = scene;
    scene = null;
    const lifetime = mounts.get(prev);
    lifetime.closing = true;
    finish([
      () => prev.onUnmount?.(),
      () => lifetime.flush(),
      () => prev.timers?.clear(),
      () => prev.tweens?.clear(),
      () => { if (dispose) prev.dispose?.(); },
      () => mounts.delete(prev),
    ]);
  }

  function flush() {
    if (mounting || !pending) return;
    mounting = true;
    try {
      while (pending && !destroyed) {
        const { next, dispose } = pending;
        pending = null;
        const prev = scene;
        if (prev === next || next?.destroyed) continue;
        if (next && mounts.has(next)) throw new Error('Scene already mounted');
        if (prev) {
          detach(dispose);
          if (destroyed) return;
          if (pending && (pending.next?.destroyed || (dispose && pending.next === prev))) pending = null;
          if (pending) continue;
        }
        if (next && !next.destroyed) {
          if (mounts.has(next)) throw new Error('Scene already mounted');
          const lifetime = createScope();
          mounts.set(next, lifetime);
          scene = next;
          try {
            next.onMount?.(app);
          } catch (error) {
            if (scene) finish([() => detach(false)], error);
            throw error;
          }
        }
        if (!destroyed && (!pending || pending.next === scene)) events.emit('sceneChange', scene, prev);
      }
    } finally {
      pending = null;
      mounting = false;
    }
  }

  function pass(fn, value) {
    const outer = busy;
    busy = true;
    try {
      fn(value);
    } catch (error) {
      busy = outer;
      if (!busy && pending) finish([flush], error);
      throw error;
    }
    busy = outer;
    if (!busy) flush();
  }

  function pointer(event) {
    if (paused || mounting || !event) return;
    const { type, id = 0, clientX = event.x, clientY = event.y } = event;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
    const { x, y } = layout.screenToDesign(clientX, clientY);
    const down = type === 'down';
    if (down && !layout.isPointInteractive(x, y)) return scene?.handlePointer?.('cancel', x, y, id, layout);
    if (!scene?.handlePointer?.(type, x, y, id, layout) && down && !destroyed && !paused && !pending) {
      events.emit('unhandledPointerDown', x, y, id);
    }
  }

  function simulate(dtMs) {
    tickCount++;
    timers.update(dtMs);
    if (!destroyed) tweens.update(dtMs);
    scene?.timers?.update(dtMs);
    scene?.tweens?.update(dtMs);
    scene?.update?.(dtMs);
    if (fixed && !destroyed) {
      events.emit('afterFixedUpdate', dtMs);
      flush();
    }
  }

  function update(dtMs) {
    duration(dtMs);
    try { advance(dtMs); } catch (error) { return emitCleanup(events, 'tickEnd', error); }
    emitCleanup(events, 'tickEnd');
  }

  function advance(dtMs) {
    const real = Math.min(dtMs, MAX_DT_MS);
    events.emit('beforeTick', real);
    if (paused || destroyed) return;
    const scaled = duration(real * app.timeScale);
    droppedMs += (dtMs - real) * app.timeScale;
    if (fixed) {
      elapsed += scaled;
      // Snap only numerical residue near an exact tick, including at the catch-up limit.
      const tolerance = fixed * 1e-12;
      for (let i = 0; elapsed + tolerance >= fixed && !destroyed && !paused && app.timeScale; i++) {
        if (i === MAX_STEPS) {
          const rest = (elapsed + tolerance) % fixed;
          droppedMs += elapsed + tolerance - rest;
          elapsed = Math.max(0, rest - tolerance);
          break;
        }
        elapsed = Math.max(0, elapsed - fixed);
        simulate(fixed);
      }
    } else simulate(scaled);
    if (!destroyed) events.emit('afterUpdate', scaled);
  }

  function draw() {
    scene.render(ctx, layout);
    if (!destroyed) events.emit('afterRender', ctx, layout);
  }

  function render() {
    if (mounting || !ctx || !scene?.render) return;
    const count = queue.length;
    pass(draw);
    if (!rendered && !destroyed) {
      rendered = true;
      events.emit('firstRender');
    }
    if (count) for (const fn of queue.splice(0, count)) {
      if (!destroyed) fn();
    }
  }

  function manual() {
    if (loop || busy || mounting) throw new Error('Simulation clock is busy');
    return !destroyed && !paused;
  }

  const app = {
    host, layout, metrics, assets, tweens, timers, designWidth, designHeight,
    rng: createRng(options.seed),
    fontFamily: options.fontFamily || 'sans-serif',
    dp: metrics.dp,
    get ctx() { return ctx; },
    get scene() { return scene; },
    get tickCount() { return tickCount; },
    get droppedMs() { return droppedMs; },
    get isRunning() { return !!loop; },
    get isPaused() { return paused; },
    get timeScale() { return Math.min(scale, limit); },
    set timeScale(value) { scale = duration(value); },
    get baseTimeScale() { return scale; },
    setTimeScaleLimit(value) { limit = value == null ? Infinity : duration(value); },
    on: events.on.bind(events),
    once: events.once.bind(events),
    off: events.off.bind(events),
    track(item) {
      scope.track(item);
      if (destroyed) scope.flush();
      return item;
    },
    untrack: scope.untrack,
    mount(next, options) {
      if (destroyed || next?.destroyed) return;
      if (next != null && typeof next !== 'object') throw new TypeError('Expected a scene');
      pending = { next: next ?? null, dispose: options?.disposePrev };
      if (!busy) flush();
    },
    replaceScene(next) { app.mount(next, { disposePrev: true }); },
    cancelPointers(immediate = false) { scene?.cancelPointers?.(immediate); },
    start() {
      if (destroyed || loop) return;
      if (busy || mounting || !host.now || !host.requestFrame || !host.cancelFrame) {
        throw new Error('Expected an available host clock');
      }
      lastTime = host.now();
      function tick(now) {
        if (loop !== tick) return;
        frameId = host.requestFrame(tick);
        const delta = now - lastTime;
        if (Number.isFinite(now)) lastTime = now;
        if (paused || !Number.isFinite(delta)) return;
        pass(update, Math.max(0, delta));
        render();
      }
      frameId = host.requestFrame(tick);
      loop = tick;
    },
    stop() {
      if (!loop) return;
      loop = null;
      host.cancelFrame(frameId);
    },
    pause() { manualPause = true; syncPause(); },
    resume() { manualPause = false; syncPause(); },
    afterNextRender(fn) {
      if (ctx && !destroyed && typeof fn === 'function') queue.push(fn);
    },
    update(dtMs = 16.67) { if (manual()) pass(update, dtMs); },
    render,
    step(dtMs = 16.67) {
      if (manual()) {
        pass(update, dtMs);
        render();
      }
    },
    advanceTicks(count) {
      if (!fixed || !Number.isSafeInteger(count) || count < 0) throw new RangeError('Expected fixed step and tick count');
      while (manual() && count--) pass(simulate, fixed);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      queue.length = 0;
      finish([
        app.stop, () => { if (scene) detach(true); }, scope.flush, subscriptions.flush,
        () => timers.clear(), () => tweens.clear(), () => assets.clear(), () => events.clear(),
        () => host.dispose?.(), () => hosts.delete(host),
      ]);
    },
  };

  hosts.add(host);
  try {
    const { audio } = host;
    let interrupted = false;
    let restoreMute;
    function syncAudio() {
      const suspended = hidden || interrupted;
      restoreMute ??= !!audio?.isMuted?.();
      const muted = suspended || restoreMute;
      if (!suspended) restoreMute = null;
      audio?.setMuted?.(muted);
    }
    if (renderer === '2d') {
      canvas = host.canvas || host.getCanvas?.();
      if (!canvas) throw new Error('FizzJS: host adapter must provide canvas or getCanvas()');
    } else if (renderer !== 'none') throw new Error('Unknown renderer');
    viewport(host.getViewport?.());
    if (canvas) {
      ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('FizzJS: failed to acquire 2D rendering context from host canvas');
    }
    layout.updateSafeArea(host.getSafeArea?.());
    const listen = (key, fn) => subscriptions.track(host[key]?.((arg) => { if (!destroyed) fn(arg); }));
    listen('onResize', (view) => {
      viewport(view);
      if (host.getSafeArea && !host.onSafeAreaChange) safeArea(host.getSafeArea());
      events.emit('resize', layout);
    });
    listen('onSafeAreaChange', safeArea);
    listen('onVisibilityChange', (visible) => {
      if (hidden === !visible) return;
      hidden = !visible;
      finish([syncAudio, syncPause]);
    });
    listen('onMuteChange', (value) => {
      interrupted = !!value;
      syncAudio();
      events.emit('muteChange', interrupted);
    });
    listen('onPointer', (event) => pass(pointer, event));
  } catch (error) {
    finish([app.destroy], error);
  }
  return app;
}
