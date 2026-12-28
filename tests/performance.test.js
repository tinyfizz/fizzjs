import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('Performance gate detects timing and heap growth independently of Canvas operation counts', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-trend-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  function save(name, p95Ms, growthBytes = 0, version = 2, firstFrameMs = 1, remount = 0) {
    const file = path.join(dir, name + '.json');
    fs.writeFileSync(file, JSON.stringify({
      environment: { node: process.version }, config: { version },
      workloads: { rig: { firstFrameMs, p95Ms, totalOps: 100 } }, memory: { rig: { growthBytes, budgetBytes: 100 } },
      remount: { rig: { growthBytes: remount, budgetBytes: 100 } },
    }));
    return file;
  }
  const base = save('base', 0.5);
  const check = (...files) => spawnSync(process.execPath, ['scripts/perf-trend.mjs', '--gate', base, ...files], { encoding: 'utf8' });
  assert.match(check(save('startup', 0.5, 0, 2, 2)).stderr, /Regression: rig.*first frame/);
  assert.match(check(save('retained', 0.5, 0, 2, 1, 101)).stderr, /Regression: rig.*remount/);
  assert.equal(check('--migrate', save('upgraded', 0.6, 0, 3)).status, 0);
  assert.notEqual(check('--migrate', save('bad-upgrade', 0.6, 101, 3)).status, 0);
  assert.notEqual(check('--migrate', save('downgrade', 0.6, 0, 1)).status, 0);
  const trend = check(save('middle', 0.55), save('current', 0.56));
  assert.equal(trend.status, 0, trend.stderr);
  assert.match(trend.stdout, /0.5 \| 0.55 \| 0.56/);
  assert.match(check(save('slow', 0.8)).stderr, /Regression: rig/);
  assert.match(check(save('leak', 0.5, 101)).stderr, /Regression: rig/);
  assert.match(check(save('other', 0.5, 0, 3)).stderr, /Incompatible protocol/);
});

test('Forced collection still detects intentionally retained arrays', () => {
  const result = spawnSync(process.execPath, ['--expose-gc', '--input-type=module', '-e', `
    import { measureHeap } from './scripts/heap-growth.mjs';
    const retained = [];
    const report = measureHeap(() => retained.push(Array(100000).fill(1)), { batchSize: 2 });
    if (report.growthBytes <= report.budgetBytes || retained.length !== 14) process.exitCode = 1;
  `], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
