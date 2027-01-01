// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sdkBounds, sdkPeerRange } from '../skills/fizzjs/scripts/package-spec.mjs';
import { extensionCatalog } from './workspaces.mjs';
import { verifyBridge } from './bridge-consumers.mjs';
import { buildBridge } from './bridge-build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sdkVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).version;
const { min, max, previous } = sdkBounds(sdkVersion);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-matrix-'));
const node = process.execPath;
const tools = path.join(root, 'node_modules');
const env = { ...process.env, npm_config_cache: path.join(tmp, 'cache'), npm_config_offline: 'true' };
const run = (bin, args, cwd = root) => execFileSync(bin, args, { cwd, encoding: 'utf8', env });
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data));
const mkdir = (dir) => { fs.mkdirSync(dir, { recursive: true }); return dir; };

function compatibility() {
  // Exercise npm's prerelease matching rather than just comparing manifest strings.
  const preview = sdkVersion.split('-')[0] + '-beta.1';
  const fixture = mkdir(path.join(tmp, 'preview'));
  write(path.join(fixture, 'package.json'), {
    name: 'preview-consumer', version: '1.0.0', peerDependencies: { fizzjs: sdkPeerRange(preview) },
  });
  const consumer = pack(fixture);
  for (const version of [preview, preview + '.2']) {
    write(path.join(fixture, 'package.json'), { name: 'fizzjs', version });
    install('preview-' + version, [pack(fixture), consumer], version !== preview);
  }
  const sdk = pack(root);
  // Only npm peer resolution is tested with this synthetic high patch.
  const high = min.replace(/\.0$/, sdkVersion.endsWith('.999') ? '.998' : '.999');
  const highDir = mkdir(path.join(tmp, 'high-patch'));
  write(path.join(highDir, 'package.json'), { name: 'fizzjs', version: high });
  const upperPatch = pack(highDir);
  const archives = process.argv.slice(2).filter((arg) => arg.endsWith('.tgz')).map((arg) => path.resolve(arg));
  for (const entry of extensionCatalog(root)) {
    const dir = path.join(root, entry.dir);
    const extension = pack(dir);
    assert.equal(entry.peers.fizzjs, sdkPeerRange(sdkVersion), entry.name + ' stale SDK peer range');
    if (entry.kind === 'bridge') {
      verifyBridge({ root, dir, sdk, bridge: extension, tmp, npm: 'npm', env, archives });
      continue;
    }
    const label = path.basename(dir);
    const cwd = install(label + '-current', [sdk, extension]);
    run(node, ['--input-type=module', '-e',
      'for (const name of ' + JSON.stringify(entry.entries.map((route) => route.entry)) + ') await import(name);'], cwd);
    install(label + '-accept-' + high, [upperPatch, extension]);
    for (const bad of [previous, max].filter(Boolean)) {
      const source = mkdir(path.join(tmp, 'unsupported-' + bad));
      write(path.join(source, 'package.json'), { name: 'fizzjs', version: bad });
      install(label + '-reject-' + bad, [pack(source), extension], true);
    }
  }
}

function pack(dir) {
  const name = run('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', tmp], dir).trim();
  return path.join(tmp, name);
}

function install(label, tarballs, reject = false) {
  const cwd = mkdir(path.join(tmp, label));
  write(path.join(cwd, 'package.json'), { private: true, type: 'module' });
  const result = spawnSync('npm', ['install', '--offline', '--no-audit', '--no-fund', '--ignore-scripts',
    '--strict-peer-deps', '--no-legacy-peer-deps', ...tarballs], { cwd, env, encoding: 'utf8' });
  if (reject) {
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ERESOLVE/);
  } else assert.equal(result.status, 0, result.stderr);
  console.log('PASS', label);
  return cwd;
}

async function scaffolds() {
  const entries = [];
  let bridgeTarball;
  const base = pack(root);
  const script = path.join(root, 'skills/fizzjs/scripts/create-extension.mjs');
  for (const type of ['node', 'simulation', 'bridge', 'host']) {
    const dir = path.join(tmp, type);
    const args = [script, type, 'example-' + type, dir];
    if (type === 'bridge') args.push('fixture-world', '>=1.0.0 <2.0.0');
    run(node, args);
    assert.match(spawnSync(node, args, { encoding: 'utf8' }).stderr, /Refusing to overwrite/);
    const archive = pack(dir);
    entries.push(archive);
    if (type === 'bridge') bridgeTarball = archive;
  }
  run(node, [script, 'bridge', 'example-pixi', path.join(tmp, 'pixi'), 'pixi.js', '>=8.0.0 <9.0.0']);
  function peer(version) {
    const dir = mkdir(path.join(tmp, 'world-' + version));
    write(path.join(dir, 'package.json'), { name: 'fixture-world', version, type: 'module', exports: './index.js' });
    fs.writeFileSync(path.join(dir, 'index.js'), 'export const world = { elapsed: 0, step(seconds) { this.elapsed += seconds; } };');
    return pack(dir);
  }
  const minimum = peer('1.0.0');
  const compatible = peer('1.2.0');
  const dir = path.join(tmp, 'bridge');
  const bridge = { root, dir, sdk: base, bridge: bridgeTarball, tmp, npm: 'npm', env };
  const archives = mkdir(path.join(dir, 'tests/peers'));
  write(path.join(dir, 'tests/peers.json'), { 'fixture-world': ['1.0.0', '1.2.0'] });
  assert.throws(() => verifyBridge(bridge), /Missing locked fixture-world/);
  fs.copyFileSync(minimum, path.join(archives, path.basename(minimum)));
  fs.copyFileSync(compatible, path.join(archives, path.basename(compatible)));
  verifyBridge(bridge);
  const sample = path.join(dir, 'tests/peer-consumer.mjs');
  const source = fs.readFileSync(sample, 'utf8');
  write(path.join(dir, 'tests/peers.json'), { 'fixture-world': ['1.0.0'] });
  for (const [changed, expected] of [
    [source.replace('bridge.update(20);', 'bridge.invalid(20);'), /bridge.invalid is not a function/],
    [source.replace('bridge.update(20);', ''), /failed its positive control/],
    [source.replace('world.elapsed === initial + 0.02', 'true'), /Inactive provider passed/],
  ]) {
    fs.writeFileSync(sample, changed);
    assert.throws(() => verifyBridge(bridge), expected);
  }
  fs.writeFileSync(sample, source);
  console.log('PASS rejected wrong API, no-op and unconditional success');

  // Use the real workspace pattern. The SDK development tree needs v1, while
  // the second bridge requires v2. Only the isolated consumer may install v2.
  const project = mkdir(path.join(tmp, 'workspace'));
  const { workspaces } = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
  write(path.join(project, 'package.json'), {
    private: true, workspaces, devDependencies: { 'fixture-world': 'file:' + minimum },
  });
  const first = path.join(project, 'bridges/first');
  const second = path.join(project, 'bridges/second');
  run(node, [script, 'bridge', '@tinyfizz/fizzjs-first', first, 'fixture-world', '>=1.0.0 <2.0.0']);
  run(node, [script, 'bridge', '@tinyfizz/fizzjs-second', second, 'fixture-world', '>=2.0.0 <3.0.0']);
  assert.equal(extensionCatalog(project).length, 2);
  run('npm', ['install', '--offline', '--ignore-scripts', '--no-fund', '--no-audit', '--package-lock-only'], project);
  run('npm', ['ci', '--offline', '--ignore-scripts', '--no-fund', '--no-audit'], project);
  const installed = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'node_modules/fixture-world/package.json')));
  assert.equal(installed(project).version, '1.0.0');
  assert.ok(!fs.existsSync(path.join(project, 'node_modules/@tinyfizz/fizzjs-second')));
  const lockDir = mkdir(path.join(second, 'tests/providers'));
  write(path.join(lockDir, 'package.json'), { private: true, dependencies: { 'fixture-world': 'file:' + peer('2.0.0') } });
  run('npm', ['install', '--offline', '--ignore-scripts', '--no-fund', '--no-audit'], lockDir);
  verifyBridge({ ...bridge, dir: second, bridge: pack(second) });
  assert.equal(installed(project).version, '1.0.0');
  console.log('PASS root npm ci and conflicting isolated bridge lock');
  for (const [label, world] of [['minimum', minimum], ['compatible', compatible]]) {
    const cwd = install(label, [base, ...entries, world]);
    if (label === 'minimum') {
      const folder = mkdir(path.join(cwd, 'view'));
      const entry = path.join(folder, 'entry.mjs');
      fs.writeFileSync(entry, "export { createMountScope } from 'fizzjs/extensions';");
      const [chunk] = await buildBridge(entry, folder);
      assert.deepEqual(chunk.imports, ['fizzjs/extensions']);
      fs.writeFileSync(path.join(cwd, 'view.mjs'), chunk.code);
      run(node, ['--input-type=module', '-e', `
        import assert from 'node:assert/strict';
        import { createApp } from 'fizzjs/core';
        import { createMountScope } from './view.mjs';
        const app = createApp({ host: {}, renderer: 'none' });
        const scene = {};
        app.mount(scene);
        const scope = createMountScope(scene);
        assert.ok(scope.isCurrent());
        app.destroy();
        assert.ok(!scope.isCurrent());
      `], cwd);
      await assert.rejects(buildBridge(entry, folder, []), /Bridge bundled a dependency/);
      console.log('PASS shared mount scope and rejected embedded SDK');
    }
    const consumers = [];
    for (const type of ['node', 'simulation', 'bridge', 'host']) {
      for (const file of ['smoke.test.js', 'consumer.mts']) {
        const dest = path.join(cwd, type + '-' + file);
        fs.copyFileSync(path.join(tmp, type, 'tests', file), dest);
        if (file.endsWith('.mts')) consumers.push(dest);
        else run(node, ['--test', dest], cwd);
      }
    }
    run(node, [path.join(tools, 'typescript/bin/tsc'), '--strict', '--noEmit', '--module', 'nodenext',
      '--target', 'es2022', ...consumers], cwd);
    run(node, ['--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { createApp } from 'fizzjs/core';
      import { Scene2D } from 'fizzjs/2d';
      import { createHeadlessHost } from 'fizzjs/host/headless';
      import { createWorldBridge } from 'example-bridge';
      import { createHostAdapter } from 'example-host';
      import { Marker2D } from 'example-node';
      import { createSimulation } from 'example-simulation';
      import { world } from 'fixture-world';
      const app = createApp({ host: createHostAdapter(createHeadlessHost()), fixedStepMs: 10 });
      const scene = new Scene2D().add(new Marker2D());
      app.mount(scene);
      const bridge = scene.trackMount(createWorldBridge(world));
      const sim = scene.trackMount(createSimulation());
      scene.trackMount(app.on('afterFixedUpdate', (dtMs) => { bridge.update(dtMs); sim.update(dtMs); }));
      app.step(20);
      app.mount(null);
      app.step(10);
      assert.equal(world.elapsed, 0.02);
      assert.equal(sim.elapsedMs, 20);
      app.destroy();
    `], cwd);
  }
  install('reject-upper-peer', [base, ...entries, peer('2.0.0')], true);
  install('reject-lower-peer', [base, ...entries, peer('0.9.0')], true);
  // Exercise the default locked path with a real external API and its transitive imports.
  const real = path.join(tmp, 'locked');
  const version = JSON.parse(fs.readFileSync(path.join(tools, 'ajv/package.json'))).version;
  run(node, [script, 'bridge', 'example-locked', real, 'ajv', '>=' + version + ' <9.0.0']);
  fs.writeFileSync(path.join(real, 'tests/peer-consumer.mjs'), `
    import assert from 'node:assert/strict';
    import Ajv from 'ajv';
    import { createWorldBridge } from 'example-locked';
    export function verifyPeer() {
      const validate = new Ajv().compile({ type: 'number', const: 0.02 });
      let accepted = false;
      const bridge = createWorldBridge({ step(seconds) { accepted = validate(seconds); } });
      bridge.update(20);
      assert.equal(accepted, true);
      bridge.dispose();
      return validate(20) === false;
    }
  `);
  verifyBridge({ ...bridge, dir: real, bridge: pack(real) });
  const bad = mkdir(path.join(tmp, 'unsupported'));
  write(path.join(bad, 'package.json'), { name: 'fizzjs', version: max });
  install('reject-sdk', [pack(bad), ...entries, minimum], true);
}

function webBridge() {
  assert.ok(process.argv[3], 'Supply a separate locked installation of leafer-ui@2.3.6');
  const providers = path.dirname(path.resolve(process.argv[3]));
  const dir = path.join(tmp, 'web');
  run(node, [path.join(root, 'skills/fizzjs/scripts/create-extension.mjs'),
    'bridge', 'example-leafer', dir, 'leafer-ui', '>=2.3.6 <3.0.0']);
  const manifest = path.join(dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(manifest));
  Object.assign(pkg.fizzjsExtension.entries['.'], { hosts: ['web'], verification: ['web'] });
  write(manifest, pkg);
  // The packed bridge itself imports a browser-only dependency. Neither the
  // package nor its peer may be evaluated by the Node smoke test runner.
  const source = path.join(dir, 'src/index.js');
  fs.writeFileSync(source, "import { Rect } from 'leafer-ui';\n" + fs.readFileSync(source, 'utf8')
    .replace('if (typeof world', "if (!(world.rect instanceof Rect)) throw new Error('Expected a Leafer rect');\n  if (typeof world"));
  const types = path.join(dir, 'src/index.d.ts');
  fs.writeFileSync(types, fs.readFileSync(types, 'utf8').replace('world: {', 'world: { rect: { x: number };'));
  const consumer = path.join(dir, 'tests/consumer.mts');
  fs.writeFileSync(consumer, fs.readFileSync(consumer, 'utf8').replace('({ step', '({ rect: { x: 4 }, step'));
  fs.unlinkSync(path.join(dir, 'tests/smoke.test.js'));
  fs.writeFileSync(path.join(dir, 'tests/peer-consumer.web.mjs'), `
    import { Rect } from 'leafer-ui';
    import { createWorldBridge } from 'example-leafer';
    export function verifyPeer() {
      const rect = new Rect({ x: 4 });
      const bridge = createWorldBridge({ rect, step(seconds) { rect.x += seconds * 1000; } });
      try {
        bridge.update(20);
        return rect.x === 24;
      } finally {
        bridge.dispose();
        rect.destroy();
      }
    }
  `);
  verifyBridge({ root, dir, providers, bridge: pack(dir), sdk: pack(root), tmp, npm: 'npm', env });
}

try {
  if (process.argv.includes('--compat')) compatibility();
  else if (process.argv.includes('--web')) webBridge();
  else await scaffolds();
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
