import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { Scene2D } from 'fizzjs/2d';
import { createHeadlessHost, tapNode } from 'fizzjs/host/headless';
import { measureActivity } from '../scripts/workload-activity.mjs';
import { createGameScene } from '../skills/fizzjs/assets/tap-game/scene.mjs';
import { buddy } from '../skills/fizzjs/assets/templates/buddy.mjs';

const config = { warmup: 0, frames: 120, dtMs: 16 };
function exercise(id, setup) {
  const app = createApp({ host: createHeadlessHost({ width: 390, height: 844 }), designWidth: 720, designHeight: 1560, seed: 42 });
  try {
    return measureActivity(id, app, setup, config);
  } finally {
    app.destroy();
  }
}

test('Workload verification detects blocked input, missing particles and frozen scores', () => {
  function run(fault) {
    return exercise('tap-game', (app) => {
      const game = createGameScene(app);
      app.mount(game.scene);
      if (fault === 'particles') game.particles.burst = () => {};
      if (fault === 'score') game.snapshot = () => ({ score: 0 });
      const input = (i) => {
        if (i % 20 === 0 && fault !== 'blocked') tapNode(app, game.target);
      };
      input.game = game;
      return input;
    });
  }
  const { activity } = run();
  assert.equal(activity.effectiveInputs, 6);
  assert.equal(activity.scores, 6);
  assert.ok(activity.peakParticles > 0);
  assert.throws(() => run('blocked'), /inputs/);
  assert.throws(() => run('particles'), /particles/);
  assert.throws(() => run('score'), /inputs|score/);
});

test('Controller calls alone cannot pass a frozen rig workload', () => {
  const run = (freeze) => exercise('rig-1', (app) => {
    const scene = new Scene2D();
    const { rig, poses } = buddy(app, scene);
    app.mount(scene);
    if (freeze) poses.update = () => {};
    return (i) => { if (i % 30 === 0) poses.play('jump'); };
  });
  const { activity } = run(false);
  assert.equal(activity.boneUpdates, 480);
  assert.ok(activity.controllerUpdates > 0);
  assert.throws(() => run(true), /motion/);
});
