// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sdkBounds } from '../skills/fizzjs/scripts/package-spec.mjs';
import { prepareCandidate } from '../scripts/release.mjs';

test('unsupported SDK probes stay valid at a major boundary', () => {
  assert.deepEqual(sdkBounds('0.9.2'), { min: '0.9.0', max: '0.10.0', previous: '0.8.0' });
  assert.deepEqual(sdkBounds('1.0.0'), { min: '1.0.0', max: '1.1.0', previous: '0.0.0' });
  assert.equal(sdkBounds('0.0.1').previous, null);
});

test('candidate verification sees the new catalog and restores every original file on failure', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-candidate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const catalog = 'skills/fizzjs/assets/extensions.json';
  const files = ['package.json', 'package-lock.json', catalog];
  fs.mkdirSync(path.join(root, path.dirname(catalog)), { recursive: true });
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
  const write = (file, data) => fs.writeFileSync(path.join(root, file), data);
  for (const file of files) write(file, 'original');
  const version = '1.0.1';
  let fail = true;
  const run = (cmd, args) => {
    assert.equal(cmd, 'npm');
    if (args[0] === 'version') {
      assert.equal(args[1], version);
      for (const file of files.slice(0, 2)) write(file, JSON.stringify({ version }));
      return;
    }
    assert.deepEqual(args, ['run', 'verify']);
    assert.equal(JSON.parse(read(catalog)).sdkVersion, version);
    if (fail) throw Error('verification failed');
  };
  assert.throws(() => prepareCandidate(root, version, run), /verification failed/);
  for (const file of files) assert.equal(read(file), 'original');
  fail = false;
  assert.deepEqual(prepareCandidate(root, version, run), files);
  assert.equal(JSON.parse(read(catalog)).sdkVersion, version);
});
