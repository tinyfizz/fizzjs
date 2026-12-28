import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyWorkload } from '../scripts/browser-workload.mjs';
import { pacingStats } from '../examples/starters/frame-sampler.mjs';

const normal = {
  attempts: 12, inputs: 12, scores: 12, scoreGain: 120, peakParticles: 96, particleFrames: 90,
  jumps: 6, movingFrames: 60, eliminations: 4, frames: 100, peakNodes: 20,
};

for (const [name, workload, fault, error] of [
  ['blocked pointer dispatch', 'particles', { inputs: 0 }, /input/],
  ['disabled particle emission', 'particles', { peakParticles: 0 }, /particle/],
  ['burst only on first frame', 'particles', { particleFrames: 1 }, /particle/],
  ['unchanged score', 'tap-game', { scoreGain: 0 }, /score/],
  ['frozen rig', 'character', { movingFrames: 0 }, /motion/],
  ['ignored action', 'character', { jumps: 0 }, /jump/],
  ['unchanged board', 'match-3', { eliminations: 0 }, /elimination/],
]) {
  test('Browser workload rejects ' + name, () => {
    verifyWorkload(workload, normal);
    assert.throws(() => verifyWorkload(workload, { ...normal, ...fault }), error);
  });
}

test('Pacing separates isolated long intervals from consecutive misses at 30Hz', () => {
  assert.deepEqual(pacingStats([18, 35, 51, 17, 49, 50, 100, 17, 55]), {
    over50ms: 3, longestOver33msRun: 3,
  });
  assert.deepEqual(pacingStats([16, 16]), { over50ms: 0, longestOver33msRun: 0 });
});
