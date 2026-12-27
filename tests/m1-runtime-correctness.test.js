// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp } from '../src/core/index.js';
import { Button2D, Rect2D, Scene2D } from '../src/2d/index.js';
import { makeDraggable } from '../src/dnd/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createWebHost } from '../src/host/web.js';
import { createMinigameHost } from '../packages/host-minigame/src/index.js';
import { createDouyinStationHost } from '../packages/host-minigame/src/douyin-station.js';

test('M1: renderer: "none" preserves external canvas dimensions, skips ctx render, and suppresses firstRender', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 3 });
  host.canvas.width = 1170;
  host.canvas.height = 2532;
  let firstRenderCount = 0;
  const app = createApp({ host, renderer: 'none', maxDpr: 2 });
  app.on('firstRender', () => { firstRenderCount += 1; });
  app.mount(new Scene2D());

  assert.equal(host.canvas.width, 1170, 'external canvas width must not be mutated in renderer: "none"');
  assert.equal(host.canvas.height, 2532, 'external canvas height must not be mutated in renderer: "none"');
  assert.doesNotThrow(() => {
    app.step(16);
    app.render();
  });
  assert.equal(firstRenderCount, 0, 'firstRender must not emit when no 2D context rendered');
  app.destroy();
});

test('M1: step() and update()+render() match when sceneA.onUpdate calls replaceScene(sceneB)', () => {
  function runMode(useStep) {
    const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
    const app = createApp({ host });
    const rendered = [];
    let afterRenderScene = null;

    const sceneB = new Scene2D();
    sceneB.name = 'B';
    const origRenderB = sceneB._render.bind(sceneB);
    sceneB._render = (ctx, lw) => { rendered.push('B'); origRenderB(ctx, lw); };

    const sceneA = new Scene2D();
    sceneA.name = 'A';
    const origRenderA = sceneA._render.bind(sceneA);
    sceneA._render = (ctx, lw) => { rendered.push('A'); origRenderA(ctx, lw); };
    sceneA.onUpdate = () => { app.replaceScene(sceneB); };

    app.mount(sceneA);
    app.afterNextRender(() => { afterRenderScene = app.scene && app.scene.name; });
    if (useStep) {
      app.step(16);
    } else {
      app.update(16);
      app.render();
    }
    app.destroy();
    return { rendered, afterRenderScene };
  }

  const stepRes = runMode(true);
  const splitRes = runMode(false);
  assert.deepEqual(stepRes.rendered, ['B']);
  assert.deepEqual(splitRes.rendered, ['B']);
  assert.equal(stepRes.afterRenderScene, 'B');
  assert.equal(splitRes.afterRenderScene, 'B');
});

test('M1: re-entrant Node2D.destroy inside sibling onDestroy does not crash or skip host.dispose', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  let disposed = false;
  const origDispose = host.dispose.bind(host);
  host.dispose = () => { disposed = true; origDispose(); };

  const app = createApp({ host });
  const scene = new Scene2D();
  const a = new Rect2D({ width: 20, height: 20 });
  const b = new Rect2D({ width: 20, height: 20 });
  scene.add(a, b);
  b.onDestroy(() => { a.destroy(); });
  app.mount(scene);

  assert.doesNotThrow(() => app.destroy());
  assert.equal(a.destroyed, true);
  assert.equal(b.destroyed, true);
  assert.equal(disposed, true, 'host.dispose must still run');
});

test('M1: re-entrant mount() inside prevScene.onUnmount leaves final scene mounted cleanly', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host });
  const s1 = new Scene2D();
  const s2 = new Scene2D();
  const s3 = new Scene2D();

  const origUnmount = s1.onUnmount.bind(s1);
  s1.onUnmount = () => {
    origUnmount();
    app.mount(s3);
  };

  app.mount(s1);
  app.mount(s2);
  assert.equal(app.scene, s3);
  assert.equal(s1.app, null);
  assert.equal(s2.app, null);
  assert.equal(s3.app, app);
  app.destroy();
  assert.equal(s3.app, null);
});

test('M1: two simultaneous fingers tapping the same Button2D fire onTap only once', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const scene = new Scene2D();
  let taps = 0;
  const btn = new Button2D({ x: 195, y: 400, width: 160, height: 80, text: 'Buy', onTap: () => { taps += 1; } });
  scene.add(btn);
  app.mount(scene);

  host.simulatePointer('down', 195, 400, 1);
  host.simulatePointer('down', 195, 400, 2);
  host.simulatePointer('up', 195, 400, 2);
  host.simulatePointer('up', 195, 400, 1);

  assert.equal(taps, 1, 'second finger must not claim an already-pressed button');
  app.destroy();
});

test('M1: switching scene mid-drag snaps draggable node immediately back to origin before tweens clear', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
  const app = createApp({ host, designWidth: 390, designHeight: 844 });
  const s1 = new Scene2D();
  const s2 = new Scene2D();
  const card = new Rect2D({ x: 100, y: 200, width: 80, height: 80 });
  s1.add(card);
  makeDraggable(card, s1, { zones: [] });

  app.mount(s1);
  host.simulatePointer('down', 100, 200, 1);
  host.simulatePointer('move', 250, 350, 1);
  assert.equal(card.x, 250);
  assert.equal(card.y, 350);

  // Switching scene cancels drag immediately -> card snaps back cleanly without stranded tween
  app.mount(s2);
  assert.equal(card.x, 100);
  assert.equal(card.y, 200);
  assert.equal(s1.tweens.count, 0);
  app.destroy();
});

test('M1: all three audio hosts enforce maxConcurrentAudio=1 when BGM is already playing', () => {
  // 1. Web host
  const webPlayed = [];
  const origAudio = globalThis.Audio;
  class FakeWebAudio {
    constructor(src) {
      this.src = src;
      this.loop = false;
      this.volume = 1;
      this.currentTime = 0;
      this.paused = true;
    }
    play() {
      this.paused = false;
      webPlayed.push(this.src);
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  }
  globalThis.Audio = FakeWebAudio;
  try {
    const fakeCanvas = {
      width: 390,
      height: 844,
      style: {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
      addEventListener() {},
      removeEventListener() {},
      getContext: () => ({}),
    };
    const fakeWin = {
      innerWidth: 390,
      innerHeight: 844,
      devicePixelRatio: 1,
      Audio: FakeWebAudio,
      addEventListener() {},
      removeEventListener() {},
      requestAnimationFrame: () => 1,
      cancelAnimationFrame() {},
    };
    const web = createWebHost({ canvas: fakeCanvas, window: fakeWin, document: { addEventListener() {}, removeEventListener() {} }, maxConcurrentAudio: 1 });
    web.audio.playBgm('bgm.mp3');
    web.audio.playSfx('sfx.mp3');
    assert.deepEqual(webPlayed, ['bgm.mp3'], 'web host must not start SFX when BGM occupies the sole concurrent slot');
    web.dispose();
  } finally {
    if (origAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = origAudio;
  }

  // 2. Minigame host
  const mgPlayed = [];
  const makeMiniApi = () => ({
    createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
    getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 1 }),
    createInnerAudioContext() {
      return {
        src: '',
        play() { mgPlayed.push(this.src); },
        stop() {},
        pause() {},
        destroy() {},
      };
    },
  });
  const mg = createMinigameHost({ api: makeMiniApi(), maxConcurrentAudio: 1 });
  mg.audio.playBgm('bgm.mp3');
  mg.audio.playSfx('sfx.mp3');
  assert.deepEqual(mgPlayed, ['bgm.mp3'], 'minigame host must not start SFX when BGM occupies the sole concurrent slot');
  mg.dispose();

  // 3. Douyin Station host
  const dyPlayed = [];
  const dy = createDouyinStationHost({
    dy: {
      createCanvas: () => ({ width: 390, height: 844, getContext: () => ({}) }),
      getSystemInfoSync: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 1 }),
      createInnerAudioContext() {
        return {
          src: '',
          play() { dyPlayed.push(this.src); },
          stop() {},
          pause() {},
          destroy() {},
        };
      },
    },
    window: null,
    document: null,
    maxConcurrentAudio: 1,
  });
  dy.audio.playBgm('bgm.mp3');
  dy.audio.playSfx('sfx.mp3');
  assert.deepEqual(dyPlayed, ['bgm.mp3'], 'douyin-station host must not start SFX when BGM occupies the sole concurrent slot');
  dy.dispose();
});
