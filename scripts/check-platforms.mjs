// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Bundle the actual adapters into separate entries. The platform API and canvas are test doubles.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { buildTarget } from './platform-build.mjs';
import * as lane from '../skills/fizzjs/assets/platform-game/game.mjs';

const control = lane.createLaneGame(createHeadlessHost());
control.app.pause();
control.choose(1);
assert.equal(control.state.chosen, -1, 'paused commands must be ignored');
control.app.resume();
control.dispose();
control.choose(0);
assert.equal(control.state.chosen, -1, 'disposed commands must be ignored');

const cleanup = [];
assert.throws(() => lane.createViewGame(createHeadlessHost(), ({ app }) => {
  app.track(() => cleanup.push('surface'));
  app.track(() => cleanup.push('texture'));
  throw new Error('provider initialization');
}), /provider initialization/);
assert.deepEqual(cleanup, ['texture', 'surface']);
assert.throws(() => lane.createViewGame(createHeadlessHost(), () => ({})), /draw function/);
let draws = 0;
const live = lane.createViewGame(createHeadlessHost(), () => () => draws++);
live.frame(10);
live.app.once('afterFixedUpdate', () => live.dispose());
live.frame(10);
live.frame(10);
assert.equal(draws, 1, 'disposal during update prevents stale draws');

async function target(name) {
  const code = await buildTarget(name, path.resolve('node_modules'));
  assert.doesNotMatch(code, /\b(?:window|document|HTMLElement|WebGLRenderer)\b/);
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}

const headless = await target('headless');
const minigame = await target('minigame');
for (const secondLane of [0, 2]) {
  const events = new Map();
  let width = 288;
  const canvasHost = createHeadlessHost();
  const { canvas } = canvasHost;
  const api = {
    createCanvas: () => canvas,
    getWindowInfo: () => ({ windowWidth: width, windowHeight: 180, pixelRatio: 2 }),
  };
  for (const name of ['TouchStart', 'TouchEnd', 'WindowResize', 'Hide', 'Show']) {
    api['on' + name] = (callback) => events.set(name, callback);
    api['off' + name] = (callback) => {
      assert.equal(events.get(name), callback);
      events.delete(name);
    };
  }
  const game = minigame.createGame(api);
  const reference = headless.createGame();
  const touch = (x) => {
    const data = { changedTouches: [{ clientX: x, clientY: 90, identifier: 7 }] };
    events.get('TouchStart')(data);
    events.get('TouchEnd')(data);
  };
  events.get('Hide')();
  touch(144);
  game.frame(20);
  assert.deepEqual(game.state, reference.state);
  events.get('Show')();
  touch(1);
  assert.equal(game.state.chosen, -1, 'reject letterboxing');
  for (const lane of [1, secondLane, 2]) {
    const point = game.app.layout.designToScreen(16 + lane * 32, 48);
    touch(point.x);
    reference.choose(lane);
    assert.equal(game.state.chosen, lane);
    for (let step = 0; step < 50; step++) {
      game.frame(10);
      reference.app.advanceTicks(1);
      assert.deepEqual(game.state, reference.state);
    }
    width += 24;
    events.get('WindowResize')();
    assert.equal(canvas.width, width * 2);
  }
  assert.equal(game.state.score, secondLane === 0 ? 3 : 2);
  game.dispose();
  reference.dispose();
  assert.ok(canvas.getContext('2d').ops.some(({ op }) => op === 'fill' || op === 'fillRect'), 'Canvas drew the target');
  canvasHost.dispose();
  assert.equal(events.size, 0, 'all minigame subscriptions must be released');
}
console.log('PASS isolated minigame adapter and headless replay, command guards, rollback and cleanup');
