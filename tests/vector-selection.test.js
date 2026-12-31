// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('Vector baking checks surface support separately from SVG and device evidence', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'vector-plan-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'target.json');
  function plan(host, capability, features) {
    writeFileSync(file, JSON.stringify({ host, features }));
    return JSON.parse(execFileSync(process.execPath, [
      'skills/fizzjs/scripts/select-modules.mjs', host, capability, '--evidence=' + file,
    ]));
  }
  const missing = plan('web', 'vector-baking', ['canvas2d']);
  assert.equal(missing.status, 'review');
  assert.ok(missing.reasons.some(({ message }) => message.includes('offscreen-canvas')));
  const features = ['canvas2d', 'offscreen-canvas'];
  const bake = plan('web', 'vector-baking', features);
  assert.equal(bake.status, 'verified');
  assert.deepEqual(bake.plan[0].requires, features);
  assert.equal(bake.verification.device, 'unknown');
  assert.equal(bake.verification.runtime, 'unknown');
  const svg = plan('web', 'vector-svg', []);
  assert.equal(svg.status, 'verified');
  assert.deepEqual(svg.plan[0].requires, []);
  assert.equal(plan('douyin-station', 'vector-baking', features).status, 'blocked');
});
