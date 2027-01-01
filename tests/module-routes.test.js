// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extensionCatalog } from '../scripts/workspaces.mjs';

const manifest = (file) => JSON.parse(fs.readFileSync(file));
const { version: sdkVersion } = manifest('package.json');
const { version: rigVersion, peerDependencies } = manifest('packages/rig/package.json');
const { version: hostVersion } = manifest('packages/host-minigame/package.json');
const planner = path.resolve('skills/fizzjs/scripts/select-modules.mjs');
function select(...args) {
  return JSON.parse(execFileSync(process.execPath, [planner, ...args]));
}

function project(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-plan-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  function install(name, manifest) {
    const dir = path.join(cwd, 'node_modules', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, ...manifest }));
    fs.writeFileSync(path.join(dir, 'index.js'), "throw Error('Do not execute providers');");
  }
  function plan(evidence, ...args) {
    fs.writeFileSync(path.join(cwd, 'probe.json'), JSON.stringify(evidence));
    return JSON.parse(execFileSync(process.execPath, [planner, ...args, '--evidence=probe.json'], { cwd }));
  }
  return { cwd, install, plan };
}

test('only exact entry and host pairs can satisfy the target', () => {
  assert.equal(select('wx', 'douyin-station').status, 'blocked');
  const station = select('douyin-station', 'minigame-host');
  assert.equal(station.plan[0].entry, '@tinyfizz/fizzjs-host-minigame/douyin-station');
  assert.equal(station.needsReview, true);
  assert.equal(select('ttminis', 'minigame-host').plan[0].entry, '@tinyfizz/fizzjs-host-minigame');
  for (const target of [['unknown', 'clock'], ['tt', 'keyboard', 'gamepad'], ['web', 'external-renderer'],
    ['web', 'web-3d', '--provided=webgl-renderer'], ['web', 'unknown']]) {
    assert.equal(select(...target).needsReview, true, target.join(' '));
  }
  const conflict = select('web', 'web-3d', 'vector-editor', '--provided=vector-renderer', '--provided=webgl-renderer');
  assert.equal(conflict.status, 'blocked');
  assert.deepEqual(conflict.imports, []);
  const keep = select('web', 'platformer', '--engine=kaplay');
  assert.equal(keep.status, 'keep-engine');
  assert.deepEqual(keep.imports, []);
});

test('the headless control verifies one entry per import and uses bounded installed peers', () => {
  const result = select('headless', 'animated-character');
  assert.equal(result.status, 'verified', JSON.stringify(result));
  assert.deepEqual(result.imports, ['fizzjs/2d', '@tinyfizz/fizzjs-rig', 'fizzjs/host/headless']);
  assert.equal(result.needsReview, false);
});

test('planner verifies installed versions, exact exports, peer bounds and host evidence without executing code', (t) => {
  const { install, plan } = project(t);
  const probe = { host: 'web', features: ['canvas2d', 'pointer'] };
  const target = (...args) => plan(probe, 'web', ...args);
  assert.equal(target('animated-character').status, 'review');
  const sdk = { version: sdkVersion, exports: { './2d': './index.js', './host/web': './index.js' } };
  install('fizzjs', sdk);
  const rig = { version: rigVersion, peerDependencies, exports: { '.': './index.js' } };
  install('@tinyfizz/fizzjs-rig', rig);
  assert.equal(target('animated-character').status, 'verified');
  assert.equal(plan(probe, 'wx', 'scene').status, 'blocked');
  assert.equal(target('keyboard').needsReview, true);
  assert.equal(target('animated-character', '--provided=pose-playback').needsReview, true);
  install('@tinyfizz/fizzjs-rig', { ...rig, exports: { '.': './missing.js' } });
  assert.equal(target('animated-character').status, 'blocked');
  install('@tinyfizz/fizzjs-rig', { ...rig, peerDependencies: { fizzjs: '>=0.8.0 <0.9.0' } });
  assert.equal(target('animated-character').status, 'blocked');
  install('@tinyfizz/fizzjs-rig', rig);
  install('fizzjs', { ...sdk, version: '999.0.0' });
  assert.equal(target('animated-character').status, 'blocked');
  install('fizzjs', sdk);
  install('@tinyfizz/fizzjs-rig/node_modules/fizzjs', sdk);
  assert.equal(target('animated-character').status, 'blocked');
});

test('external renderers need compatible installed code and concrete surface ownership', (t) => {
  const { install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './core': './index.js', './host/web': './index.js' } });
  install('three', { version: '0.188.0', exports: { '.': { import: './index.js' } } });
  const renderer = { capability: 'webgl-renderer', entry: 'three', version: '0.188.0', owns: ['world-surface'] };
  const probe = { host: 'web', features: ['webgl2'], providers: [renderer] };
  const target = () => plan(probe, 'web', 'web-3d');
  assert.equal(target().status, 'verified');
  assert.equal(target().imports.includes('fizzjs/2d'), false);
  assert.equal(plan(probe, 'web', 'web-3d', 'scene').status, 'blocked');
  probe.features = [];
  assert.equal(target().status, 'review');
  renderer.version = '0.187.0';
  assert.equal(target().status, 'blocked');
});

test('a probe may name a local implementation but cannot force a known incompatible adapter', (t) => {
  const { cwd, install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js' } });
  const provider = { capability: 'paperdoll', entry: './layers.js', owns: ['layers'] };
  const probe = { host: 'web', features: [], providers: [provider] };
  assert.equal(plan(probe, 'web', 'paperdoll').status, 'blocked');
  fs.writeFileSync(path.join(cwd, 'layers.js'), "throw Error('Never execute providers');");
  const approved = plan(probe, 'web', 'paperdoll', '--provided=paperdoll');
  assert.equal(approved.status, 'verified');
  assert.deepEqual(approved.imports, ['./layers.js', 'fizzjs/host/web']);
  probe.providers.push(provider);
  assert.equal(plan(probe, 'web', 'paperdoll').status, 'blocked');
  const station = '@tinyfizz/fizzjs-host-minigame/douyin-station';
  const wrongHost = { capability: 'minigame-host', entry: station, version: hostVersion, owns: ['host'] };
  assert.equal(plan({ host: 'wx', features: ['minigame-api'], providers: [wrongHost] },
    'wx', 'minigame-host').status, 'blocked');
  assert.equal(plan({ host: 'tt', features: ['keyboard', 'minigame-api'] }, 'tt', 'keyboard').status, 'blocked');
});

test('catalog refuses mismatched entry metadata and duplicate capability routes', (t) => {
  const { cwd } = project(t);
  const dir = path.join(cwd, 'packages', 'fixture');
  fs.mkdirSync(dir, { recursive: true });
  const entry = { hosts: ['headless'], capabilities: ['custom'], phase: 'manual', requires: [], owns: [],
    verification: ['headless'], timeUnit: 'ms', disposal: 'owner' };
  const invalid = (entries) => {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@tinyfizz/fizzjs-fixture',
      exports: { '.': {}, './extra': {} }, fizzjsExtension: { kind: 'native', entries } }));
    assert.throws(() => extensionCatalog(cwd), /metadata/);
  };
  invalid({ '.': entry });
  invalid({ '.': entry, './extra': entry });
  invalid({ '.': entry, './extra': { ...entry, capabilities: ['other'], hosts: ['weeb'] } });
});

test('the Canvas game and simulation agree across frame rates and duplicate commands', async () => {
  const { createGame } = await import('../skills/fizzjs/assets/platform-game/canvas.mjs');
  const { createLaneGame } = await import('../skills/fizzjs/assets/platform-game/game.mjs');
  const { createHeadlessHost } = await import('fizzjs/host/headless');
  const a = createGame(createHeadlessHost());
  const b = createLaneGame(createHeadlessHost());
  for (const lane of [1, 2, 2]) {
    for (const game of [a, b]) {
      game.choose(-1);
      game.choose(lane);
      game.choose(0);
    }
    for (let i = 0; i < 10; i++) a.frame(50);
    for (let i = 0; i < 25; i++) b.frame(20);
    assert.deepEqual(a.state, b.state);
  }
  assert.equal(a.state.score, 2);
  assert.equal(a.state.round, 3);
  a.dispose();
  b.dispose();
});

test('planner reports target-specific project scripts without running them or inventing missing builds', (t) => {
  const { cwd, plan, install } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js' } });
  const run = () => plan({ host: 'web', features: [] }, 'web', 'web-host');
  assert.deepEqual(run().commands, { build: null, verify: null });
  const scripts = { build: 'exit 1', 'build:web': 'exit 1', 'verify:tt': 'exit 1', test: 'exit 1' };
  fs.writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ scripts }));
  assert.deepEqual(run().commands, { build: 'npm run build:web', verify: 'npm run test' });
  assert.equal(plan({ host: 'web', features: [] }, 'web', 'unknown').commands, null);
});

test('template input and official provider requirements are additive', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-probe-'));
  try {
    const file = path.join(cwd, 'features.json');
    const run = (game, features, providers = []) => {
      fs.writeFileSync(file, JSON.stringify({ host: 'web', features, providers }));
      return select('web', game, '--evidence=' + file);
    };
    for (const game of ['match-3', 'animated-character', 'dress-up']) {
      assert.equal(run(game, ['canvas2d']).status, 'review');
      assert.equal(run(game, ['canvas2d', 'pointer']).status, 'verified');
    }
    const scene = { capability: 'scene', version: sdkVersion, entry: 'fizzjs/2d', owns: ['overlay'], requires: ['custom-surface'] };
    const missing = run('scene', ['canvas2d'], [scene]);
    assert.equal(missing.status, 'review');
    assert.deepEqual(missing.imports, []);
    const approved = run('scene', ['canvas2d', 'custom-surface'], [scene]);
    assert.equal(approved.status, 'verified');
    assert.deepEqual(approved.plan[0].owns, ['world-surface', 'overlay']);
    const rig = { capability: 'pose-playback', entry: '@tinyfizz/fizzjs-rig', version: rigVersion, owns: [], requires: ['atlas'] };
    assert.equal(run('animated-character', ['canvas2d', 'pointer'], [rig]).status, 'review');
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

test('provider evidence cannot bypass target, surface or dependency checks', (t) => {
  const { cwd, install, plan } = project(t);
  const sdk = { version: sdkVersion, exports: { './2d': './index.js', './host/web': './index.js', './core': './index.js' } };
  install('fizzjs', sdk);
  fs.writeFileSync(path.join(cwd, 'view.mjs'), "throw Error('Should not execute');");
  const provider = { capability: 'webgl-renderer', entry: './view.mjs', owns: ['alternate-surface'] };
  const probe = { host: 'web', features: ['canvas2d', 'webgl2'], providers: [provider] };
  assert.equal(plan(probe, 'web', 'scene', 'web-3d').status, 'blocked');
  assert.equal(plan(probe, 'web', 'web-3d').status, 'verified');
  const wrong = { ...provider, capability: 'web-host' };
  install('@tinyfizz/fizzjs-host-minigame', { version: hostVersion, exports: { '.': './index.js' },
    peerDependencies });
  const wx = { host: 'wx', features: ['minigame-api'], providers: [wrong] };
  assert.equal(plan(wx, 'wx', 'web-host').status, 'blocked');
  assert.equal(plan({ ...wx, providers: [] }, 'wx', 'minigame-host').status, 'verified');
});

test('local static ESM closure follows re-exports and cycles without executing either project or dependency code', (t) => {
  const { cwd, install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js', './core': './index.js' } });
  const provider = { capability: 'webgl-renderer', entry: './view.mjs', owns: ['world-surface'] };
  const probe = { host: 'web', features: ['webgl2'], providers: [provider] };
  const run = () => plan(probe, 'web', 'web-3d');
  fs.writeFileSync(path.join(cwd, 'view.mjs'), "export * from './layer.js'; throw Error('No evaluation');");
  assert.equal(run().status, 'blocked');
  const layer = path.join(cwd, 'layer.js');
  fs.writeFileSync(layer, "import './view.mjs'; /* import 'fake' */ import /* provider */ 'three';");
  assert.equal(run().status, 'review');
  assert.deepEqual(run().imports, []);
  install('three', { version: '0.188.0', exports: { '.': './index.js' } });
  const result = run();
  assert.equal(result.status, 'verified');
  assert.equal(result.dependencies.three, '0.188.0');
  fs.writeFileSync(layer, "import 'three/no-export';");
  assert.equal(run().status, 'blocked');
  fs.writeFileSync(layer, "export const load = name => import(name);");
  assert.equal(run().status, 'review');
  fs.writeFileSync(layer, "import 'fizzjs/host/headless';");
  assert.equal(run().status, 'blocked');
});

test('dotted peer names resolve and still require installed compatible peers', (t) => {
  const { plan, install } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js' } });
  install('@demo/bridge', { version: '1.0.0', exports: { '.': './index.js' },
    peerDependencies: { 'pixi.js': '>=8.0.0 <9.0.0' } });
  const provider = { entry: '@demo/bridge', version: '1.0.0', capability: 'layers', owns: ['layers'] };
  const run = () => plan({ host: 'web', features: [], providers: [provider] }, 'web', 'layers');
  assert.equal(run().status, 'review');
  install('pixi.js', { version: '8.0.0' });
  assert.equal(run().status, 'verified');
  install('pixi.js', { version: '9.0.0' });
  assert.equal(run().status, 'blocked');
});

test('reported runtime and device evidence stays bound to the measured build and static plan', (t) => {
  const { plan, install, cwd } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js', './core': './index.js' } });
  const probe = { host: 'web', features: [], estimatedGzipBytes: 9000 };
  const run = () => plan(probe, 'web', 'clock');
  const base = run();
  assert.deepEqual(base.verification, { declared: 'passed', dependencies: 'passed',
    build: 'unknown', runtime: 'unknown', device: 'unknown' });
  assert.equal(base.size.estimatedGzipBytes, 9000);
  assert.equal(base.size.measuredGzipBytes, null);
  assert.ok(base.plan.every((item) => item.reason && item.disposal));
  assert.ok(base.unknowns.includes('device'));
  assert.ok(base.alternatives.length > 0);
  probe.checks = { planId: base.planId, artifact: './game.js' };
  const artifact = path.join(cwd, 'game.js');
  assert.equal(run().status, 'blocked');
  fs.writeFileSync(artifact, 'throw Error("Do not evaluate");');
  const built = run();
  assert.equal(built.verification.build, 'measured');
  assert.ok(built.size.measuredGzipBytes > 0);
  const runtime = { artifactId: built.artifactId, environment: 'Chromium', passed: true };
  const device = { ...runtime, environment: 'Test phone' };
  probe.checks.device = device;
  assert.equal(run().status, 'blocked');
  probe.checks.runtime = runtime;
  assert.equal(run().verification.device, 'reported');
  assert.equal(run().verification.runtime, 'reported');
  probe.checks.runtime.passed = false;
  assert.equal(run().status, 'blocked');
  probe.checks.runtime.passed = true;
  fs.writeFileSync(artifact, 'export const v = 2;');
  assert.equal(run().status, 'review');
  probe.features.push('pointer');
  const stale = run();
  assert.equal(stale.status, 'review');
  assert.deepEqual(stale.imports, []);
  assert.equal(stale.commands, null);
  assert.equal(stale.verification.build, 'stale');
});

test('a host replacement still requires the target API and an explicit local graph cannot import the wrong host', (t) => {
  const { cwd, plan, install } = project(t);
  const provider = { capability: 'minigame-host', entry: './adapter.mjs', owns: ['custom-input'] };
  const probe = { host: 'wx', features: [], providers: [provider] };
  const run = () => plan(probe, 'wx', 'minigame-host');
  fs.writeFileSync(path.join(cwd, 'adapter.mjs'), 'export function createHost() {}');
  assert.equal(run().status, 'review');
  probe.features.push('minigame-api');
  const approved = run();
  assert.equal(approved.status, 'verified');
  assert.deepEqual(approved.plan[0].owns, ['host', 'custom-input']);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js' } });
  fs.writeFileSync(path.join(cwd, 'adapter.mjs'), "import 'fizzjs/host/web';");
  assert.equal(run().status, 'blocked');
});

test('unsupported capability names produce structured diagnostics even when named like object members', () => {
  const result = select('headless', 'constructor');
  assert.equal(result.status, 'review');
  assert.deepEqual(result.imports, []);
});

test('checking a local view invalidates reported build evidence after a nested module changes', (t) => {
  const { cwd, install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './core': './index.js', './host/web': './index.js' } });
  const provider = { capability: 'webgl-renderer', entry: './view.mjs', owns: ['world-surface'] };
  const probe = { host: 'web', features: ['webgl2'], providers: [provider] };
  const run = () => plan(probe, 'web', 'web-3d');
  fs.writeFileSync(path.join(cwd, 'view.mjs'), "import './logic.mjs';");
  fs.writeFileSync(path.join(cwd, 'logic.mjs'), 'export const logic = 1;');
  fs.writeFileSync(path.join(cwd, 'dist.js'), 'throw Error("Do not evaluate");');
  probe.checks = { planId: run().planId, artifact: './dist.js' };
  assert.equal(run().verification.build, 'measured');
  fs.writeFileSync(path.join(cwd, 'logic.mjs'), 'export const logic = 2;');
  assert.equal(run().verification.build, 'stale');
});

test('official visual features need a render surface even without a template', (t) => {
  const { install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js' } });
  const probe = { host: 'web', features: [] };
  const visual = ['skeletal-animation', 'paperdoll', 'frame-animation', 'trails', 'particles', 'shockwave'];
  for (const name of ['motion', 'effects', 'rig']) {
    const pkg = JSON.parse(fs.readFileSync('packages/' + name + '/package.json'));
    install(pkg.name, { version: pkg.version, peerDependencies: pkg.peerDependencies, exports: { '.': './index.js' } });
  }
  const missing = plan(probe, 'web', ...visual);
  assert.equal(missing.status, 'review');
  assert.deepEqual(missing.imports, []);
  for (const key of visual) assert.ok(missing.plan.find((item) => item.capability === key).requires.includes('canvas2d'));
  assert.equal(plan(probe, 'web', 'hit-stop', 'springs', 'pose-playback').status, 'verified');
  probe.features.push('canvas2d');
  assert.equal(plan(probe, 'web', ...visual).status, 'verified');
});

test('local providers cannot verify a different SDK resolved from a nested importer', (t) => {
  const { cwd, install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: {
    './core': './index.js', './host/web': './index.js', './extensions': './index.js',
  } });
  const provider = { capability: 'webgl-renderer', entry: './view.mjs', owns: ['world-surface'] };
  const run = () => plan({ host: 'web', features: ['webgl2'], providers: [provider] }, 'web', 'web-3d');
  fs.mkdirSync(path.join(cwd, 'src'));
  fs.writeFileSync(path.join(cwd, 'view.mjs'), "import 'fizzjs/extensions'; import './src/addon.mjs';");
  fs.writeFileSync(path.join(cwd, 'src/addon.mjs'), "import 'fizzjs/extensions';");
  const original = run();
  assert.equal(original.status, 'verified');
  const nested = path.join(cwd, 'src/node_modules/fizzjs');
  fs.mkdirSync(nested, { recursive: true });
  fs.writeFileSync(path.join(nested, 'package.json'), JSON.stringify({ name: 'fizzjs', version: '0.8.0', exports: {} }));
  const changed = run();
  assert.equal(changed.status, 'blocked');
  assert.notEqual(changed.planId, original.planId);
  assert.deepEqual(changed.imports, []);
  assert.match(JSON.stringify(changed.reasons), /addon.mjs/);
});

test('a direct package entry change invalidates existing build evidence at the same version', (t) => {
  const { plan, install, cwd } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js', './core': './index.js' } });
  const probe = { host: 'web', features: [] };
  const run = () => plan(probe, 'web', 'clock');
  probe.checks = { planId: run().planId, artifact: './game.js' };
  fs.writeFileSync(path.join(cwd, 'game.js'), 'export const v = 1;');
  assert.equal(run().verification.build, 'measured');
  fs.writeFileSync(path.join(cwd, 'node_modules/fizzjs/index.js'), 'export const v = 2;');
  const updated = run();
  assert.notEqual(updated.planId, probe.checks.planId);
  assert.equal(updated.status, 'review');
});

test('the planner checks the actual ESM entry conditions and its nearest peer', (t) => {
  const { cwd, install, plan } = project(t);
  const sdk = { version: sdkVersion, exports: { './2d': './index.js', './host/web': './index.js' } };
  install('fizzjs', sdk);
  const run = () => plan({ host: 'web', features: ['canvas2d', 'pointer'] }, 'web', 'animated-character');
  const name = '@tinyfizz/fizzjs-rig';
  const rig = (target) => install(name, { version: rigVersion, peerDependencies, exports: { '.': target } });
  rig({ import: null, default: './index.js' });
  assert.equal(run().status, 'blocked');
  rig({ default: './missing.js', import: './index.js' });
  assert.equal(run().status, 'blocked');
  rig('./src/index.js');
  const src = path.join(cwd, 'node_modules', name, 'src');
  fs.mkdirSync(src);
  fs.writeFileSync(path.join(src, 'index.js'), "import 'fizzjs/2d';");
  assert.equal(run().status, 'verified');
  install(name + '/src/node_modules/fizzjs', sdk);
  assert.equal(run().status, 'blocked');
});

test('JSDoc type imports do not require runtime review but dynamic imports do', (t) => {
  const { cwd, install, plan } = project(t);
  install('fizzjs', { version: sdkVersion, exports: { './host/web': './index.js' } });
  const provider = { capability: 'paperdoll', entry: './layers.js', owns: ['layers'] };
  const run = () => plan({ host: 'web', features: [], providers: [provider] }, 'web', 'paperdoll');
  const file = path.join(cwd, 'layers.js');
  fs.writeFileSync(file, "/** @param {import('fizzjs/core').FizzApp} app */\nexport function setup(app) {}");
  assert.equal(run().status, 'verified');
  fs.appendFileSync(file, "\nimport('other');");
  assert.equal(run().status, 'review');
});

test('xiaohongshu target, all ten template routes, and suggestedImports behave consistently', (t) => {
  const xhsReview = select('xiaohongshu', 'tap-game');
  assert.equal(xhsReview.status, 'review');
  assert.deepEqual(xhsReview.imports, []);
  assert.deepEqual(xhsReview.suggestedImports, [
    'fizzjs/2d', 'fizzjs/juice', 'fizzjs/i18n', '@tinyfizz/fizzjs-host-minigame/xiaohongshu',
  ]);
  assert.equal(xhsReview.plan.at(-1).entry, '@tinyfizz/fizzjs-host-minigame/xiaohongshu');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-xhs-probe-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const probe = path.join(dir, 'probe.json');
  fs.writeFileSync(probe, JSON.stringify({ host: 'xiaohongshu', features: ['canvas2d', 'pointer', 'web-canvas'] }));
  const xhsVerified = select('xiaohongshu', 'tap-game', '--evidence=' + probe);
  assert.equal(xhsVerified.status, 'verified', JSON.stringify(xhsVerified));
  assert.deepEqual(xhsVerified.imports, xhsReview.suggestedImports);
  assert.deepEqual(xhsVerified.suggestedImports, xhsVerified.imports);

  for (const blocked of [
    ['xiaohongshu', 'web-host'],
    ['xiaohongshu', 'minigame-host'],
    ['xiaohongshu', 'douyin-station'],
    ['wx', 'xiaohongshu-minitool'],
  ]) {
    const res = select(...blocked);
    assert.equal(res.status, 'blocked', blocked.join(' '));
    assert.deepEqual(res.imports, []);
    assert.deepEqual(res.suggestedImports, []);
  }

  const keep = select('web', 'merge', '--engine=kaplay');
  assert.equal(keep.status, 'keep-engine');
  assert.deepEqual(keep.imports, []);
  assert.deepEqual(keep.suggestedImports, []);

  const webMerge = select('web', 'merge');
  assert.equal(webMerge.status, 'review');
  assert.deepEqual(webMerge.imports, []);
  assert.deepEqual(webMerge.suggestedImports, ['fizzjs/2d', 'fizzjs/dnd', 'fizzjs/i18n', 'fizzjs/host/web']);

  const templates = ['tap-game', 'match-3', 'merge', 'idle', 'runner', 'virtual-pet', 'dress-up', 'cards', 'interest-card', 'character'];
  for (const id of templates) {
    const res = select('web', id);
    assert.equal(res.status, 'review', id);
    assert.deepEqual(res.imports, [], id);
    assert.ok(res.suggestedImports.includes('fizzjs/2d'), `${id} should suggest fizzjs/2d`);
    assert.ok(res.suggestedImports.includes('fizzjs/host/web'), `${id} should suggest fizzjs/host/web`);
    assert.ok(res.suggestedImports.includes('fizzjs/i18n'), id);
    if (id === 'runner') assert.ok(res.suggestedImports.includes('fizzjs/input'));
    if (id !== 'idle') {
      const headless = select('headless', id);
      assert.equal(headless.status, 'verified', `${id} headless`);
      assert.deepEqual(headless.suggestedImports, headless.imports, `${id} headless suggestedImports`);
    }
  }
});
