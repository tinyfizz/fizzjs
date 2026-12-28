import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost, getNodeCenterScreen, tapNode } from 'fizzjs/host/headless';
import { Node2D, Rect2D, Scene2D } from 'fizzjs/2d';
import { getNodeGlobalBounds, createDropZone, makeDraggable } from 'fizzjs/dnd';
import { createGameScene as merge } from '../skills/fizzjs/assets/templates/merge.mjs';
import { createGameScene as tap } from '../skills/fizzjs/assets/tap-game/scene.mjs';
import { createGameScene as idle } from '../skills/fizzjs/assets/templates/idle.mjs';
import { acceptGame } from '../skills/fizzjs/scripts/acceptance.mjs';

function mount(t, factory) {
  const host = createHeadlessHost({
    width: 390, height: 844,
    safeArea: {
      safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
      avoidAreas: [{ left: 320, top: 380, right: 390, bottom: 720 }],
    },
  });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1 });
  t.after(() => app.destroy());
  const game = factory(app);
  app.mount(game.scene);
  app.start();
  host.advanceFrame(16);
  function send(type, point, id = 0) {
    const { x, y } = point.localToGlobal ? getNodeCenterScreen(app, point) : point;
    host.simulatePointer(type, x, y, id);
  }
  return { app, game, host, send };
}

test('Scaled drop zones reject the visible edge of a different tile and cancel in-flight drags', (t) => {
  const { send, game, app, host } = mount(t, merge);
  const [from, to] = game.tiles;
  const point = getNodeCenterScreen(app, to);
  point.x += 44;
  send('down', from);
  send('move', point);
  send('up', point);
  assert.equal(game.snapshot().moves, 0);
  for (let i = 0; i < 15; i++) host.advanceFrame(16);
  const origin = getNodeCenterScreen(app, from);
  send('down', from, 7);
  send('move', to, 7);
  tapNode(app, game.resetBtn);
  send('up', to, 7);
  assert.deepEqual(getNodeCenterScreen(app, from), origin);
  assert.equal(game.snapshot().moves, 0);
});

test('Nested mirrored drag snaps to a rotated target and rejects empty AABB corners', (t) => {
  const scene = new Scene2D();
  const parent = new Node2D({ x: 300, y: 600, rotation: Math.PI / 2, scaleX: -2 });
  const group = new Node2D({ scale: 0.5 });
  const card = new Rect2D({ width: 32, height: 24, rotation: Math.PI / 2, interactive: true });
  const slot = new Rect2D({ x: 420, y: 700, width: 100, height: 100, rotation: Math.PI / 4, anchor: 'center' });
  parent.add(group);
  group.add(card);
  scene.add(parent, slot);
  let drops = 0;
  makeDraggable(card, { zones: [createDropZone(slot, { onDrop: () => drops++ })] });
  const { send, app } = mount(t, () => ({ scene }));
  assert.equal(getNodeGlobalBounds(card).width, 16);
  for (const d of [55, 10]) {
    const dest = app.layout.designToScreen(slot.x + d, slot.y + d);
    send('down', card);
    send('move', dest);
    send('up', dest);
    assert.equal(drops, d === 55 ? 0 : 1);
  }
  const center = getNodeGlobalBounds(card);
  assert.ok(Math.abs(center.cx - slot.x) < 1e-6 && Math.abs(center.cy - slot.y) < 1e-6);
});

test('A held pointer cannot score across a restart, and combos expire', (t) => {
  const { send, game, app, host } = mount(t, tap);
  send('down', game.target, 7);
  tapNode(app, game.resetBtn);
  send('up', game.target, 7);
  assert.equal(game.snapshot().score, 0);
  for (let i = 0; i < 3; i++) tapNode(app, game.target);
  assert.equal(game.snapshot().score, 40);
  assert.equal(game.snapshot().combo, 3);
  for (let i = 0; i < 60; i++) host.advanceFrame(16);
  assert.equal(game.snapshot().combo, 0);
});

for (const [type, inject, error] of [
  ['hidden score', (g) => { g.status.alpha = 0; }, /HUD/],
  ['collapsed parent', (g) => { g.status.parent.scaleY = 0; }, /HUD/],
  ['repeat timer', (g) => g.resetBtn.onTap(() => g.scene.every(2000, () => {})), /Growing scene/],
  ['late leak', (g) => {
    let resets = 0;
    g.resetBtn.onTap(() => { if (++resets === 45) g.scene.add(new Node2D()); });
  }, /Growing scene/],
  ['app subscription', (g, app) => g.resetBtn.onTap(() => app.on('resize', () => {})), /Growing scene/],
  ['input subscription', (g) => g.resetBtn.onTap(() => g.sun.onTap(() => {})), /Growing scene/],
  ['forgotten unsubscribe', (g, app) => app.on('resize', () => {}), /retained/],
]) {
  test('Reject ' + type, () => {
    assert.throws(() => acceptGame((app) => {
      const game = idle(app);
      inject(game, app);
      return game;
    }, ({ game, tap }) => tap(game.sun)), error);
  });
}
