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

function fixture(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-update-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const target = path.join(dir, 'skill');
  const args = ['--target', target];
  return { dir, target, args };
}

test('foreign, unmarked, linked and locked installations stay intact', (t) => {
  const { dir, target, args } = fixture(t);
  fs.mkdirSync(target);
  const keep = path.join(target, 'local.txt');
  fs.writeFileSync(keep, 'mine');
  const reject = () => {
    for (const flag of ['--check', '--update']) {
      assert.equal(runInstall(dir, [...args, flag]).status, 1);
      assert.equal(fs.readFileSync(keep, 'utf8'), 'mine');
    }
  };
  reject();
  fs.writeFileSync(path.join(target, 'SKILL.md'), '---\nname: other\n---');
  reject();
  fs.copyFileSync(path.join(root, 'skills/fizzjs/SKILL.md'), path.join(target, 'SKILL.md'));
  reject();
  fs.writeFileSync(path.join(target, '.fizzjs-version'), sdkVersion);
  reject();
  fs.renameSync(target, target + '-legacy');
  assert.equal(runInstall(dir, args).status, 0);
  fs.writeFileSync(keep, 'mine');
  for (const [link, destination, suffix] of [
    ['alias', target, ''], ['parent', dir, 'skill'], ['dangling', target + '-missing', ''],
  ]) {
    fs.symlinkSync(destination, path.join(dir, link), 'junction');
    assert.equal(runInstall(dir, ['--target', path.join(link, suffix), '--update']).status, 1);
    assert.equal(fs.readFileSync(keep, 'utf8'), 'mine');
  }
  const lockDir = path.join(dir, '.skill.install-lock');
  fs.mkdirSync(lockDir);
  const locked = runInstall(dir, [...args, '--update']);
  assert.equal(locked.status, 1);
  assert.match(locked.stderr, /Installer lock already exists/);
  assert.match(locked.stderr, /\.fizzjs-\*\/previous/);
  assert.match(locked.stderr, /remove the stale lock directory/);
  assert.equal(fs.existsSync(lockDir), true);
  fs.rmdirSync(lockDir);
  const marker = path.join(target, '.fizzjs-owner');
  fs.renameSync(marker, marker + '.old');
  fs.symlinkSync(marker + '.old', marker);
  reject();
});

test('fresh install with --update reports Installed and subsequent --update reports Updated', (t) => {
  const { dir, args } = fixture(t);
  const fresh = runInstall(dir, [...args, '--update']);
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.match(fresh.stdout, /^Installed FizzJS skill /m);
  assert.doesNotMatch(fresh.stdout, /^Updated FizzJS skill /m);

  const second = runInstall(dir, [...args, '--update']);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /^Updated FizzJS skill /m);
});

test('updates retain local edits in a recoverable copy across retries', (t) => {
  const { dir, target, args } = fixture(t);
  assert.equal(runInstall(dir, args).status, 0);
  fs.writeFileSync(path.join(target, 'references/platform.md'), 'my changes');
  fs.writeFileSync(path.join(target, 'local.txt'), 'mine');
  const result = runInstall(dir, [...args, '--update']);
  assert.equal(result.status, 0, result.stderr);
  const backup = result.stdout.match(/Previous skill saved at (.+)/)[1];
  assert.equal(runInstall(dir, [...args, '--update']).status, 0);
  assert.equal(fs.readFileSync(path.join(backup, 'local.txt'), 'utf8'), 'mine');
  assert.equal(fs.readFileSync(path.join(backup, 'references/platform.md'), 'utf8'), 'my changes');
  assert.equal(runInstall(dir, [...args, '--check']).status, 0);
});

test('staging and activation failures preserve the complete previous installation', (t) => {
  const { dir, target, args } = fixture(t);
  const preload = path.join(dir, 'fault.cjs');
  fs.writeFileSync(preload, `
    const fs = require('node:fs');
    const { cpSync, renameSync } = fs;
    const fault = process.env.INSTALL_FAULT;
    fs.cpSync = (from, to, options) => {
      if (fault === 'copy') throw new Error('copy fault');
      cpSync(from, to, options);
      if (fault === 'corrupt') fs.writeFileSync(to + '/references/platform.md', 'corrupt');
    };
    let moves = 0;
    fs.renameSync = (from, to) => {
      moves++;
      if (moves === 2 || (moves === 3 && fault === 'rollback')) throw new Error('move fault');
      renameSync(from, to);
    };
    require('node:module').syncBuiltinESMExports();
  `);
  assert.equal(runInstall(dir, args).status, 0);
  fs.writeFileSync(path.join(target, 'local.txt'), 'keep me');
  const original = path.join(dir, 'original');
  fs.cpSync(target, original, { recursive: true });
  const compare = (a, b) => {
    assert.deepEqual(fs.readdirSync(a), fs.readdirSync(b));
    for (const name of fs.readdirSync(a)) {
      const left = path.join(a, name);
      const right = path.join(b, name);
      if (fs.statSync(left).isDirectory()) compare(left, right);
      else assert.deepEqual(fs.readFileSync(left), fs.readFileSync(right));
    }
  };
  for (const [fault, expected] of [
    ['copy', /copy fault/], ['corrupt', /Invalid skill copy/],
    ['switch', /move fault/], ['rollback', /Restore the previous skill from (.+)/],
  ]) {
    const result = spawnSync(process.execPath, ['--require', preload, installer, ...args, '--update'], {
      cwd: dir, encoding: 'utf8', env: { ...process.env, INSTALL_FAULT: fault },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, expected);
    const recovered = fault === 'rollback' ? result.stderr.match(/AggregateError: Restore the previous skill from (.+)/)[1] : target;
    compare(original, recovered);
    assert.equal(fs.existsSync(path.join(dir, '.skill.install-lock')), false);
  }
});
