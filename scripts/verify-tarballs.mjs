// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Packs fizzjs and all workspace packages into tarballs, installs them into an isolated
// external consumer directory outside the repo, and verifies ESM exports, class identity,
// and runtime behavior without relying on local symlinks or npm registry fetches.

import { execFileSync, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkCharacterConsumer } from './consumer-character.mjs';
import { checkAdaptation } from './consumer-game.mjs';
import { checkResources } from './agent-resources.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function resolveNpm() {
  const realNodeDir = path.dirname(fs.realpathSync(process.execPath));
  const execNodeDir = path.dirname(process.execPath);
  const env = {
    ...process.env,
    PATH: [realNodeDir, execNodeDir, process.env.PATH || ''].filter(Boolean).join(path.delimiter),
  };
  const candidates = [
    process.env.NPM_BIN,
    path.join(realNodeDir, 'npm'),
    path.join(execNodeDir, 'npm'),
    'npm',
  ].filter(Boolean);
  for (const bin of candidates) {
    try {
      execFileSync(bin, ['--version'], { stdio: 'ignore', env });
      return { bin, env };
    } catch {
      // try next
    }
  }
  throw new Error('Could not locate npm executable.');
}

const { bin: npmBin, env: npmEnv } = resolveNpm();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fizzjs-pack-verify-'));
const tarDir = path.join(tmpDir, 'tarballs');
const consumerDir = path.join(tmpDir, 'consumer');
fs.mkdirSync(tarDir, { recursive: true });
fs.mkdirSync(path.join(consumerDir, 'node_modules'), { recursive: true });

try {
  const pkgDirs = [
    ROOT,
    path.join(ROOT, 'packages/motion'),
    path.join(ROOT, 'packages/effects'),
    path.join(ROOT, 'packages/rig'),
    path.join(ROOT, 'packages/host-minigame'),
  ];

  const tarballs = [];
  for (const dir of pkgDirs) {
    const out = execFileSync(npmBin, ['pack', '--pack-destination', tarDir], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...npmEnv, npm_config_cache: path.join(tmpDir, 'npm-cache') },
    }).trim().split('\n').pop().trim();
    const tgzPath = path.join(tarDir, out);
    tarballs.push(tgzPath);
  }

  fs.writeFileSync(
    path.join(consumerDir, 'package.json'),
    JSON.stringify({ name: 'fizzjs-consumer-verify', private: true, type: 'module' }, null, 2),
  );

  // Use an empty cache so registry copies cannot mask missing files or incompatible peers.
  execFileSync(npmBin, [
    'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
    '--strict-peer-deps', '--no-legacy-peer-deps', ...tarballs,
  ], {
    cwd: consumerDir,
    env: { ...npmEnv, npm_config_cache: path.join(tmpDir, 'consumer-cache') },
    stdio: 'inherit',
  });
  const installed = path.join(consumerDir, 'node_modules/fizzjs');
  checkResources(installed);
  execFileSync(process.execPath, [path.join(installed, 'skills/fizzjs/assets/tap-game/verify.mjs')], {
    cwd: consumerDir,
    stdio: 'inherit',
  });
  execFileSync(process.execPath, [path.join(installed, 'skills/fizzjs/scripts/check-games.mjs')], {
    cwd: consumerDir,
    stdio: 'inherit',
  });
  fs.copyFileSync(path.join(ROOT, 'tests/consumer.mts'), path.join(consumerDir, 'consumer.mts'));
  const tsc = process.env.TSC || path.join(ROOT, 'node_modules/typescript/bin/tsc');
  execFileSync(process.execPath, [
    tsc, 'consumer.mts', '--noEmit', '--strict', '--noUncheckedSideEffectImports', '--noImplicitOverride', '--verbatimModuleSyntax',
    '--module', 'nodenext', '--moduleResolution', 'nodenext', '--target', 'es2022',
  ], { cwd: consumerDir, stdio: 'inherit' });

  const verifyScript = `
import assert from 'node:assert/strict';
import * as rootEntry from 'fizzjs';
import { createApp } from 'fizzjs/core';
import { Node2D, Scene2D, Rect2D, Button2D, ProgressBar2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createInput } from 'fizzjs/input';
import { VirtualJoystick2D, DPad2D } from 'fizzjs/input/2d';
import { createStorage } from 'fizzjs/storage';
import { makeDraggable } from 'fizzjs/dnd';
import { resolveCircleCollision } from 'fizzjs/physics';
import { createAudioSynth } from 'fizzjs/audio-synth';
import { createI18n } from 'fizzjs/i18n';
import { Badge2D } from 'fizzjs/ui';
import { GridBoard } from 'fizzjs/grid';
import { createStateMachine } from 'fizzjs/fsm';
import { createWebHost } from 'fizzjs/host/web';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createSpringManager, Paperdoll2D } from '@tinyfizz/fizzjs-motion';
import { createHitStop, Trail2D, ScreenFX2D } from '@tinyfizz/fizzjs-effects';
import { Bone2D, Rig2D, SpringFollow, LookAt2D, BlinkController, PosePlayer } from '@tinyfizz/fizzjs-rig';
import { createMinigameHost } from '@tinyfizz/fizzjs-host-minigame';
import { createDouyinStationHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';

assert.equal(typeof rootEntry.createApp, 'function');
assert.equal(typeof createInput, 'function');
assert.equal(typeof createStorage, 'function');
assert.equal(typeof makeDraggable, 'function');
assert.equal(typeof resolveCircleCollision, 'function');
assert.equal(typeof createAudioSynth, 'function');
assert.equal(typeof createI18n, 'function');
assert.equal(typeof createWebHost, 'function');
assert.equal(typeof createStateMachine, 'function');
assert.equal(typeof createMinigameHost, 'function');
assert.equal(typeof createDouyinStationHost, 'function');
assert.ok(new GridBoard({ rows: 3, cols: 3 }));
assert.ok(new Badge2D({ text: 'ok' }) instanceof Node2D);
assert.ok(new Button2D({ text: 'ok' }) instanceof Node2D);
assert.ok(new ProgressBar2D() instanceof Node2D);
assert.ok(new VirtualJoystick2D() instanceof Node2D);
assert.ok(new DPad2D() instanceof Node2D);

// Verify shared Node2D class identity across root package and official extensions
const trail = new Trail2D();
const fx = new ScreenFX2D();
const doll = new Paperdoll2D({ slots: ['body', 'hat'] });
const rig = new Rig2D({ bones: [{ name: 'head', y: -50 }] });
assert.ok(trail instanceof Node2D, 'Trail2D must share Node2D identity');
assert.ok(fx instanceof Node2D, 'ScreenFX2D must share Node2D identity');
assert.ok(doll instanceof Node2D, 'Paperdoll2D must share Node2D identity');
assert.ok(rig instanceof Node2D, 'Rig2D must share Node2D identity');
assert.ok(rig.getBone('head') instanceof Bone2D, 'Bone2D must share Bone2D identity');
rig.use(new SpringFollow(rig.getBone('head')));
rig.use(new LookAt2D(rig.getBone('head')));
rig.use(new BlinkController({ eyeNode: rig.getBone('head') }));
rig.use(new PosePlayer(rig));

// End-to-end runtime verification
const host = createHeadlessHost({ width: 390, height: 844, dpr: 1 });
const app = createApp({ host });
const scene = new Scene2D();
const juice = createJuice(scene);
assert.ok(juice);
const hitStop = app.track(createHitStop(app));
const springs = scene.track(createSpringManager());
const hat = new Rect2D({ width: 20, height: 20 });
doll.setSlot('hat', hat);
scene.add(trail, doll);
scene.hud.add(fx);
app.mount(scene);

hitStop.trigger(40, 0);
assert.equal(app.timeScale, 0);
app.step(50);
assert.equal(app.timeScale, 1, 'HitStop must auto-recover on packaged core');

springs.to(hat, { x: 50 }, { mass: 0.1, stiffness: 240, damping: 18 });
for (let i = 0; i < 80; i++) springs.update(16);
assert.equal(hat.x, 50);

app.destroy();
assert.equal(hat.destroyed, true);
console.log('Tarball verification passed across all ${tarballs.length} packages.');
`;

  const entryPath = path.join(consumerDir, 'verify.mjs');
  fs.writeFileSync(entryPath, verifyScript);
  execFileSync(process.execPath, [entryPath], { cwd: consumerDir, stdio: 'inherit' });

  // Install a detached skill after verifying the runtime packages without dev tools.
  const run = (args, status = 0) => {
    const result = spawnSync(process.execPath, args, { cwd: consumerDir, encoding: 'utf8' });
    assert.equal(result.status, status, result.stderr + result.stdout);
    return result.stdout || result.stderr;
  };
  const installer = path.join(installed, 'skills/fizzjs/scripts/install.mjs');
  run([installer]);
  run([installer], 1);
  const portable = '.agents/skills/fizzjs';
  const script = (name) => `${portable}/scripts/${name}.mjs`;
  // Hide the original skill and root schemas so parent-relative lookups cannot pass.
  fs.renameSync(path.join(installed, 'skills'), path.join(tmpDir, 'original-skills'));
  fs.renameSync(path.join(installed, 'schemas'), path.join(tmpDir, 'original-schemas'));
  for (const tool of ['ajv', 'typescript', '@types', 'undici-types']) {
    fs.symlinkSync(path.join(ROOT, 'node_modules', tool), path.join(consumerDir, 'node_modules', tool), 'junction');
  }
  for (const [kind, asset] of [['manifest', 'character'], ['clip', 'nod']]) {
    const report = run([script('validate-rig'), kind, `${portable}/assets/${asset}.json`, '--json']);
    assert.equal(JSON.parse(report).ok, true);
  }
  const character = JSON.parse(run([script('check-character'), '--json']));
  assert.ok(character.ok && character.assets === 9 && character.switches === 1000);
  assert.equal(character.scope, 'sample');
  const custom = path.join(consumerDir, 'custom hero');
  fs.cpSync(path.join(consumerDir, portable, 'assets/character-slots'), custom, { recursive: true });
  const config = path.join(custom, 'character-art.json');
  const art = JSON.parse(fs.readFileSync(config, 'utf8'));
  art.id = 'consumer';
  art.joints.mouth[1] += 4;
  art.parts.eyes.file = 'consumer-eyes.png';
  fs.renameSync(path.join(custom, 'eyes.png'), path.join(custom, art.parts.eyes.file));
  fs.writeFileSync(config, JSON.stringify(art));
  run([path.join(custom, 'sync-art.mjs')]);
  const command = [script('check-character'), '--entry', 'custom hero/scene.mjs', '--json'];
  const project = JSON.parse(run(command));
  assert.equal(project.scope, 'project');
  assert.equal(project.id, 'consumer');
  assert.equal(project.resources.eyes, fs.realpathSync(path.join(custom, art.parts.eyes.file)));
  await checkCharacterConsumer(consumerDir, run, process.argv.includes('--browser'));
  fs.renameSync(project.resources.eyes, path.join(custom, 'hidden.png'));
  const failure = JSON.parse(run(command, 1));
  assert.equal(failure.ok, false);
  assert.match(failure.issues[0].message, /consumer-eyes/);
  console.log('Verified custom character and rejected missing project art.');
  console.log('Detached skill verified the character assets and 1,000 live switches.');
  await checkAdaptation(consumerDir, portable, run, process.argv.includes('--browser'));
  const scene = `${portable}/assets/templates/idle.mjs`;
  assert.equal(JSON.parse(run([script('check-api'), scene, script('acceptance'), `${portable}/assets/tap-game/verify.mjs`, '--json'])).ok, true);
  const report = JSON.parse(run([script('check-games'), '--json']));
  assert.ok(report.ok && report.results.length === 60);
  assert.equal(JSON.parse(run([script('check-games'), 'missing', '--json'], 1)).ok, false);
  console.log('Standalone skill passed all games, CLI diagnostics and isolated schema checks.');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
