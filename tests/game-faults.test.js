import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from 'fizzjs/core';
import { createInput } from 'fizzjs/input';
import { createHeadlessHost, getNodeCenterScreen, tapNode, swipeNode } from 'fizzjs/host/headless';
import { acceptGame } from '../skills/fizzjs/scripts/acceptance.mjs';
import { createGameScene as idle } from '../skills/fizzjs/assets/templates/idle.mjs';
import { createGameScene as interestCard } from '../skills/fizzjs/assets/templates/interest-card.mjs';
import { createGameScene as runner } from '../skills/fizzjs/assets/templates/runner.mjs';
import { createGameScene as tapGame } from '../skills/fizzjs/assets/tap-game/scene.mjs';

function mount(t, factory) {
  const host = createHeadlessHost({ width: 390, height: 844 });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1 });
  t.after(() => app.destroy());
  const game = factory(app);
  app.mount(game.scene);
  app.step(16);
  function send(type, target, id) {
    const p = getNodeCenterScreen(app, target);
    host.simulatePointer(type, p.x, p.y, id);
  }
  return { host, game, app, send };
}

function collect({ game, tap }) {
  tap(game.sun);
}

for (const [at, mode] of [[6, 'disabled'], [25, 'inert'], [49, 'unbound']]) {
  test('Acceptance catches ' + mode + ' restart button after reset ' + at, () => {
    assert.throws(() => acceptGame((app) => {
      const game = idle(app);
      let resets = 0;
      game.resetBtn.onTap(() => {
        if (++resets !== at) return;
        if (mode === 'disabled') game.resetBtn.disabled = true;
        if (mode === 'inert') game.resetBtn.interactive = false;
        if (mode === 'unbound') game.resetBtn.offTap(game.reset);
      });
      return game;
    }, collect), /restart|deep-equal/i);
  });
}

test('Acceptance rejects a zero-score game even when play omits its own scoring assertion', () => {
  assert.throws(() => acceptGame((app) => {
    const game = idle(app);
    game.sun.onTap(() => game.reset());
    return game;
  }, collect), /progress/);
});

test('All 50 stress resets, viewport resets and remounts must actually clear progress', () => {
  let resets = 0;
  let actions = 0;
  acceptGame((app) => {
    const game = idle(app);
    game.resetBtn.onTap(() => {
      assert.equal(game.snapshot().suns, 0);
      resets++;
    });
    return game;
  }, ({ game, tap }) => {
    tap(game.sun);
    assert.equal(game.snapshot().suns, 1);
    actions++;
  });
  assert.equal(resets, 60);
  assert.equal(actions, resets);
});

test('Only the first answer counts across concurrent taps, swipes and final settlement', (t) => {
  const { game, app, send } = mount(t, interestCard);
  send('down', game.left, 1);
  send('down', game.right, 2);
  send('up', game.left, 1);
  send('up', game.right, 2);
  assert.deepEqual(game.snapshot().answers, [0]);
  send('down', game.left, 1);
  swipeNode(app, game.card, 'right', 80, 2);
  send('up', game.left, 1);
  assert.deepEqual(game.snapshot().answers, [0, 1]);
  tapNode(app, game.left);
  tapNode(app, game.right);
  send('down', game.left, 1);
  send('down', game.right, 2);
  send('up', game.left, 1);
  const final = game.snapshot();
  send('up', game.right, 2);
  swipeNode(app, game.card, 'right');
  assert.deepEqual(final.answers, [0, 1, 0, 1, 0]);
  assert.deepEqual(game.snapshot(), final);
});

test('Runner consumes short keyboard presses once, including consecutive quick presses', (t) => {
  const { host, game, app } = mount(t, runner);
  function press() {
    host.simulateKey('down', 'Space');
    host.simulateKey('up', 'Space');
  }
  press();
  app.step(50);
  assert.equal(game.snapshot().phase, 'running');
  app.step(50);
  assert.equal(game.snapshot().y, 64);
  press();
  app.step(50);
  assert.ok(game.snapshot().y < 64);
  press();
  game.reset();
  app.step(16);
  assert.equal(game.snapshot().phase, 'ready');
});

test('Keyboard edges honor custom mappings, held repeats, re-press, reset and dispose', (t) => {
  const host = createHeadlessHost();
  t.after(() => host.dispose());
  const input = createInput(host, { keyMap: { cancel: ['KeyQ'] } });
  host.simulateKey('down', 'KeyQ');
  assert.ok(input.read().cancelJustPressed);
  host.simulateKey('down', 'KeyQ', 'q', true);
  assert.ok(!input.read().cancelJustPressed);
  host.simulateKey('up', 'KeyQ');
  host.simulateKey('down', 'KeyQ');
  host.simulateKey('up', 'KeyQ');
  const edge = input.read();
  assert.equal(edge.cancel, false);
  assert.equal(edge.cancelJustPressed, true);
  assert.equal(input.read().cancelJustPressed, false);
  for (const action of ['reset', 'dispose']) {
    host.simulateKey('down', 'Enter');
    input[action]();
    assert.equal(input.read().confirmJustPressed, false);
  }
});

for (const operation of ['reset', 'remount']) {
  test('Tap removes all old particle and score feedback on the first frame after ' + operation, (t) => {
    const { app, host, game } = mount(t, tapGame);
    tapNode(app, game.target);
    app.step(16);
    const hasBonus = () => host.ctx.ops.some(({ op, args }) => op === 'fillText' && args[0] === '+10');
    assert.ok(hasBonus());
    if (operation === 'reset') game.reset();
    else {
      app.mount(null);
      app.mount(game.scene);
    }
    host.ctx.ops.length = 0;
    app.step(16);
    assert.equal(hasBonus(), false);
    assert.equal(game.particles.activeCount, 0);
    assert.equal(game.scene.camera.renderX, 0);
    assert.equal(game.target.scaleX, 1);
    assert.equal(game.snapshot().score, operation === 'reset' ? 0 : 10);
    tapNode(app, game.target);
    assert.ok(game.particles.activeCount > 0);
  });
}

test('Acceptance detects an old card gesture reaching the results screen', () => {
  const finish = ({ game, app, host, tap, snapshot }) => {
    tap(game.left, game.right, game.left, game.right);
    const point = getNodeCenterScreen(app, game.card);
    host.simulatePointer('down', point.x, point.y, 8);
    tap(game.left);
    const final = snapshot();
    assert.equal(final.answers.length, 5);
    host.simulatePointer('up', point.x, point.y, 8);
    assert.deepEqual(snapshot(), final, 'Stale gesture changed the final result');
  };
  function resultCard(app) {
    const game = interestCard(app);
    // A tap that starts on the results screen may start another round.
    game.card.onTap(() => {
      if (game.snapshot().answers.length === 5) game.reset();
    });
    return game;
  }
  acceptGame(resultCard, finish);
  assert.throws(() => acceptGame((app) => {
    const game = resultCard(app);
    const cancel = game.scene.cancelPointers.bind(game.scene);
    game.scene.cancelPointers = (immediate) => {
      if (game.snapshot().answers.length !== 4) cancel(immediate);
    };
    return game;
  }, finish), /Stale gesture changed the final result/);
});

test('idle keeps HUD and rules in sync across quota errors and reports recovery', (t) => {
  const { game, app, host } = mount(t, idle);
  const write = host.storage.setItem;
  host.storage.setItem = () => { throw Error('quota'); };
  for (let i = 1; i <= 3; i++) {
    tapNode(app, game.sun);
    assert.match(game.status.text, new RegExp('Suns ' + i));
    assert.match(game.status.text, /unsaved/i);
  }
  tapNode(app, game.buy);
  assert.deepEqual(game.snapshot(), { suns: 0, trees: 1 });
  assert.match(game.status.text, /Suns 0/);
  for (let i = 0; i < 10; i++) app.update(100);
  assert.match(game.status.text, /Suns 1.*unsaved/i);
  host.storage.setItem = write;
  tapNode(app, game.sun);
  assert.doesNotMatch(game.status.text, /unsaved/i);
  assert.deepEqual(JSON.parse(host.storage.getItem('fizz-orchard:farm')), game.snapshot());
});

test('idle never overwrites an unreadable save with starting values', (t) => {
  const host = createHeadlessHost();
  const app = createApp({ host });
  t.after(() => app.destroy());
  host.storage.getItem = () => { throw Error('read failed'); };
  host.storage.setItem = assert.fail;
  const game = idle(app);
  app.mount(game.scene);
  tapNode(app, game.sun);
  assert.match(game.status.text, /Suns 1.*unsaved/i);
});
