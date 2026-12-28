import assert from 'node:assert/strict';

export function verifyWorkload(workload, stats) {
  const { attempts, inputs, scores, scoreGain, peakParticles, particleFrames,
    frames, movingFrames, jumps, eliminations, peakNodes } = stats;
  assert.ok(peakNodes > 0 && frames > 0, 'Empty game');
  assert.ok(attempts > 0 && inputs === attempts, 'Missing or duplicate game input');
  if (workload === 'character') {
    assert.equal(jumps, Math.ceil(inputs / 2), 'Missing jump action');
    assert.ok(movingFrames >= frames / 8, 'Missing rig motion');
  } else if (workload === 'match-3') {
    assert.equal(eliminations, Math.floor((inputs + 1) / 3), 'Missing board elimination');
    assert.ok(scoreGain >= 30 * eliminations, 'Missing elimination score');
  } else {
    assert.ok(scores === inputs && scoreGain >= inputs * 10, 'Missing tap score');
    if (workload === 'particles') {
      assert.ok(peakParticles >= 24 && particleFrames >= frames * 0.75, 'Insufficient particle activity');
    }
  }
}

// Runs inside the intercepted test page. Each input must reach the expected
// target and cause a domain change. Sample motion before the next action.
export function driveWorkload(el, { workload, cadence, fault }) {
  const game = window.testGame;
  const rect = el.getBoundingClientRect();
  const scale = Math.min(rect.width / 720, rect.height / 1560);
  const reset = window.labels.find((l) => l.value === '重新开始');
  const resetStep = [game.resetBtn, (reset.x + reset.right) / 2, (reset.y + reset.bottom) / 2];
  const world = (target, x, y) => [target, rect.width / 2 + x * scale, rect.height / 2 + y * scale];
  const steps = workload === 'character' ? [world(game.buttons[0], -204, 315), resetStep]
    : workload === 'match-3' ? [world(game.cells[1], -120, -240), world(game.cells[6], -120, -120), resetStep]
      : [world(game.target, 0, 0)];
  window.stopProbes();
  if (fault === 'blocked') el.addEventListener('pointerdown', (e) => e.stopImmediatePropagation(), true);
  if (fault === 'frozen') game.rig.tick = () => {};
  if (fault === 'no-bursts') game.particles.burst = () => {};
  const stats = window.work = {
    attempts: 0, inputs: 0, scores: 0, scoreGain: 0, peakParticles: 0, particleFrames: 0,
    jumps: 0, movingFrames: 0, eliminations: 0, frames: 0, peakNodes: 0,
  };
  let expected;
  for (const [node] of steps) node.onTap(() => {
    if (expected === node) stats.inputs++;
  });
  function count(node) {
    if (!node.visible || node.destroyed || node.alpha <= 0) return 0;
    let n = 1;
    for (const child of node.children) n += count(child);
    return n;
  }
  const body = game.rig?.getBone('body');
  let lastY = body?.y;
  function frame() {
    if (document.querySelector('output a') || (fault && stats.frames === 60)) return;
    if (body && lastY !== body.y) stats.movingFrames++;
    lastY = body?.y;
    if (game.particles) {
      const n = game.particles.activeCount;
      stats.peakParticles = Math.max(stats.peakParticles, n);
      if (n > 0) stats.particleFrames++;
    }
    if (stats.frames++ % cadence === 0) {
      const [node, x, y] = steps[stats.attempts++ % steps.length];
      const before = game.snapshot();
      expected = node;
      for (const type of ['pointerdown', 'pointerup']) {
        el.dispatchEvent(new PointerEvent(type, {
          clientX: rect.x + x, clientY: rect.y + y, pointerId: 1, pointerType: 'touch',
        }));
      }
      const after = game.snapshot();
      if (after.score > before.score) {
        stats.scoreGain += after.score - before.score;
        stats.scores++;
        if (after.turns === before.turns - 1 && after.tiles.some((v, i) => v !== before.tiles[i])) {
          stats.eliminations++;
        }
      }
      if (node !== game.resetBtn && game.poses?.isPlaying) stats.jumps++;
      stats.peakNodes = Math.max(stats.peakNodes, count(game.scene) + count(game.scene.hud));
    }
    requestAnimationFrame(frame);
  }
  frame();
}
