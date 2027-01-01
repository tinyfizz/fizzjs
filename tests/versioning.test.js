// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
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

test('bridge generation rejects empty and noncanonical ranges before writing files', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-peer-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'bridge');
  for (const range of ['>=2.0.0 <1.0.0', '>=1.0.0 <1.0.0', '>=01.0.0 <2.0.0', '>=1.0.0 <9007199254740992.0.0']) {
    const result = spawnSync(process.execPath, ['skills/fizzjs/scripts/create-extension.mjs',
      'bridge', 'example-world', dir, 'world', range], { encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /bounded range/);
    assert.ok(!fs.existsSync(dir));
  }
});

test('prerelease candidates include only the exact SDK preview and restore peer files on failure', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-preview-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const catalog = 'skills/fizzjs/assets/extensions.json';
  const rig = 'packages/rig/package.json';
  const preview = '0.9.1-beta.1';
  const stable = '>=0.9.0 <0.10.0';
  const files = {
    'package.json': { version: '0.9.0' },
    'package-lock.json': { packages: { 'packages/rig': { peerDependencies: { fizzjs: stable } } } },
    [rig]: { ...JSON.parse(fs.readFileSync(rig)), peerDependencies: { fizzjs: stable } },
    [catalog]: {},
  };
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file)));
  for (const [name, value] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), JSON.stringify(value));
  }
  const docs = {
    'README.md': 'Version-v0.9.0-blue.svg" alt="Version: v0.9.0"',
    'docs/en/index.md': 'FizzJS `v0.9.0` · Rig `v0.2.0`',
    'packages/rig/README.md': 'Requires `fizzjs ' + stable + '`.',
  };
  const source = (name) => fs.readFileSync(path.join(root, name), 'utf8');
  for (const [name, value] of Object.entries(docs)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), value);
  }
  let fail = true;
  const execute = (_, args) => {
    if (args[0] === 'version') {
      fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version: preview }));
      return;
    }
    const expected = stable + ' || ' + preview;
    assert.equal(source('README.md'), docs['README.md'].replaceAll('0.9.0', preview));
    assert.equal(source('docs/en/index.md'), 'FizzJS `v' + preview + '` · Rig `v0.2.0`');
    assert.equal(source('packages/rig/README.md'), 'Requires `fizzjs ' + expected + '`.');
    assert.equal(read(rig).peerDependencies.fizzjs, expected);
    assert.equal(read('package-lock.json').packages['packages/rig'].peerDependencies.fizzjs, expected);
    assert.equal(read(catalog).packages[0].peers.fizzjs, expected);
    if (fail) throw Error('abort preview');
  };
  const commands = [];
  const dryRun = (version) => prepareCandidate(root, version, (cmd, args) => commands.push([cmd, ...args]), { dryRun: true });
  assert.throws(() => dryRun('0.10.0'), /compatibility lines/);
  assert.ok(dryRun(preview).includes(rig));
  assert.deepEqual(commands, [['npm', 'run', 'verify']]);
  for (const [name, value] of Object.entries(files)) assert.deepEqual(read(name), value);
  assert.throws(() => prepareCandidate(root, preview, execute), /abort preview/);
  for (const [name, value] of Object.entries(files)) assert.deepEqual(read(name), value);
  for (const [name, value] of Object.entries(docs)) assert.equal(source(name), value);
  fail = false;
  assert.ok(prepareCandidate(root, preview, execute).includes(rig));
});

test('candidate validation rejects noncanonical versions before invoking any command', () => {
  for (const version of ['0.9.01', '0.9.2-beta..x', '0.9.2-beta.01', '0.9.1-']) {
    assert.throws(() => prepareCandidate(process.cwd(), version, assert.fail, { dryRun: true }), /Invalid.*version/);
  }
});
