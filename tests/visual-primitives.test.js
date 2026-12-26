import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/core/index.js';
import { buildFill, Button2D, drawBoxSurface, Node2D, Rect2D, SafeBox2D, Scene2D, Stack2D } from '../src/2d/index.js';
import { createHeadlessHost } from '../src/host/headless.js';

test('buildFill and drawBoxSurface support radial gradients, dashed strokes, and 3D depth', () => {
  const calls = [];
  const ctx = {
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      calls.push(['radial', x0, y0, r0, x1, y1, r1]);
      return { addColorStop(o, c) { calls.push(['stop', o, c]); } };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    setLineDash(d) { calls.push(['dash', d.slice()]); },
    beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {},
    fill() { calls.push(['fill']); },
    stroke() { calls.push(['stroke']); },
    save() {}, restore() {},
  };

  const fill = buildFill(ctx, {
    type: 'radial',
    cx: 0.5,
    cy: 0.35,
    r: 0.7,
    stops: [{ offset: 0, color: '#1a6337' }, { offset: 1, color: '#062111' }],
  }, 0, 0, 400, 600);
  assert.ok(fill);
  assert.ok(calls.some((c) => c[0] === 'radial'));

  calls.length = 0;
  drawBoxSurface(ctx, 10, 20, 200, 80, {
    fill: '#ffffff',
    stroke: '#fbbf24',
    strokeWidth: 3,
    dash: [10, 8],
    depth: 6,
    depthColor: '#b45309',
    radius: 16,
  });
  // Depth draws 1 extra fill before main fill
  assert.equal(calls.filter((c) => c[0] === 'fill').length, 2);
  // Dash is set then reset to []
  const dashCalls = calls.filter((c) => c[0] === 'dash');
  assert.deepEqual(dashCalls, [['dash', [10, 8]], ['dash', []]]);
});

test('Button2D supports subtitle, icon callback, trailingBadge, and tactile 3D depth press', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D({
    background: {
      type: 'radial',
      stops: [{ offset: 0, color: '#1a6337' }, { offset: 1, color: '#062111' }],
    },
  });

  let iconDrawn = 0;
  const hud = new SafeBox2D({ mode: 'safe', align: 'stretch', padding: 16, gap: 12 });
  const card = new Stack2D({ fill: '#ffffff', stroke: '#fbbf24', dash: [8, 6], radius: 20, padding: 16 });
  const btn = new Button2D({
    text: '欧派·画饼影帝',
    subtitle: '最擅长赋能、抓手、闭环',
    textColor: '#0f172a',
    subtitleColor: '#64748b',
    fill: '#ffffff',
    depth: 6,
    depthColor: '#e2e8f0',
    icon: (_ctx, _cx, _cy, _r) => { iconDrawn += 1; },
    iconSize: 64,
    trailingBadge: { text: '派它上', fill: '#fef3c7', textColor: '#b45309' },
  });
  const mat = new Rect2D({ width: 200, height: 100, fill: '#fff', dash: [6, 4], depth: 4 });
  card.add(btn, mat);
  hud.add(card);
  scene.hud.add(hud);

  app.mount(scene);
  app.step(16);

  assert.equal(btn.align, 'left');
  assert.equal(btn.subtitle, '最擅长赋能、抓手、闭环');
  assert.equal(btn.subLabel.visible, true);
  assert.ok(btn.height >= app.metrics.buttonHeight);
  assert.ok(iconDrawn >= 1);

  // Clearing subtitle hides subLabel cleanly
  btn.subtitle = '';
  assert.equal(btn.subLabel.visible, false);

  app.destroy();
});

test('Visual primitives review regressions: null subtitle, Infinity guards, align mutation, dash reset on throw, optional drawBoxSurface style', () => {
  // Omitted style never throws
  assert.doesNotThrow(() => drawBoxSurface({}, 0, 0, 100, 50));

  // setLineDash resets even if stroke throws
  const dashHistory = [];
  const throwingCtx = {
    beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {},
    setLineDash(d) { dashHistory.push(d.slice()); },
    stroke() { throw new Error('boom'); },
  };
  assert.throws(() => drawBoxSurface(throwingCtx, 0, 0, 100, 40, { stroke: '#fff', dash: [6, 4] }));
  assert.deepEqual(dashHistory, [[6, 4], []]);

  // Button2D null subtitle, Infinity depth & badge fontSize, and align mutation
  const btn = new Button2D({
    text: 'Go',
    subtitle: null,
    depth: Infinity,
    trailingBadge: { text: 'GO', fontSize: Infinity },
  });
  assert.equal(btn.subtitle, '');
  assert.equal(btn.subLabel.visible, false);
  assert.equal(btn.depth, 0);
  btn.align = 'center';
  assert.equal(btn.label.align, 'center');
  assert.deepEqual(btn.label.anchor, [0.5, 0.5]);
  const bm = btn._badgeMetrics(null);
  assert.ok(Number.isFinite(bm.fontSize) && bm.fontSize > 0);
});

test('Second-pass visual review regressions: ancestor-scaled/rotated onTap localX/localY and badge auto-height', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  const parent = new Node2D({ x: 100, y: 200, scaleX: 2, scaleY: 2 });
  let downEvt = null;
  let tapEvt = null;
  const child = new Button2D({
    text: 'Scaled',
    x: 50,
    y: 50,
    width: 100,
    height: 60,
    anchor: 'top-left',
    align: 'invalid-value',
    trailingBadge: { text: 'BIG', fontSize: 40 },
  });
  assert.equal(child.align, 'center');
  child.onPointerDown((e) => { downEvt = e; });
  child.onTap((e) => { tapEvt = e; });
  parent.add(child);
  scene.hud.add(parent);

  app.mount(scene);
  app.step(16);

  // Design point (100 + 50*2 + 30*2, 200 + 50*2 + 20*2) = (260, 340) => local (30, 20)
  const sp = app.layout.designToScreen(260, 340);
  host.simulateTap(sp.x, sp.y);
  assert.ok(downEvt && tapEvt);
  assert.ok(Math.abs(tapEvt.localX - downEvt.localX) < 0.01);
  assert.ok(Math.abs(tapEvt.localY - downEvt.localY) < 0.01);
  assert.ok(Math.abs(tapEvt.localX - 30) < 0.5);
  assert.ok(Math.abs(tapEvt.localY - 20) < 0.5);

  // Auto-height button accommodates tall trailingBadge
  const tallBadgeBtn = new Button2D({
    text: 'OK',
    padding: [10, 16],
    trailingBadge: { text: 'HOT', fontSize: 48 },
  });
  tallBadgeBtn._measure(app.ctx);
  assert.ok(tallBadgeBtn.height >= Math.round(48 * 1.85) + 20);

  app.destroy();
});
