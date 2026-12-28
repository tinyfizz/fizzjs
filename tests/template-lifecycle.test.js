import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost, getNodeCenterScreen, tapNode } from 'fizzjs/host/headless';
import { createGameScene as idle } from '../skills/fizzjs/assets/templates/idle.mjs';
import { createGameScene as cards } from '../skills/fizzjs/assets/templates/cards.mjs';
import { createGameScene as pet } from '../skills/fizzjs/assets/templates/virtual-pet.mjs';
import { createGameScene as tapGame } from '../skills/fizzjs/assets/tap-game/scene.mjs';
import { createGameScene as merge } from '../skills/fizzjs/assets/templates/merge.mjs';
import { createGameScene as runner } from '../skills/fizzjs/assets/templates/runner.mjs';
import { acceptGame } from '../skills/fizzjs/scripts/acceptance.mjs';

function mount(t, factory) {
  const host = createHeadlessHost({ width: 390, height: 844 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1 });
  t.after(() => app.destroy());
  const game = factory(app);
  app.mount(game.scene);
  app.step(16);
  const advance = (ms) => {
    for (; ms > 0; ms -= 16) app.step(Math.min(ms, 16));
  };
  function remount() {
    app.mount(null);
    advance(4400);
    app.mount(game.scene);
    app.step(16);
  }
  return { game, app, host, remount, advance };
}

test('Mismatched cards close on remount and can be played again', (t) => {
  const { game, app, remount } = mount(t, cards);
  const { deck } = game.snapshot();
  tapNode(app, game.cards[0]);
  tapNode(app, game.cards[deck.findIndex((n) => n !== deck[0])]);
  assert.notEqual(game.snapshot().pending, null);
  remount();
  assert.equal(game.snapshot().pending, null);
  tapNode(app, game.cards[0]);
  tapNode(app, game.cards[deck.lastIndexOf(deck[0])]);
  assert.equal(game.snapshot().pairs, 1);
});

test('Remount resumes a single income clock and responsive layout', (t) => {
  const { app, game, remount, advance, host } = mount(t, idle);
  for (const target of [game.sun, game.sun, game.sun, game.buy]) tapNode(app, target);
  for (let i = 0; i < 3; i++) remount();
  advance(1000);
  assert.deepEqual(game.snapshot(), { trees: 1, suns: 1 });
  const scale = game.world.scaleX;
  host.setSafeArea({ safeArea: { left: 60, top: 0, right: 330, bottom: 844 } });
  advance(16);
  assert.ok(game.world.scaleX < scale);
  assert.equal(game.scene.timers.count, 1);
});

test('Remount resumes pet hunger and drops expired tap streaks', (t) => {
  const petSession = mount(t, pet);
  petSession.remount();
  petSession.advance(4000);
  assert.equal(petSession.game.snapshot().food, 0);
  const { app, game, remount } = mount(t, tapGame);
  tapNode(app, game.target);
  app.step(16);
  remount();
  assert.deepEqual(game.snapshot(), { score: 10, multiplier: 1, combo: 0 });
  assert.equal(game.target.scaleX, 1);
});

test('An unmounted runner ignores keyboard input until remounted', (t) => {
  const { app, game, host } = mount(t, runner);
  app.mount(null);
  host.simulateKey('down', 'Space');
  app.mount(game.scene);
  app.step(16);
  assert.equal(game.snapshot().phase, 'ready');
  host.simulateKey('up', 'Space');
  host.simulateKey('down', 'Space');
  app.step(16);
  assert.equal(game.snapshot().phase, 'running');
});

test('Remount restores an interrupted merge return tween', (t) => {
  const { app, game, host, remount } = mount(t, merge);
  const [tile, , different] = game.tiles;
  const origin = getNodeCenterScreen(app, tile);
  const dest = getNodeCenterScreen(app, different);
  host.simulatePointer('down', origin.x, origin.y);
  host.simulatePointer('move', dest.x, dest.y);
  host.simulatePointer('up', dest.x, dest.y);
  app.step(16);
  assert.notDeepEqual(getNodeCenterScreen(app, tile), origin);
  remount();
  assert.deepEqual(getNodeCenterScreen(app, tile), origin);
  assert.equal(game.snapshot().moves, 0);
});

test('Programmatic reset cancels a held pointer before starting a new round', (t) => {
  const { app, game, host } = mount(t, idle);
  const p = getNodeCenterScreen(app, game.sun);
  host.simulatePointer('down', p.x, p.y, 7);
  game.reset();
  host.simulatePointer('up', p.x, p.y, 7);
  assert.equal(game.snapshot().suns, 0);
});

test('Acceptance rejects a reset that retains the old gesture', () => {
  assert.throws(() => acceptGame((app) => {
    const game = idle(app);
    game.reset = game.onReset;
    return game;
  }, ({ game, app, host, snapshot }) => {
    const p = getNodeCenterScreen(app, game.sun);
    host.simulatePointer('down', p.x, p.y, 7);
    game.reset();
    host.simulatePointer('up', p.x, p.y, 7);
    assert.equal(snapshot().suns, 0, 'stale pointer');
  }), /stale pointer/);
});

for (const [name, inject, error] of [
  ['hidden score after a tap', (g) => {
    g.sun.onTap(() => { g.status.alpha = 0; });
    g.resetBtn.onTap(() => { g.status.alpha = 1; });
  }, /HUD/],
  ['hidden score after reset', (g) => g.resetBtn.onTap(() => { g.status.alpha = 0; }), /HUD/],
  ['lost timer after remount', (g) => {
    const mount = g.scene.onMount.bind(g.scene);
    let calls = 0;
    g.scene.onMount = (app) => {
      mount(app);
      if (++calls > 1) g.scene.timers.clear();
    };
  }, /remount/],
  ['incorrect income', (g) => g.sun.onTap(() => g.reset()), /wrong score/],
  ['language reset', (g) => { g.setLocale = () => g.reset(); }, /lost progress/],
]) {
  test('Acceptance rejects ' + name, () => {
    assert.throws(() => acceptGame((app) => {
      const game = idle(app);
      inject(game);
      return game;
    }, ({ game, tap, snapshot }) => {
      tap(game.sun);
      assert.equal(snapshot().suns, 1, 'wrong score');
      game.setLocale('ko');
      assert.equal(snapshot().suns, 1, 'lost progress');
    }), error);
  });
}
