// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from '../src/core/index.js';
import { Button2D, SafeBox2D, Scene2D } from '../src/2d/index.js';
import { createDouyinStationHost } from '../packages/host-minigame/src/douyin-station.js';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';

function createMockCanvas() {
  const ops = [];
  const noop = (name) => (...args) => ops.push({ op: name, args });
  const ctx = {
    ops,
    font: '16px sans-serif',
    save: noop('save'),
    restore: noop('restore'),
    setTransform: noop('setTransform'),
    clearRect: noop('clearRect'),
    fillRect: noop('fillRect'),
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
    measureText: (s) => ({ width: String(s || '').length * 14 }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return {
    width: 0,
    height: 0,
    getContext(id) {
      return id === '2d' ? ctx : null;
    },
  };
}

function createMockMinigameApi() {
  const listeners = new Map();
  const audioLog = [];
  const audioInstances = [];
  const mainCanvas = createMockCanvas();
  const frames = [];

  const register = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
  };
  const unregister = (name, fn) => {
    if (listeners.has(name)) listeners.get(name).delete(fn);
  };
  const trigger = (name, payload) => {
    if (!listeners.has(name)) return;
    listeners.get(name).forEach((fn) => fn(payload));
  };

  let createdCount = 0;

  return {
    audioLog,
    audioInstances,
    listeners,
    trigger,
    flushFrame(ts = 16) {
      const fns = frames.splice(0, frames.length);
      fns.forEach((fn) => fn(ts));
    },
    api: {
      createCanvas() {
        createdCount += 1;
        return createdCount === 1 ? mainCanvas : createMockCanvas();
      },
      createImage() {
        return { width: 32, height: 32, src: '', onload: null, onerror: null };
      },
      getSystemInfoSync() {
        return {
          windowWidth: 390,
          windowHeight: 844,
          pixelRatio: 2,
          safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
        };
      },
      getMenuButtonBoundingClientRect() {
        return { left: 290, top: 48, right: 378, bottom: 80, width: 88, height: 32 };
      },
      createInnerAudioContext() {
        const inst = {
          src: '',
          volume: 1,
          loop: false,
          destroyed: false,
          play() {
            audioLog.push({ op: 'play', src: this.src, loop: this.loop });
          },
          stop() {
            audioLog.push({ op: 'stop', src: this.src });
          },
          pause() {
            audioLog.push({ op: 'pause', src: this.src });
          },
          destroy() {
            this.destroyed = true;
          },
        };
        audioInstances.push(inst);
        return inst;
      },
      requestAnimationFrame(cb) {
        frames.push(cb);
        return frames.length;
      },
      cancelAnimationFrame() {},
      onTouchStart: (fn) => register('touchstart', fn),
      offTouchStart: (fn) => unregister('touchstart', fn),
      onTouchMove: (fn) => register('touchmove', fn),
      offTouchMove: (fn) => unregister('touchmove', fn),
      onTouchEnd: (fn) => register('touchend', fn),
      offTouchEnd: (fn) => unregister('touchend', fn),
      onTouchCancel: (fn) => register('touchcancel', fn),
      offTouchCancel: (fn) => unregister('touchcancel', fn),
      onWindowResize: (fn) => register('resize', fn),
      offWindowResize: (fn) => unregister('resize', fn),
      onShow: (fn) => register('show', fn),
      offShow: (fn) => unregister('show', fn),
      onHide: (fn) => register('hide', fn),
      offHide: (fn) => unregister('hide', fn),
      onAudioInterruptionBegin: (fn) => register('audioBegin', fn),
      offAudioInterruptionBegin: (fn) => unregister('audioBegin', fn),
      onAudioInterruptionEnd: (fn) => register('audioEnd', fn),
      offAudioInterruptionEnd: (fn) => unregister('audioEnd', fn),
    },
  };
}

test('createMinigameHost runs zero-DOM with wx/tt API, capsule safe-area inset, audio, and clean dispose', () => {
  const mock = createMockMinigameApi();
  const host = createMinigameHost({
    api: mock.api,
    audioMap: { stone: 'assets/audio/stone.mp3', bgm: 'assets/audio/bgm.mp3' },
  });

  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D({ background: '#0f172a' });

  const safeBox = new SafeBox2D({ mode: 'safe', padding: 16 });
  let taps = 0;
  const btn = new Button2D({
    text: 'Drop Stone',
    height: 96,
    onTap: () => {
      taps += 1;
      host.audio.playSfx('stone');
    },
  });
  safeBox.add(btn);
  scene.hud.add(safeBox);

  app.mount(scene);
  app.start();
  mock.flushFrame(16);

  // Capsule bottom is 80 -> safeArea.top pushed to 84 in screen coords -> ~155+ in design coords
  const safeRect = app.layout.getSafeRect();
  assert.ok(safeRect.top >= 150, `expected safeRect.top >= 150 below capsule, got ${safeRect.top}`);
  assert.equal(app.layout.getAvoidRects().length, 1);

  // Tap button center through minigame onTouchStart/onTouchEnd
  const designX = safeBox.x + btn.x;
  const designY = safeBox.y + btn.y;
  const screenPt = app.layout.designToScreen(designX, designY);
  mock.trigger('touchstart', { touches: [{ clientX: screenPt.x, clientY: screenPt.y, identifier: 1 }] });
  mock.trigger('touchend', { changedTouches: [{ clientX: screenPt.x, clientY: screenPt.y, identifier: 1 }] });

  assert.equal(taps, 1);
  assert.equal(mock.audioLog.some((e) => e.op === 'play' && e.src === 'assets/audio/stone.mp3'), true);

  // Visibility & audio interruption sync
  mock.trigger('hide');
  assert.equal(app.isPaused, true);
  mock.trigger('show');
  assert.equal(app.isPaused, false);

  mock.trigger('audioBegin');
  assert.equal(host.audio.isMuted(), true);
  mock.trigger('audioEnd');
  assert.equal(host.audio.isMuted(), false);

  // Clean teardown unregisters listeners and destroys native audio contexts
  app.destroy();
  assert.equal(mock.listeners.get('touchstart').size, 0);
  assert.equal(mock.audioInstances.every((i) => i.destroyed), true);
});

test('createDouyinStationHost works in zero-DOM native mode with dy.watchSafeArea and dy.onTouch*', () => {
  let safeCallback = null;
  let touchStartCb = null;
  let touchEndCb = null;
  const canvas = createMockCanvas();
  const dy = {
    createCanvas: () => canvas,
    getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 }),
    watchSafeArea(cb) {
      safeCallback = cb;
      return () => {
        safeCallback = null;
      };
    },
    onTouchStart(cb) {
      touchStartCb = cb;
    },
    offTouchStart() {
      touchStartCb = null;
    },
    onTouchEnd(cb) {
      touchEndCb = cb;
    },
    offTouchEnd() {
      touchEndCb = null;
    },
  };

  const host = createDouyinStationHost({ dy, window: null, document: null });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });

  safeCallback({
    safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
    avoidAreas: [{ left: 320, top: 400, right: 390, bottom: 720 }],
  });

  const scene = new Scene2D();
  const hud = new SafeBox2D({ mode: 'centeredBand', padding: 16 });
  let tapped = 0;
  const btn = new Button2D({ text: 'Station Tap', height: 88, onTap: () => { tapped += 1; } });
  hud.add(btn);
  scene.hud.add(hud);
  app.mount(scene);
  app.step(16);

  assert.ok(hud.width < 720);
  const pt = app.layout.designToScreen(hud.x + btn.x, hud.y + btn.y);
  touchStartCb({ touches: [{ clientX: pt.x, clientY: pt.y, identifier: 0 }] });
  touchEndCb({ changedTouches: [{ clientX: pt.x, clientY: pt.y, identifier: 0 }] });
  assert.equal(tapped, 1);

  app.destroy();
  assert.equal(safeCallback, null);
  assert.equal(touchStartCb, null);
});
