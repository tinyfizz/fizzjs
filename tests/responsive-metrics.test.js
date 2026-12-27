import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp, createResponsiveMetrics, SafeLayout } from '../src/core/index.js';
import { Button2D, SafeBox2D, Scene2D, Text2D } from '../src/2d/index.js';
import { Badge2D, Toast2D } from '../src/ui/index.js';
import { createHeadlessHost } from '../src/host/headless.js';
import { createStationBridgeHost } from '../packages/host-minigame/src/douyin-station.js';

test('SafeLayout.dp converts logical pt to design pixels consistently across design scales and DPRs', () => {
  // 2x design (720x1560) on 390x844 @2x phone
  const layout2x = new SafeLayout(720, 1560);
  layout2x.updateViewport(390, 844, 2);
  // logicalScale = (780 / 720) / 2 = 390 / 720 = 0.54166... => dp(16) ~= 29.54
  assert.ok(Math.abs(layout2x.dp(16) - (16 * 720) / 390) < 0.2);

  // Same logical screen with 3x DPR (e.g. iPhone Pro) yields identical design pixels
  const layout3x = new SafeLayout(720, 1560);
  layout3x.updateViewport(390, 844, 3);
  assert.ok(Math.abs(layout3x.dp(16) - layout2x.dp(16)) < 0.2);

  // 1x design (390x844) on 390x844 @3x phone => 16pt == 16 design px
  const layout1x = new SafeLayout(390, 844);
  layout1x.updateViewport(390, 844, 3);
  assert.ok(Math.abs(layout1x.dp(16) - 16) < 0.1);

  // Invalid inputs stay safe
  assert.equal(layout1x.dp(NaN), 0);
  assert.equal(layout1x.dp(Infinity), 0);
});

test('SafeLayout.sizeClass detects compact (Feed), regular (Detail), and wide (Tablet)', () => {
  const layout = new SafeLayout(720, 1560);

  // Regular mobile detail screen
  layout.updateViewport(390, 844, 2);
  layout.updateSafeArea({
    safeArea: { left: 10, top: 64, right: 380, bottom: 810 },
    avoidAreas: [],
  });
  assert.equal(layout.sizeClass, 'regular');

  // Compact Douyin Feed safe area (height 504 < 560)
  layout.updateViewport(390, 761, 1);
  layout.updateSafeArea({
    safeArea: { left: 12, top: 116, right: 378, bottom: 620 },
    avoidAreas: [],
  });
  assert.equal(layout.sizeClass, 'compact');

  // Wide tablet / landscape screen
  layout.updateViewport(820, 1180, 2);
  layout.updateSafeArea(null);
  assert.equal(layout.sizeClass, 'wide');
});

test('createResponsiveMetrics adapts to sizeClass and uiScale', () => {
  const layout = new SafeLayout(720, 1560);
  layout.updateViewport(390, 844, 2);
  const metrics = createResponsiveMetrics(layout);

  assert.equal(metrics.sizeClass, 'regular');
  // 16pt body on 720/390 scale ~= 30 design px; 54pt button ~= 100 design px
  assert.ok(metrics.bodySize >= 28 && metrics.bodySize <= 32);
  assert.ok(metrics.buttonHeight >= 96 && metrics.buttonHeight <= 104);
  assert.ok(metrics.titleSize > metrics.headingSize);
  assert.ok(metrics.headingSize > metrics.bodySize);
  assert.ok(metrics.bodySize > metrics.captionSize);

  const baseBody = metrics.bodySize;
  metrics.uiScale = 1.25;
  assert.ok(metrics.bodySize > baseBody);
});

test('Text2D, Button2D, Badge2D, Toast2D adopt responsive metrics when fontSize/height omitted', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  const text = new Text2D({ text: 'Hello' });
  const explicitText = new Text2D({ text: 'Fixed', fontSize: 18 });
  const btn = new Button2D({ text: 'Play' });
  const badge = new Badge2D({ text: 'Lv.1' });
  const toast = new Toast2D();
  toast.show('Saved');

  scene.hud.add(text, explicitText, btn, badge, toast);
  app.mount(scene);
  app.step(16);

  // Adaptive defaults match metrics
  assert.equal(text.fontSize, app.metrics.bodySize);
  assert.equal(explicitText.fontSize, 18);
  assert.equal(btn.label.fontSize, app.metrics.buttonFontSize);
  assert.ok(btn.height >= app.metrics.buttonHeight);
  assert.equal(badge.label.fontSize, app.metrics.badgeFontSize);
  assert.ok(toast.height >= app.metrics.bodySize + 24);

  // Shorthand app.dp matches app.metrics.dp
  assert.equal(app.dp(16), app.metrics.dp(16));

  // Changing to compact safeArea updates adaptive sizes on next layout
  host.setSafeArea({
    safeArea: { left: 12, top: 116, right: 378, bottom: 620 },
    avoidAreas: [],
  });
  app.step(16);
  assert.equal(app.layout.sizeClass, 'compact');
  assert.equal(text.fontSize, app.metrics.bodySize);
  assert.equal(btn.label.fontSize, app.metrics.buttonFontSize);

  app.destroy();
});

test('Code review regressions: uiScale relayout, post-init fontSize mutations, flex Button2D, and malformed inputs', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  // Critical #3: flex Button2D inside SafeBox2D (which bypasses _measure and calls _layout directly)
  const box = new SafeBox2D({ mode: 'safe', align: 'stretch' });
  const flexBtn = new Button2D({ text: 'Flex', flex: 1 });
  const customBtn = new Button2D({ text: 'Custom' });
  const customBadge = new Badge2D({ text: 'Tag' });
  const text = new Text2D({ text: 'Dynamic' });
  const toast = new Toast2D();
  toast.show('Notice');
  box.add(flexBtn, customBtn, customBadge, text);
  scene.hud.add(box, toast);

  app.mount(scene);
  app.step(16);

  // Critical #3 verified: flexBtn gets metrics.buttonFontSize via _layout()
  assert.equal(flexBtn.label.fontSize, app.metrics.buttonFontSize);

  // Critical #2: post-construction mutation on btn.label.fontSize / badge.label.fontSize is preserved
  customBtn.label.fontSize = 19;
  customBadge.label.fontSize = 15;
  // Critical #4: Toast2D.fontSize getter/setter
  assert.equal(toast.fontSize, app.metrics.bodySize);
  toast.fontSize = 17;
  assert.equal(toast.fontSize, 17);

  // Critical #5: setting text.fontSize = 28 (same as default backing value) still marks explicit & updates
  assert.notEqual(text.fontSize, 28);
  text.fontSize = 28;
  assert.equal(text.fontSize, 28);

  // Critical #1: mutating app.metrics.uiScale emits metricsChange and relayouts mounted scene
  let metricsChanged = 0;
  app.on('metricsChange', () => { metricsChanged += 1; });
  const prevBtnFont = flexBtn.label.fontSize;
  app.metrics.uiScale = 1.25;
  assert.equal(metricsChanged, 1);
  app.step(16);
  assert.ok(flexBtn.label.fontSize > prevBtnFont);
  // Explicit mutations survive uiScale relayout
  assert.equal(customBtn.label.fontSize, 19);
  assert.equal(customBadge.label.fontSize, 15);
  assert.equal(toast.fontSize, 17);
  assert.equal(text.fontSize, 28);

  // Warning #1: Infinity overrides & null layout dp(Infinity)
  const nullMetrics = createResponsiveMetrics(null, { uiScale: Infinity });
  assert.equal(nullMetrics.uiScale, 1);
  assert.equal(nullMetrics.dp(Infinity), 0);

  // Warning #2 & #3: invalid viewport & zero/inverted safeArea
  const safe = new SafeLayout(720, 1560);
  safe.updateViewport(820, 1180, 2);
  safe.updateSafeArea({ safeArea: { left: 0, top: 0, right: 0, bottom: 0 }, avoidAreas: [] });
  assert.equal(safe.sizeClass, 'wide');
  safe.updateViewport(-100, Infinity, 'bad');
  assert.equal(safe.logicalWidth, 720);
  assert.equal(safe.logicalHeight, 1560);
  assert.equal(safe.dpr, 1);

  app.destroy();
});

test('Second-pass review regressions: Infinity fontSize ignored and createStationBridgeHost preserves logical sizeClass/dp', () => {
  const t = new Text2D({ text: 'A', fontSize: Infinity, minFontSize: Infinity });
  const b = new Button2D({ text: 'B', fontSize: Infinity });
  const bg = new Badge2D({ text: 'C', fontSize: Infinity });
  const ts = new Toast2D({ fontSize: Infinity });
  assert.equal(t.fontSize, 28);
  assert.equal(b.label.fontSize, 32);
  assert.equal(bg.label.fontSize, 18);
  assert.equal(ts.fontSize, 22);

  // Douyin Station bridge on a 390x844 @2x phone (canvas 780x1688)
  const mockCtx = {
    save() {}, restore() {}, setTransform() {}, clearRect() {}, fillRect() {},
    translate() {}, scale() {}, measureText(s) { return { width: String(s).length * 10 }; },
    fillText() {},
  };
  const stationApp = {
    canvas: { width: 780, height: 1688, getContext: () => mockCtx },
    w: 390,
    h: 844,
    dpr: 2,
    box: { left: 20, top: 140, right: 700, bottom: 1480 },
  };
  const bridgeHost = createStationBridgeHost(stationApp, { designWidth: 720, designHeight: 1560 });
  const app = createApp({ host: bridgeHost, designWidth: 720, designHeight: 1560 });
  assert.equal(app.layout.dpr, 2);
  assert.equal(app.layout.logicalWidth, 390);
  assert.equal(app.layout.sizeClass, 'regular');
  assert.ok(Math.abs(app.dp(16) - (16 * 720) / 390) < 0.2);
  app.destroy();
});

test('Second-pass nit regressions: same-value label.fontSize pin and zero redundant hud dirtying on flex layout', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();

  // Nit #1: explicitly pinning btn.label.fontSize = 32 (same as default) before mount must not be overwritten
  const pinnedBtn = new Button2D({ text: 'Pin' });
  pinnedBtn.label.fontSize = 32;
  const pinnedBadge = new Badge2D({ text: 'Pin' });
  pinnedBadge.label.fontSize = 18;

  // Nit #2: flex Button2D inside SafeBox2D leaves scene.hud._layoutDirty === false after single step
  const box = new SafeBox2D({ mode: 'safe', align: 'stretch' });
  const flexBtn = new Button2D({ text: 'Flex', flex: 1 });
  box.add(pinnedBtn, pinnedBadge, flexBtn);
  scene.hud.add(box);

  app.mount(scene);
  app.step(16);

  assert.equal(pinnedBtn.label.fontSize, 32);
  assert.equal(pinnedBadge.label.fontSize, 18);
  assert.equal(flexBtn.label.fontSize, app.metrics.buttonFontSize);
  assert.equal(scene.hud._layoutDirty, false);

  app.destroy();
});

test('Scene2D onTap provides localX and localY matching hit position', () => {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560 });
  const scene = new Scene2D();
  const box = new SafeBox2D({ mode: 'safe' });
  let tapped = null;
  const target = new Button2D({ text: 'CardRow', width: 400, height: 100, anchor: 'top-left' });
  target.onTap((evt) => { tapped = evt; });
  scene.hud.add(box);
  scene.hud.add(target);
  target.x = 100;
  target.y = 200;
  app.mount(scene);
  app.step(16);

  const screenPt = app.layout.designToScreen(350, 240);
  host.simulateTap(screenPt.x, screenPt.y);

  assert.ok(tapped);
  assert.ok(Math.abs(tapped.localX - 250) < 1);
  assert.ok(Math.abs(tapped.localY - 40) < 1);
  app.destroy();
});
