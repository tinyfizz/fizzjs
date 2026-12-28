// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('Built showcase resolves every import map entry inside the deployed demo', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-site-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tmp, 'scripts'));
  fs.copyFileSync(path.join(root, 'scripts/build-site.mjs'), path.join(tmp, 'scripts/build-site.mjs'));
  fs.copyFileSync(path.join(root, 'package.json'), path.join(tmp, 'package.json'));
  for (const name of ['assets', 'docs', 'examples', 'src', 'packages']) {
    fs.symlinkSync(path.join(root, name), path.join(tmp, name), 'junction');
  }
  execFileSync(process.execPath, ['scripts/build-site.mjs'], { cwd: tmp });
  const demo = path.join(tmp, 'dist/site/demo');
  const html = fs.readFileSync(path.join(demo, 'index.html'), 'utf8');
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
  assert.ok(imports['@tinyfizz/fizzjs-rig']);
  for (const [name, specifier] of Object.entries(imports)) {
    const file = path.resolve(demo, specifier);
    assert.ok(file.startsWith(demo + path.sep), name);
    assert.ok(fs.statSync(file).isFile(), name);
  }
});

test('Rig package and controllers are discoverable in both guides and both locales', () => {
  for (const file of ['REFERENCE.md', 'skills/fizzjs/SKILL.md', 'docs/en/architecture.md', 'docs/zh-CN/architecture.md']) {
    const guide = fs.readFileSync(path.join(root, file), 'utf8');
    for (const name of ['@tinyfizz/fizzjs-rig', 'createRigFromManifest', 'Rig2D', 'PosePlayer', 'SpringFollow', 'LookAt2D', 'BlinkController']) {
      assert.ok(guide.includes(name), `${file} is missing ${name}`);
    }
  }
});
