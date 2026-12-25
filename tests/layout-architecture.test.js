// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import assert from 'node:assert/strict';
import test from 'node:test';

import { createApp, createRng } from '../src/core/index.js';
import {
  Button2D,
  Circle2D,
  Grid2D,
  NineSlice,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Sprite,
  Stack2D,
  Text2D,
} from '../src/2d/index.js';
import { createJuice } from '../src/juice/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

test('Deterministic RNG, TimerManager, timeScale, fixedStepMs, and App events work predictably', () => {
  const r1 = createRng('fizz-seed');
  const r2 = createRng('fizz-seed');
  assert.equal(r1.next(), r2.next());
  assert.equal(r1.int(1, 100), r2.int(1, 100));

  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, fixedStepMs: 20, seed: 42 });

  const events = [];
  app.on('firstRender', () => events.push('firstRender'));
  app.on('pause', () => events.push('pause'));
  app.on('resume', () => events.push('resume'));
  app.on('resize', () => events.push('resize'));

  const scene = new Scene2D();
  let fixedTicks = 0;
  scene.onUpdate = (dt) => {
    assert.equal(dt, 20);
    fixedTicks += 1;
  };

  let afterFired = 0;
  let everyCount = 0;
  scene.after(40, () => {
    afterFired += 1;
  });
  scene.every(20, (n) => {
    everyCount = n;
  }, 3);

  app.mount(scene);
  app.start();

  // 60ms -> exactly 3 fixed steps of 20ms
  host.advanceFrame(60);
  assert.equal(fixedTicks, 3);
  assert.equal(afterFired, 1);
  assert.equal(everyCount, 3);
  assert.deepEqual(events, ['firstRender']);

  // timeScale = 0 freezes simulation while still allowing render
  app.timeScale = 0;
  host.advanceFrame(60);
  assert.equal(fixedTicks, 3);

  app.pause();
  app.resume();
  host.setViewport(412, 915, 2);
  assert.deepEqual(events, ['firstRender', 'pause', 'resume', 'resize']);

  // Unmounting clears scene timers cleanly
  scene.after(20, () => {
    afterFired += 100;
  });
  app.mount(new Scene2D());
  app.timeScale = 1;
  host.advanceFrame(40);
  assert.equal(afterFired, 1);

  app.destroy();
});

test('Scene2D separates World (camera-zoomed) from fixed HUD and resolves zoom hit-testing accurately', () => {
  const host = createHeadlessHost({ width: 360, height: 780, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });

  const scene = new Scene2D();
  scene.camera.zoom = 2; // 2x zoom centered on (360, 780)

  // World circle at (460, 780): screen-design position after 2x zoom around (360, 780) is (560, 780)
  let worldTaps = 0;
  const worldOrb = new Circle2D({ x: 460, y: 780, radius: 30, anchor: 'center' });
  worldOrb.onTap(() => {
    worldTaps += 1;
  });
  scene.add(worldOrb);

  // HUD button at design (360, 1400): unaffected by camera.zoom or camera.shake
  let hudTaps = 0;
  const hudBtn = new Button2D({
    x: 360,
    y: 1400,
    width: 240,
    height: 80,
    text: 'HUD Action',
    onTap: () => {
      hudTaps += 1;
    },
  });
  scene.hud.add(hudBtn);

  app.mount(scene);
  app.start();
  host.advanceFrame(16);

  // Tap zoomed world orb at its rendered design position (560, 780)
  const orbScreen = app.layout.designToScreen(560, 780);
  host.simulateTap(orbScreen.x, orbScreen.y);
  assert.equal(worldTaps, 1);

  // Tap HUD button at design (360, 1400) despite 2x world zoom
  const hudScreen = app.layout.designToScreen(360, 1400);
  host.simulateTap(hudScreen.x, hudScreen.y);
  assert.equal(hudTaps, 1);

  app.destroy();
});

test('SafeBox2D, Stack2D, and Grid2D handle safeArea, avoidAreas, flex, hidden collapse, and pass-through clicks', () => {
  const host = createHeadlessHost({
    width: 390,
    height: 844,
    dpr: 2,
    safeArea: {
      safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
      avoidAreas: [{ left: 320, top: 380, right: 390, bottom: 720 }],
    },
  });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  // Underlying world node to prove layout gaps pass clicks through
  let worldBgTaps = 0;
  const bg = new Rect2D({ x: 0, y: 0, width: 720, height: 1560, fill: '#111827' });
  bg.onTap(() => {
    worldBgTaps += 1;
  });
  scene.add(bg);

  // Centered-band SafeBox2D should symmetrically narrow around center to clear avoidAreas
  const root = new SafeBox2D({ mode: 'centeredBand', padding: 20, gap: 16 });

  const header = new Rect2D({ height: 80, fill: '#1e293b' });
  const spacer = new Rect2D({ flex: 1, fill: null }); // flexible empty spacer
  const hiddenBtn = new Button2D({ text: 'Hidden', height: 72, visible: false });
  const grid = new Grid2D({ columns: 2, gap: 12, height: 180 });
  const cellA = new Button2D({ text: 'A', height: 80 });
  const cellB = new Button2D({ text: 'B', height: 80 });
  const cellC = new Button2D({ text: 'C', height: 80 });
  grid.add(cellA, cellB, cellC);

  let cellATaps = 0;
  cellA.onTap(() => {
    cellATaps += 1;
  });

  root.add(header, spacer, hiddenBtn, grid);
  scene.hud.add(root);

  app.mount(scene);
  app.start();
  host.advanceFrame(16);

  // SafeBox2D narrowed symmetrically around 360
  assert.ok(root.width < 720, `expected narrowed centeredBand width, got ${root.width}`);
  assert.ok(Math.abs(root.x + root.width * 0.5 - 360) < 1);
  // Flex spacer took remaining vertical height cleanly
  assert.ok(spacer.height > 400, `expected flex spacer height > 400, got ${spacer.height}`);
  // Hidden child collapsed: grid top equals spacer bottom + 1 gap (not 2 gaps)
  const expectedGridTop = spacer.y + spacer.height + 16;
  assert.ok(Math.abs(grid.y - expectedGridTop) < 1);

  // Grid placed cellA and cellB on row 0, cellC on row 1
  assert.equal(Math.round(cellA.y), Math.round(cellB.y));
  assert.ok(cellB.x > cellA.x);
  assert.ok(cellC.y > cellA.y);

  // Tap inside empty spacer area should pass through to world bg!
  const midPt = app.layout.designToScreen(360, spacer.y + spacer.height * 0.5);
  host.simulateTap(midPt.x, midPt.y);
  assert.equal(worldBgTaps, 1);

  // Tap directly on cellA should hit cellA and NOT trigger world bg
  const cellADesignX = root.x + grid.x + cellA.x;
  const cellADesignY = root.y + grid.y + cellA.y;
  const cellAScreen = app.layout.designToScreen(cellADesignX, cellADesignY);
  host.simulateTap(cellAScreen.x, cellAScreen.y);
  assert.equal(cellATaps, 1);
  assert.equal(worldBgTaps, 1);

  // Updating safeArea dynamically triggers automatic relayout
  const prevWidth = root.width;
  host.setSafeArea({
    safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
    avoidAreas: [],
  });
  host.advanceFrame(16);
  assert.ok(root.width > prevWidth);

  app.destroy();
});

test('Text2D supports multiline CJK/Latin wrapping, maxLines ellipsis, and intrinsic measurement inside Stack2D', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  const card = new Stack2D({
    x: 360,
    y: 400,
    width: 300,
    padding: 20,
    gap: 12,
    anchor: 'center',
    align: 'stretch',
    fill: '#1e293b',
    radius: 20,
  });

  const body = new Text2D({
    text: '欢迎来到 FizzJS 轻游戏引擎，中文自动按字折行且 Hello World 英文按词折行。',
    fontSize: 24,
    wrap: true,
    maxLines: 2,
    align: 'left',
  });

  card.add(body);
  scene.hud.add(card);
  app.mount(scene);
  app.start();
  host.advanceFrame(16);

  assert.equal(body.lines.length, 2);
  assert.ok(body.lines[1].endsWith('…'));
  assert.ok(body.height >= 24 * 1.25 * 2 - 1);
  assert.ok(card.height >= body.height + 40 - 1);

  app.destroy();
});

test('Sprite and NineSlice resolve string texture keys via app.assets and ParticlePool uses deterministic RNG', async () => {
  const host = createHeadlessHost({ width: 360, height: 780, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1234 });
  await app.assets.load({ 'ui/panel': 'panel.png', 'hero/icon': 'icon.png' });

  const scene = new Scene2D();
  const panel = new NineSlice({ texture: 'ui/panel', width: 200, height: 100, x: 100, y: 100 });
  const icon = new Sprite({ texture: 'hero/icon', x: 200, y: 200 });
  const juice = createJuice(scene);

  scene.add(panel, icon);
  app.mount(scene);
  app.start();
  host.advanceFrame(16);

  // 9 draws for NineSlice + 1 draw for Sprite = 10 drawImage calls
  const drawImages = host.ctx.ops.filter((o) => o.op === 'drawImage');
  assert.equal(drawImages.length, 10);
  assert.equal(icon.width, 64);

  juice.burst({ x: 360, y: 500 }, { count: 6 });
  assert.equal(juice.particles.activeCount, 6);

  app.destroy();
});

test('Review regressions: Button2D press scale isolation, null safeArea interactivity, visibility mute, Text2D.maxWidth, and nested layout sync', () => {
  const host = createHeadlessHost({ width: 1280, height: 720, dpr: 1 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });

  // 1. Without safeArea snapshot, points outside design rect (wide desktop viewport) remain interactive
  assert.equal(app.layout.isPointInteractive(-200, 500), true);
  assert.equal(app.layout.isPointInteractive(1000, 500), true);

  // 2. Button2D rapid press + juice.pop() never permanently shrinks scaleX/scaleY
  const scene = new Scene2D();
  const juice = createJuice(scene);
  const btn = new Button2D({ x: 360, y: 780, width: 200, height: 80, text: 'Tap' });
  btn.onTap(() => {
    juice.pop(btn);
  });
  scene.hud.add(btn);

  // 3. Text2D.maxWidth setter triggers re-wrap and dirty layout
  const label = new Text2D({
    text: '这是一段很长的中文测试文本用于验证最大宽度动态变更后自动折行',
    fontSize: 24,
    wrap: true,
    maxWidth: 600,
  });
  const innerStack = new Stack2D({ direction: 'column', align: 'start', width: 600 });
  const outerStack = new Stack2D({ direction: 'column', align: 'start', width: 600 });
  innerStack.add(label);
  outerStack.add(innerStack);
  scene.hud.add(outerStack);

  app.mount(scene);
  app.start();
  host.advanceFrame(16);
  const initialLines = label.lines.length;

  // Narrow maxWidth directly and clear outer dirty flag manually to verify nested _syncLayout still runs
  label.maxWidth = 180;
  outerStack._layoutDirty = false;
  host.advanceFrame(16);
  assert.ok(label.lines.length > initialLines, `expected more lines after maxWidth shrink (${initialLines} -> ${label.lines.length})`);

  // Trigger rapid down/up overlapping juice.pop tween
  const pt = app.layout.designToScreen(360, 780);
  host.simulatePointer('down', pt.x, pt.y);
  host.advanceFrame(16);
  host.simulatePointer('up', pt.x, pt.y);
  host.advanceFrame(30); // mid-pop tween
  host.simulatePointer('down', pt.x, pt.y);
  host.advanceFrame(16);
  host.simulatePointer('up', pt.x, pt.y);
  // Advance past elasticOut recovery
  for (let i = 0; i < 40; i++) host.advanceFrame(16);
  assert.ok(Math.abs(btn.scaleX - 1) < 0.01, `expected scaleX ~1, got ${btn.scaleX}`);
  assert.ok(Math.abs(btn.scaleY - 1) < 0.01, `expected scaleY ~1, got ${btn.scaleY}`);

  // 4. Visibility change auto-mutes audio and restores userMuted state
  assert.equal(host.audio.isMuted(), false);
  host.setVisible(false);
  assert.equal(host.audio.isMuted(), true);
  host.setVisible(true);
  assert.equal(host.audio.isMuted(), false);

  host.setMuted(true);
  assert.equal(host.audio.isMuted(), true);
  host.setVisible(false);
  host.setVisible(true);
  assert.equal(host.audio.isMuted(), true, 'user mute must stay muted after foreground restore');

  app.destroy();
});
