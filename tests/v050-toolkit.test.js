// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/core/index.js';
import { Button2D, ProgressBar2D, SafeBox2D, Scene2D, Text2D } from '../src/2d/index.js';
import { createJuice } from '../src/juice/index.js';
import { createObjectPool, resolveCircleCollision, stepBody } from '../src/physics/index.js';
import { Badge2D, IconButton2D, Modal2D, RichText2D, Toast2D } from '../src/ui/index.js';
import { GridBoard } from '../src/grid/index.js';
import { createStateMachine } from '../src/fsm/index.js';
import { createHeadlessHost, swipeNode, tapNode } from '../src/host/headless.js';
import { createDouyinStationHost, createStationBridgeHost, drawBrandFooter } from '../src/host/douyin-station.js';

test('fizzjs/ui components render zero-DOM, handle taps, and Modal2D blocks underlying clicks', () => {
  const host = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, fontFamily: 'CustomGameFont' });
  const scene = new Scene2D();

  let bgTapped = 0;
  let iconTapped = 0;
  let iconDrawn = 0;
  const underBtn = new Button2D({ x: 360, y: 780, width: 260, height: 80, text: 'Under', onTap: () => { bgTapped += 1; } });
  const iconBtn = new IconButton2D({
    x: 360,
    y: 420,
    width: 240,
    height: 76,
    title: 'Shuffle',
    subtitle: 'Reorder',
    badge: 3,
    icon: () => { iconDrawn += 1; },
    onTap: () => { iconTapped += 1; },
  });
  const badge = new Badge2D({ x: 360, y: 260, text: 'Stage 1' });
  const rich = new RichText2D({
    x: 360,
    y: 330,
    segments: [{ text: 'Score ', color: '#fff' }, { text: '+120', color: '#fde047', bold: true }],
  });
  const toast = new Toast2D({ x: 360, y: 600 });
  const modal = new Modal2D({ closeOnBackdrop: true });
  modal.addContent(new Text2D({ text: 'Victory!', fontSize: 34, align: 'center' }));

  scene.hud.add(underBtn, iconBtn, badge, rich, toast, modal);
  app.mount(scene);
  app.step(16);

  assert.equal(underBtn.label.fontFamily, 'CustomGameFont');
  assert.ok(iconDrawn > 0);

  // Tap IconButton2D via tapNode
  tapNode(app, iconBtn);
  assert.equal(iconTapped, 1);

  // Open Modal2D -> tapping underBtn center must NOT reach underBtn
  modal.open();
  app.step(16);
  tapNode(app, underBtn);
  assert.equal(bgTapped, 0);

  // Toast shows then auto-hides after duration
  toast.show('Saved!', 300);
  assert.equal(toast.visible, true);
  app.step(100);
  app.step(100);
  app.step(100);
  app.step(50);
  assert.equal(toast.visible, false);

  app.destroy();
});

test('fizzjs/host/headless swipeNode drives Node2D.onSwipe accurately', () => {
  const host = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  const card = new Button2D({ x: 360, y: 780, width: 400, height: 240, text: 'Swipe Me' });
  let dir = '';
  card.onSwipe((e) => { dir = e.direction; }, 24);
  scene.hud.add(card);
  app.mount(scene);
  app.step(16);

  swipeNode(app, card, 'left', 90);
  assert.equal(dir, 'left');
  app.destroy();
});

test('fizzjs/grid GridBoard handles match-3 detection, gravity collapse, and coordinate conversion', () => {
  const board = new GridBoard(4, 4, (r, c) => (r === 2 && c < 3 ? 'A' : `${r},${c}`));
  const matches = board.findMatches(3);
  assert.equal(matches.length, 3);
  for (const m of matches) board.set(m.r, m.c, null);

  let spawned = 0;
  const moves = board.collapseGravity(undefined, () => `N${++spawned}`);
  assert.equal(spawned, 3);
  assert.ok(moves.length >= 3);

  const rect = { x: 60, y: 300, width: 600, height: 600 };
  const center = board.cellToDesign(1, 2, rect);
  const hit = board.designToCell(center.x, center.y, rect);
  assert.deepEqual(hit, { r: 1, c: 2 });
  assert.equal(board.designToCell(0, 0, rect), null);
});

test('fizzjs/fsm createStateMachine enforces allowed transitions, lifecycle hooks, and elapsedMs', () => {
  const log = [];
  const fsm = createStateMachine({
    initial: 'title',
    states: {
      title: {
        allow: ['playing'],
        onEnter: () => log.push('enter:title'),
        onExit: (next) => log.push(`exit:title->${next}`),
      },
      playing: {
        allow: ['gameover'],
        onEnter: () => log.push('enter:playing'),
        onUpdate: (dt) => log.push(`upd:${dt}`),
      },
      gameover: {
        allow: ['title'],
        onEnter: () => log.push('enter:gameover'),
      },
    },
  });

  assert.equal(fsm.state, 'title');
  assert.equal(fsm.transition('gameover'), false);
  assert.equal(fsm.transition('playing'), true);
  fsm.update(50);
  assert.equal(fsm.elapsedMs, 50);
  assert.deepEqual(log, ['enter:title', 'exit:title->playing', 'enter:playing', 'upd:50']);
});

test('fizzjs/physics resolveCircleCollision and createObjectPool work deterministically', () => {
  const a = { x: 100, y: 100, r: 20, vx: 60, vy: 0 };
  const b = { x: 130, y: 100, r: 20, vx: -60, vy: 0 };
  const hit = resolveCircleCollision(a, b, 0.8);
  assert.equal(hit, true);
  assert.ok(b.x - a.x >= 39.9);
  assert.ok(a.vx < 0 && b.vx > 0);

  let created = 0;
  const pool = createObjectPool(() => ({ id: ++created, x: 0 }), (o, x) => { o.x = x; }, 2);
  const p1 = pool.acquire(10);
  const p2 = pool.acquire(20);
  assert.equal(pool.activeCount, 2);
  pool.release(p1);
  const p3 = pool.acquire(30);
  assert.equal(p3, p1);
  assert.equal(created, 2);
  pool.releaseAll();
  assert.equal(pool.activeCount, 0);
  assert.equal(p2.x, 20);
});

test('fizzjs/juice confetti, countUp, pulse, and ProgressBar2D gradient fill work cleanly', () => {
  const host = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  const juice = createJuice(scene);
  const bar = new ProgressBar2D({
    x: 100,
    y: 100,
    width: 300,
    height: 20,
    value: 0.6,
    fill: { type: 'linear', horizontal: true, stops: [{ offset: 0, color: '#34d399' }, { offset: 1, color: '#059669' }] },
  });
  scene.hud.add(bar);
  app.mount(scene);

  juice.confetti({ x: 360, y: 400 }, { count: 16 });
  assert.equal(juice.particles.activeCount, 16);

  const vals = [];
  juice.countUp(0, 100, 100, (v) => vals.push(v));
  const pHandle = juice.pulse(bar, { periodMs: 200 });
  app.step(60);
  app.step(60);
  assert.equal(vals[vals.length - 1], 100);
  pHandle.cancel();
  assert.equal(bar.scaleX, 1);
  app.destroy();
});

test('createStationBridgeHost maps design coords, forwards pointers, and drawBrandFooter centers cleanly', () => {
  const base = createHeadlessHost({ width: 390, height: 761, dpr: 1 });
  const stationApp = {
    canvas: base.canvas,
    box: { left: 24, top: 200, right: 696, bottom: 1200 },
  };
  const bridge = createStationBridgeHost(stationApp, { designWidth: 720, designHeight: 1560 });
  const app = createApp({ host: bridge, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D({ clear: false, background: 'transparent' });
  const hud = new SafeBox2D({ mode: 'safe', padding: 16 });
  let tapped = false;
  const btn = new Button2D({ height: 80, text: 'Play', onTap: () => { tapped = true; } });
  hud.add(btn);
  scene.hud.add(hud);
  app.mount(scene);
  app.step(16);

  const g = btn.getGlobalPosition();
  bridge.forwardPointer('pointerdown', { x: g.x, y: g.y }, { pointerId: 1 }, app.layout);
  bridge.forwardPointer('pointerup', { x: g.x, y: g.y }, { pointerId: 1 }, app.layout);
  assert.equal(tapped, true);

  drawBrandFooter(base.ctx, { cx: 360, y: 1180, text: 'Produced by' });
  app.destroy();
});

test('v0.5.0 review regressions: IconButton2D auto-measure, Modal2D card tap isolation, station storage persistence, and world camera tapNode', () => {
  const host = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  // 1. IconButton2D without explicit width auto-measures inside Stack2D
  const hud = new SafeBox2D({ mode: 'safe', padding: 16 });
  const autoIconBtn = new IconButton2D({ title: 'Boost', subtitle: 'x2', icon: () => {} });
  hud.add(autoIconBtn);
  scene.hud.add(hud);

  // 2. Modal2D card click does NOT close modal when closeOnBackdrop: true, whereas outside click DOES
  const modal = new Modal2D({ closeOnBackdrop: true });
  modal.addContent(new Text2D({ text: 'Keep Open', fontSize: 28, align: 'center' }));
  scene.hud.add(modal);

  // 3. World node with camera offset & zoom is accurately tapped by tapNode
  let worldTapped = 0;
  const worldBtn = new Button2D({ x: 300, y: 600, width: 120, height: 80, text: 'World', onTap: () => { worldTapped += 1; } });
  scene.add(worldBtn);
  scene.camera.offsetX = 60;
  scene.camera.offsetY = -40;
  scene.camera.zoom = 1.25;

  app.mount(scene);
  app.step(16);

  assert.ok(autoIconBtn.width > 50 && autoIconBtn.height > 40, 'IconButton2D should auto-measure width & height');

  tapNode(app, worldBtn);
  assert.equal(worldTapped, 1, 'tapNode should account for world camera offset and zoom');

  modal.open();
  app.step(16);
  // Tapping inside modal.card must keep modal open
  tapNode(app, modal.card);
  assert.equal(modal.visible, true, 'tapping inside Modal2D card must not close the modal');
  // Tapping outside modal.card (top-left backdrop) closes modal
  host.simulateTap(10, 10);
  assert.equal(modal.visible, false, 'tapping outside Modal2D card should close when closeOnBackdrop is true');

  // 4. createStationBridgeHost persists storage via dy.setStorageSync / dy.getStorageSync
  const nativeStore = new Map();
  const bridge = createStationBridgeHost(
    { canvas: host.canvas, box: { left: 24, top: 200, right: 696, bottom: 1200 } },
    {
      dy: {
        getStorageSync: (k) => nativeStore.get(k),
        setStorageSync: (k, v) => nativeStore.set(k, v),
        removeStorageSync: (k) => nativeStore.delete(k),
        clearStorageSync: () => nativeStore.clear(),
      },
    },
  );
  bridge.storage.setItem('best', '999');
  assert.equal(nativeStore.get('best'), '999');
  assert.equal(bridge.storage.getItem('best'), '999');

  bridge.dispose();
  app.destroy();
});

test('code-forge:review regressions: Text2D/Button2D/Badge2D unlatch, FSM re-entrancy, shake drift, concentric physics, 30fps settle, audio stopBgm/destroy, watchSafeArea handle', () => {
  // 1. Text2D maxWidth widening & Button2D/Badge2D dynamic text growth
  const host = createHeadlessHost({ width: 720, height: 1560, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  const txt = new Text2D({ text: 'Hello world from FizzJS engine', maxWidth: 80, wrap: true });
  const dynBtn = new Button2D({ x: 360, y: 400, text: 'OK' });
  const dynBadge = new Badge2D({ x: 360, y: 500, text: 'A' });
  scene.hud.add(txt, dynBtn, dynBadge);
  app.mount(scene);
  app.step(16);
  const narrowW = dynBtn.width;
  const narrowBadgeW = dynBadge.width;
  txt.maxWidth = 600;
  dynBtn.text = 'PLAY AGAIN NOW';
  dynBadge.text = 'LONG BADGE TEXT';
  app.step(16);
  assert.equal(txt.lines.length, 1, 'Text2D should unwrap after maxWidth increases');
  assert.ok(dynBtn.width > narrowW + 40, 'Button2D should widen when text grows');
  assert.ok(dynBadge.width > narrowBadgeW + 40, 'Badge2D should widen when text grows');

  // 2. Visibility resume does not unpause user-paused games
  app.start();
  app.pause();
  host.setVisible(false);
  host.setVisible(true);
  assert.equal(app.isPaused, true, 'user-paused app must stay paused across visibility cycle');

  // 3. Overlapping juice.shake(node) does not drift node.x
  const juice = createJuice(scene);
  const box = new Button2D({ x: 200, y: 700, width: 100, height: 60, text: 'S' });
  scene.add(box);
  juice.shake(box, 12, 120);
  scene.tweens.update(30);
  juice.shake(box, 12, 120);
  scene.tweens.update(200);
  scene.tweens.update(200);
  scene.tweens.update(200);
  assert.equal(Math.round(box.x), 200, 'overlapping shake must settle back at resting originX');

  // 4. FSM re-entrant transition in onExit is not clobbered by outer transition
  let didRedirect = false;
  const fsm = createStateMachine({
    initial: 'A',
    states: {
      A: {
        onExit() {
          if (!didRedirect) {
            didRedirect = true;
            fsm.transition('C');
          }
        },
      },
      B: {},
      C: { allow: ['D'] },
      D: {},
    },
  });
  fsm.transition('B');
  assert.equal(fsm.state, 'C', 're-entrant transition inside onExit must not be overwritten by outer transition');

  // 5. Concentric circles separate and 30fps resting body settles
  const c1 = { x: 50, y: 50, r: 20, vx: 0, vy: 0 };
  const c2 = { x: 50, y: 50, r: 20, vx: 0, vy: 0 };
  assert.equal(resolveCircleCollision(c1, c2), true);
  assert.ok(Math.hypot(c2.x - c1.x, c2.y - c1.y) >= 39.9, 'concentric circles must separate');
  const floorBody = { x: 0, y: 500, vx: 0, vy: 0 };
  const res30 = stepBody(floorBody, 33.33, { bounds: { bottom: 500 } });
  assert.equal(res30.grounded, true, 'resting body at 30fps must settle instead of bouncing forever');
  assert.equal(res30.bounced, false);

  // 6. Douyin Station host: watchSafeArea { unsubscribe() }, playBgm destroy(), stopBgm + setMuted(false), null storage
  let unsubbed = 0;
  let destroyedCount = 0;
  let bgmPlayCalls = 0;
  const mockDy = {
    createCanvas: () => host.canvas,
    watchSafeArea: () => ({ supportsChanges: true, unsubscribe() { unsubbed += 1; } }),
    getStorageSync: () => null,
    createInnerAudioContext: () => ({
      src: '',
      volume: 1,
      loop: false,
      stop() {},
      pause() {},
      seek() {},
      play() { bgmPlayCalls += 1; },
      destroy() { destroyedCount += 1; },
    }),
  };
  const dyHost = createDouyinStationHost({ dy: mockDy, window: {}, document: null });
  assert.equal(dyHost.storage.getItem('missing'), null, 'null from dy.getStorageSync must not become string "null"');
  dyHost.audio.playBgm('a.mp3');
  dyHost.audio.playBgm('b.mp3');
  assert.equal(destroyedCount, 1, 'switching BGM must destroy previous native InnerAudioContext');
  dyHost.audio.stopBgm();
  const playsBeforeMute = bgmPlayCalls;
  dyHost.audio.setMuted(true);
  dyHost.audio.setMuted(false);
  assert.equal(bgmPlayCalls, playsBeforeMute, 'setMuted(false) must not resurrect stopped BGM');
  dyHost.dispose();
  assert.equal(unsubbed, 1, 'dispose() must call watchSafeArea handle.unsubscribe()');

  app.destroy();
});
