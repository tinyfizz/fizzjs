// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import fs from 'node:fs';
import path from 'node:path';
import { sdkBounds, validPackageName } from './package-spec.mjs';

const templates = {
  node: {
    kind: 'native', phase: 'scene',
    js: `import { Node2D } from 'fizzjs/2d';

export class Marker2D extends Node2D {
  constructor(props = {}) {
    super({ width: 8, height: 8, ...props });
  }

  _drawSelf(ctx) {
    ctx.fillStyle = '#34d399';
    ctx.fillRect(-this.width * this.anchor[0], -this.height * this.anchor[1], this.width, this.height);
  }
}`,
    types: `import { Node2D } from 'fizzjs/2d';
export declare class Marker2D extends Node2D {}`,
    entry: 'Marker2D',
    consumer: 'new Marker2D({ x: 10 }).destroy();',
    test: `const node = new Marker2D();
  assert.equal(node.width, 8);
  node.destroy();
  assert.equal(node.destroyed, true);`,
  },
  simulation: {
    kind: 'native', phase: 'manual',
    js: `export function createSimulation() {
  let elapsedMs = 0;
  let active = true;
  return {
    get elapsedMs() { return elapsedMs; },
    update(dtMs) {
      if (active && Number.isFinite(dtMs) && dtMs > 0) elapsedMs += dtMs;
    },
    dispose() { active = false; },
  };
}`,
    types: `export declare function createSimulation(): {
  readonly elapsedMs: number;
  update(dtMs: number): void;
  dispose(): void;
};`,
    entry: 'createSimulation',
    consumer: 'createSimulation().update(16);',
    test: `const simulation = createSimulation();
  simulation.update(10);
  simulation.dispose();
  simulation.update(10);
  assert.equal(simulation.elapsedMs, 10);`,
  },
  bridge: {
    kind: 'bridge', phase: 'fixed',
    js: `// Borrow a synchronous peer world. Only the application owns its destruction.
export function createWorldBridge(world) {
  if (typeof world?.step !== 'function') throw new TypeError('Expected world.step(seconds)');
  let active = true;
  return {
    update(dtMs) {
      if (!active || !Number.isFinite(dtMs) || dtMs <= 0) return;
      const result = world.step(dtMs / 1000);
      if (typeof result?.then === 'function') throw new TypeError('Expected synchronous world.step');
    },
    dispose() { active = false; },
  };
}`,
    types: `export declare function createWorldBridge(world: { step(seconds: number): void }): {
  update(dtMs: number): void;
  dispose(): void;
};`,
    entry: 'createWorldBridge',
    consumer: 'createWorldBridge({ step(seconds) { void seconds; } }).update(16);',
    test: `const steps = [];
  const bridge = createWorldBridge({ step(seconds) { steps.push(seconds); } });
  bridge.update(20);
  bridge.dispose();
  bridge.update(20);
  assert.deepEqual(steps, [0.02]);
  assert.throws(() => createWorldBridge({}), /world.step/);`,
  },
  host: {
    kind: 'host', phase: 'host',
    js: `// Borrow a platform adapter. Forward calls with the platform as their receiver.
export function createHostAdapter(platform) {
  const host = {
    get canvas() { return platform.canvas; },
    get audio() { return platform.audio; },
    get storage() { return platform.storage; },
  };
  for (const key of ['now', 'requestFrame', 'cancelFrame', 'createImage', 'getViewport',
    'getSafeArea', 'onResize', 'onVisibilityChange', 'onPointer']) {
    if (typeof platform[key] !== 'function') throw new TypeError('Missing platform method ' + key);
    host[key] = platform[key].bind(platform);
  }
  for (const key of ['getCanvas', 'createOffscreenCanvas', 'exportImage', 'onSafeAreaChange',
    'onMuteChange', 'onKey', 'getGamepad', 'onBlur', 'onFocus']) {
    if (platform[key] !== undefined) {
      if (typeof platform[key] !== 'function') throw new TypeError('Invalid platform method ' + key);
      host[key] = platform[key].bind(platform);
    }
  }
  return host;
}`,
    types: `import type { HostAdapter } from 'fizzjs/core';
export declare function createHostAdapter(platform: HostAdapter): HostAdapter;`,
    entry: 'createHostAdapter',
    consumer: "createHostAdapter(createHeadlessHost()).getViewport();",
    test: `const platform = createHeadlessHost();
  let reads = 0;
  platform.getCanvas = function() { reads++; return this.canvas; };
  const off = () => {};
  platform.onSafeAreaChange = platform.onFocus = platform.onBlur = function() { assert.equal(this, platform); return off; };
  const host = createHostAdapter(platform);
  assert.equal(reads, 0);
  assert.equal(host.getCanvas(), platform.canvas);
  assert.equal(reads, 1);
  assert.equal(host.storage, platform.storage);
  assert.equal(host.audio, platform.audio);
  assert.equal(host.dispose, undefined);
  assert.equal(host.onSafeAreaChange(() => {}), off);
  assert.equal(host.onBlur(() => {}), off);
  assert.equal(host.getGamepad(), platform.getGamepad());
  assert.equal(host.onFocus(() => {}), off);
  const events = [];
  const unsubscribe = host.onKey((event) => events.push(event.code));
  platform.simulateKey('down', 'KeyW');
  unsubscribe();
  platform.simulateKey('up', 'KeyW');
  assert.deepEqual(events, ['KeyW']);
  const surface = host.createOffscreenCanvas(10, 20);
  assert.deepEqual([surface.width, surface.height], [10, 20]);
  assert.ok(surface.getContext('2d'));
  assert.deepEqual(host.getViewport(), platform.getViewport());
  assert.throws(() => createHostAdapter({ ...platform, onBlur: 1 }), /Invalid platform/);
  assert.throws(() => createHostAdapter({}), /Missing platform/);`,
  },
};

const [type, name, destination, peer, range] = process.argv.slice(2);
if (!Object.hasOwn(templates, type) || !validPackageName(name) || !destination || name === 'fizzjs') {
  throw new Error('Usage: create-extension.mjs node|simulation|bridge|host package-name directory [peer range]');
}
const template = templates[type];
const { sdkVersion } = JSON.parse(fs.readFileSync(new URL('../assets/extensions.json', import.meta.url)));
const { min, max } = sdkBounds(sdkVersion);
const peers = { fizzjs: `>=${min} <${max}` };
if (type === 'bridge') {
  if (!validPackageName(peer) || peer === name || peer === 'fizzjs' || peer.startsWith('@tinyfizz/fizzjs-') ||
      !/^>=\d+\.\d+\.\d+ <\d+\.\d+\.\d+$/.test(range)) throw new Error('Expected third-party peer and bounded range');
  peers[peer] = range;
}
const dir = path.resolve(destination);
if (type === 'bridge' && path.dirname(dir) === path.resolve('packages') && fs.existsSync('scripts/workspaces.mjs')) {
  throw new Error('Place isolated bridges in bridges/<slug>, outside packages/*');
}
if (fs.existsSync(dir)) throw new Error('Refusing to overwrite ' + dir);
fs.mkdirSync(path.dirname(dir), { recursive: true });
fs.mkdirSync(dir);
for (const subdir of ['src', 'tests']) fs.mkdirSync(path.join(dir, subdir));
function write(file, contents) {
  fs.writeFileSync(path.join(dir, file), contents + '\n', { flag: 'wx' });
}
const manifest = {
  name, version: '0.1.0', private: true, type: 'module', sideEffects: false,
  exports: { '.': { types: './src/index.d.ts', import: './src/index.js' } },
  files: ['src', 'README.md'], scripts: { test: 'node --test tests/*.test.js' },
  peerDependencies: peers,
  fizzjsExtension: {
    kind: template.kind,
    entries: {
      '.': {
        hosts: ['headless'], capabilities: [type], phase: template.phase,
        requires: [], owns: type === 'host' ? ['host'] : [],
        timeUnit: 'ms', disposal: type === 'host' ? 'borrowed' : 'owner', verification: ['headless'],
      },
    },
  },
};
write('package.json', JSON.stringify(manifest, null, 2));
write('src/index.js', template.js);
write('src/index.d.ts', template.types);
const imports = (type === 'host' ? "import { createHeadlessHost } from 'fizzjs/host/headless';\n" : '') +
  `import { ${template.entry} } from '${name}';`;
write('tests/consumer.mts', imports + '\n' + template.consumer);
write('tests/smoke.test.js', `import test from 'node:test';
import assert from 'node:assert/strict';
${imports}

test('${type} behavior', () => {
  ${template.test}
});`);
if (type === 'bridge') {
  write('tests/peers.json', JSON.stringify({ [peer]: [range.split(' ')[0].slice(2)] }, null, 2));
  write('tests/peer-consumer.mjs', `// Adapt the named export and exercise the real peer API before adding this bridge to CI.
import { world } from '${peer}';
import { createWorldBridge } from '${name}';

export function verifyPeer() {
  const bridge = createWorldBridge(world);
  const initial = world.elapsed;
  try {
    bridge.update(20);
    return world.elapsed === initial + 0.02;
  } finally {
    bridge.dispose();
  }
}`);
}
write('README.md', `# ${name}

This private ${template.kind} starter targets the headless host. Update its capabilities and verify each target host before distribution. Install the declared peers and run \`npm test\`. Type-check tests/consumer.mts with strict NodeNext resolution.

${type === 'bridge' ? 'Adapt tests/peer-consumer.mjs to the real peer API and list every tested version in tests/peers.json. Export verifyPeer() and return true only after verifying an observable result of the real API call. Keep fizzjs and fizzjs/* external. Pin the minimum version in tests/peers.json and use the isolated bridge checks.\n\n' : ''}Update phase: ${template.phase}. Keep one owner for each update and dispose only owned resources.`);
console.log('Created ' + dir);
