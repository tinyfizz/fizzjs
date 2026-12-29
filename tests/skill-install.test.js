// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const installer = path.join(root, 'skills/fizzjs/scripts/install.mjs');
const sdkVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;

function runInstall(cwd, args = []) {
  return spawnSync(process.execPath, [installer, ...args], { cwd, encoding: 'utf8' });
}

test('install.mjs installs per project, records SDK version, checks drift, and supports --update and --target', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-skill-install-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  // Missing skill fails --check.
  const missing = runInstall(dir, ['--check']);
  assert.equal(missing.status, 1);

  // Fresh install succeeds and records the SDK version.
  const first = runInstall(dir);
  assert.equal(first.status, 0, first.stderr);
  const target = path.join(dir, '.agents/skills/fizzjs');
  assert.equal(fs.readFileSync(path.join(target, '.fizzjs-version'), 'utf8').trim(), sdkVersion);

  // Refuses to overwrite without --update.
  const duplicate = runInstall(dir);
  assert.equal(duplicate.status, 1);

  // --check passes when version matches.
  const ok = runInstall(dir, ['--check']);
  assert.equal(ok.status, 0, ok.stderr);

  // Simulate an older installed skill version + stale file.
  fs.writeFileSync(path.join(target, '.fizzjs-version'), '0.8.0\n', 'utf8');
  fs.writeFileSync(path.join(target, 'stale.txt'), 'old', 'utf8');
  const drifted = runInstall(dir, ['--check']);
  assert.equal(drifted.status, 1);
  assert.match(drifted.stderr, /mismatch/i);

  // --update syncs version and clears stale files.
  const updated = runInstall(dir, ['--update']);
  assert.equal(updated.status, 0, updated.stderr);
  assert.equal(fs.readFileSync(path.join(target, '.fizzjs-version'), 'utf8').trim(), sdkVersion);
  assert.equal(fs.existsSync(path.join(target, 'stale.txt')), false);

  // Custom --target works (e.g. Claude Code).
  const claude = runInstall(dir, ['--target', '.claude/skills/fizzjs']);
  assert.equal(claude.status, 0, claude.stderr);
  assert.equal(
    fs.readFileSync(path.join(dir, '.claude/skills/fizzjs/.fizzjs-version'), 'utf8').trim(),
    sdkVersion
  );
  assert.equal(runInstall(dir, ['--target', '.claude/skills/fizzjs', '--check']).status, 0);

  // Rejects conflicting flags.
  assert.equal(runInstall(dir, ['--update', '--check']).status, 1);

  // Refuses to wipe an unrelated directory with --update.
  const unrelated = path.join(dir, 'unrelated');
  fs.mkdirSync(unrelated);
  fs.writeFileSync(path.join(unrelated, 'keep.txt'), 'safe', 'utf8');
  assert.equal(runInstall(dir, ['--target', 'unrelated', '--update']).status, 1);
  assert.equal(fs.existsSync(path.join(unrelated, 'keep.txt')), true);

  // Refuses to overwrite the source skill directory itself.
  assert.equal(runInstall(dir, ['--target', path.join(root, 'skills/fizzjs'), '--update']).status, 1);
});
