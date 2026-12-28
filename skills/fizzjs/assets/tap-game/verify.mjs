import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost, getNodeCenterScreen, tapNode } from 'fizzjs/host/headless';
import { createGameScene } from './scene.mjs';

const host = createHeadlessHost({
  width: 390, height: 844, dpr: 2,
  safeArea: {
    safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
    avoidAreas: [{ left: 320, top: 380, right: 390, bottom: 720 }],
  },
});
const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1 });
const { scene, target, boostBtn, resetBtn, scoreText } = createGameScene(app);

function tap(node, expected) {
  assert.ok(tapNode(app, node));
  host.advanceFrame(16);
  assert.equal(scoreText.text, expected);
}

try {
  app.mount(scene);
  app.start();
  host.advanceFrame(16);
  assert.ok(host.ctx.ops.length > 0);
  const hudPosition = getNodeCenterScreen(app, resetBtn);
  assert.ok(hudPosition);
  assert.ok(hudPosition.y < 810 && hudPosition.x < 390);
  tap(target, '10');
  assert.deepEqual(getNodeCenterScreen(app, resetBtn), hudPosition);
  tap(boostBtn, '10');
  tap(target, '30');
  tap(resetBtn, '0');
  host.setSafeArea(null);
  host.setViewport(768, 1024, 1);
  host.advanceFrame(16);
  tap(target, '10');
  for (let i = 0; i < 300; i++) host.advanceFrame(16);
  tap(resetBtn, '0');
} finally {
  app.destroy();
}
assert.equal(scene.destroyed, true);
const draws = host.ctx.ops.length;
host.advanceFrame(16);
assert.equal(host.ctx.ops.length, draws);
console.log('Tap game passed scoring, boost, reset, resize and teardown.');
