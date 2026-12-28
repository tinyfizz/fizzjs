// Replay the same seeded workload separately. Keep counters and snapshots out of frame timings.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { ParticlePool } from 'fizzjs/juice';
import { Rig2D } from '@tinyfizz/fizzjs-rig';

function observeRig(rig, activity) {
  // Instrument only this disposable replay, never the SDK prototypes.
  function countCalls(target, method, key) {
    const original = target[method];
    target[method] = function (dt) {
      activity[key]++;
      return original.call(this, dt);
    };
  }
  for (const bone of rig._boneList) countCalls(bone, '_update', 'boneUpdates');
  for (const controller of rig._controllers) countCalls(controller, 'update', 'controllerUpdates');
  const body = rig.getBone('body');
  let y = body.y;
  return () => {
    if (body.y !== y) activity.motionUpdates++;
    y = body.y;
  };
}

export function measureActivity(id, app, setup, { warmup, frames, dtMs }) {
  const input = setup(app);
  const game = input.game;
  const scene = app.scene;
  const activity = {
    peakVisibleNodes: 0, peakParticles: 0, boneUpdates: 0, controllerUpdates: 0, motionUpdates: 0,
    effectiveInputs: 0, scores: 0, matches: 0, merges: 0,
  };
  let totalOps = 0;
  const rigs = [];
  function visit(node) {
    if (!node.visible || node.destroyed || node.alpha <= 0 || !node.scaleX || !node.scaleY) return;
    visible++;
    if (node instanceof ParticlePool) particles += node.activeCount;
    if (node instanceof Rig2D && initializing) rigs.push(observeRig(node, activity));
    for (const child of node.children) visit(child);
  }
  app.step(dtMs);
  let visible = 0;
  let particles = 0;
  let initializing = true;
  for (let i = 0; i < warmup + frames; i++) {
    const measuring = i >= warmup;
    if (i === warmup) {
      visit(scene);
      initializing = false;
    }
    app.host.ctx.ops.length = 0;
    const before = measuring && game && i % 20 === 0 ? game.snapshot() : null;
    input(i);
    // Credit synchronous actions before timers and passive income can change the state.
    const immediate = before && id !== 'runner' ? game.snapshot() : null;
    app.step(dtMs);
    if (!measuring) continue;
    totalOps += app.host.ctx.ops.length;
    visible = particles = 0;
    visit(scene);
    visit(scene.hud);
    activity.peakVisibleNodes = Math.max(activity.peakVisibleNodes, visible);
    activity.peakParticles = Math.max(activity.peakParticles, particles);
    for (const sample of rigs) sample();
    if (!before) continue;
    const after = immediate ?? game.snapshot();
    const changed = id === 'runner'
      ? after.phase !== before.phase || (before.y === 64 && after.y < before.y)
      : !isDeepStrictEqual(before, after);
    if (changed) activity.effectiveInputs++;
    if (after.score > before.score) activity.scores++;
    if (id === 'match-3' && after.turns < before.turns) activity.matches++;
    if (id === 'merge' && after.moves > before.moves) activity.merges++;
  }
  const rounds = frames / 120;
  if (game) {
    // Six scheduled actions per round. Some templates have non-scoring selections or locked cards.
    const minimum = { 'match-3': 1, merge: 4, cards: 4, runner: 2, 'interest-card': 5 };
    const expected = minimum[id] ?? 6;
    assert.ok(activity.effectiveInputs >= rounds * expected, id + ' missing effective inputs');
  }
  if (id === 'tap-game') {
    assert.equal(activity.scores, 6 * rounds, 'Missing tap scores');
    assert.ok(activity.peakParticles >= 12, 'Missing tap particles');
  }
  if (id === 'match-3') {
    assert.ok(activity.matches >= rounds, 'Missing matches');
    assert.equal(activity.scores, activity.matches, 'Missing match scores');
  }
  if (id === 'merge') assert.equal(activity.merges, 4 * rounds, 'Missing merges');
  if (id === 'particles-500') assert.equal(activity.peakParticles, 500);
  if (id === 'nodes-1000') assert.ok(activity.peakVisibleNodes >= 1000);
  if (id.startsWith('rig-')) {
    const expected = Number(id.slice(4));
    assert.equal(rigs.length, expected);
    assert.equal(activity.boneUpdates, expected * 4 * frames, 'Missing bone updates');
    assert.equal(activity.controllerUpdates, expected * 4 * frames, 'Missing controller updates');
    assert.ok(activity.motionUpdates >= expected * frames / 2, 'Insufficient jump motion');
  }
  return { activity, totalOps };
}
