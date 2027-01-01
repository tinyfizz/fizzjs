// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkImports, packageAnalysis, stripComments } from './extension-contracts.mjs';
import { extensionCatalog, workspaceDirs } from './workspaces.mjs';
import { checkValues, declaredValues } from './public-api.mjs';

const publicPaths = new Set(['fizzjs/2d', 'fizzjs/core']);
const dir = 'packages/example/src';
const check = (code, name = 'index.js') => checkImports(dir + '/' + name, code, dir, publicPaths);

test('discover new workspaces without maintaining a second package list', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-workspaces-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const name of ['z', 'a', 'fixtures']) {
    const pkg = path.join(root, 'packages', name);
    fs.mkdirSync(pkg, { recursive: true });
    if (name !== 'fixtures') fs.writeFileSync(path.join(pkg, 'package.json'), '{}');
  }
  assert.deepEqual(workspaceDirs(root), ['packages/a', 'packages/z']);
});

test('extensions compose public subpaths and local files including type-only imports', () => {
  assert.deepEqual(check(`
    // import 'private';
    export { Node2D } from 'fizzjs/2d';
    import '../helpers.js';
    const load = () => import('fizzjs/core');
  `, 'nodes/example.js'), []);
  assert.deepEqual(check("type Scene = import('fizzjs/2d').Scene2D;", 'index.d.ts'), []);
});

for (const [label, code, file] of [
  ['private subpath', "export * from 'fizzjs/src/core/app.js';"],
  ['aggregate entry', "import 'fizzjs';"],
  ['development CLI', "import 'fizzdev';"],
  ['development infrastructure', "import 'apcore';"],
  ['development kit', "import 'apcore-kit';"],
  ['undeclared peer', "import '@tinyfizz/fizzjs-rig';"],
  ['relative escape', "import '../../../src/core/index.js';"],
  ['private type', "type T = import('fizzjs/private').T;", 'index.d.ts'],
  ['missing extension', "import './helper';"],
  ['dynamic dependency', 'import(getBackend());'],
  ['dynamic private import', 'import(`fizzjs/private`);'],
  ['CommonJS', "require('other');"],
]) {
  test('reject ' + label, () => {
    const issues = check(code, file);
    assert.equal(issues.length, 1);
    assert.match(issues[0], /packages\/example\/src\/index.*:1 /);
  });
}

test('root layers cannot pull in optional packages or new toolkits', () => {
  for (const [file, spec] of [
    ['core/a.js', '../new-tool/index.js'],
    ['geometry/a.js', '../core/index.js'],
    ['geometry/a.js', '../2d/index.js'],
    ['geometry/a.js', '../juice/index.js'],
    ['geometry/a.js', '../host/web.js'],
    ['2d/a.js', '../juice/index.js'],
    ['index.js', './physics/index.js'],
    ['input/index.js', './controls.js'],
    ['physics/index.js', '../../packages/rig/src/index.js'],
    ['index.d.ts', '@tinyfizz/fizzjs-motion'],
  ]) {
    assert.equal(checkImports('src/' + file, `export * from '${spec}';`, 'src', publicPaths).length, 1);
  }
});


test('only declared bridge peers are available to value and type imports', () => {
  const options = { kind: 'bridge', peers: { 'example-world': '>=1.0.0 <2.0.0' } };
  const code = "import type { World } from 'example-world';";
  assert.deepEqual(checkImports(dir + '/index.d.ts', code, dir, publicPaths, options), []);
  assert.equal(check(code, 'index.d.ts').length, 1);
  assert.equal(checkImports(dir + '/index.js', "import 'example-world-extra';", dir, publicPaths, options).length, 1);
  assert.deepEqual(checkImports(dir + '/index.js', "import 'example-world/solver';", dir, publicPaths, options), []);
});

test('local lazy imports must exist and host imports need a host adapter', () => {
  const paths = new Set([...publicPaths, 'fizzjs/host/web']);
  const verify = (code, kind) => checkImports(dir + '/index.js', code, dir, paths,
    { kind, exists: (target) => target === dir + '/valid.js' });
  assert.equal(verify("import('./missing.js');", 'native').length, 1);
  assert.deepEqual(verify("import('./valid.js');", 'native'), []);
  assert.equal(verify("import 'fizzjs/host/web';", 'native').length, 1);
  assert.deepEqual(verify("import 'fizzjs/host/web';", 'host'), []);
});

for (const [label, code] of [
  ['prototype patch', 'Node2D.prototype.draw = draw;'],
  ['computed prototype patch', "Object.assign(Node2D['prototype'], methods);"],
  ['DOM alias', "const doc = globalThis['document'];"],
  ['private child order', 'node._sortedChildren();'],
  ['subclass access to internal storage', 'this._width = 1;'],
  ['nonstandard parameter', 'function advance(dt) {}'],
  ['nonstandard method', 'class Extension { Run_Update() {} }'],
]) {
  test('reject ' + label, () => assert.ok(check(code).length));
}

test('public hooks, readable names and comments are valid', () => {
  assert.deepEqual(check(`// Node2D.prototype and globalThis.document are not executed.
    class Adapter extends Node2D {
      _update(dtMs) { super._update(dtMs); }
      draw(options) { return this.getRenderChildren(); }
    }`), []);
});

test('runtime values agree with declarations, excluding type-only symbols', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-public-api-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, 'index.d.ts');
  fs.writeFileSync(file, 'export interface Config {}\nexport declare function create(): Config;');
  const [values] = declaredValues([file]);
  assert.deepEqual(values, ['create']);
  checkValues('example', values, ['create']);
  assert.throws(() => checkValues('missing', values, []), /differ/);
  assert.throws(() => checkValues('undeclared', values, ['create', 'extra']), /differ/);
});

test('catalog validates capability metadata and rejects duplicate package names', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-catalog-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const add = (name, meta) => {
    const pkg = path.join(root, 'packages', name);
    fs.mkdirSync(pkg, { recursive: true });
    fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
      name: '@tinyfizz/fizzjs-example', version: '0.1.0', exports: { '.': { import: './src/index.js' } },
      fizzjsExtension: { kind: 'native', entries: { '.': meta } },
    }));
  };
  const meta = { hosts: ['headless'], capabilities: ['example'], phase: 'manual', requires: [], owns: [],
    timeUnit: 'ms', disposal: 'owner', verification: ['headless'] };
  add('a', { ...meta, phase: 'unknown' });
  assert.throws(() => extensionCatalog(root), /metadata/);
  add('a', meta);
  assert.equal(extensionCatalog(root)[0].kind, 'native');
  add('b', meta);
  assert.throws(() => extensionCatalog(root), /duplicate/);
});

test('legal prototype reads and local members do not require per-package allowlists', () => {
  assert.deepEqual(check(`
    class World { _advance() { this._width = 8; } }
    const world = new World();
    world._advance();
    Object.prototype.hasOwnProperty.call(world, 'id');
    Object.getOwnPropertyNames(World.prototype);
    const copy = Object.assign({}, World.prototype);
  `), []);
});

test('prototype patches are rejected in assignments, mutating calls and aliases', () => {
  for (const code of [
    'delete Node2D.prototype.draw;',
    'Object.getPrototypeOf(node).draw = render;',
    'Node2D.prototype.depth++;',
    'Object.setPrototypeOf(Node2D, helper);',
    'Object.defineProperty(Node2D.prototype, "key", desc);',
    'const base = Node2D.prototype; base.foo = 1;',
    'Reflect.set(Node2D.prototype, "key", 1);',
    'Object.assign(Node2D, { prototype: {}});',
  ]) assert.match(check(code).join(' '), /prototype/, code);
});

test('an unrelated local member does not authorize private access to an imported object', () => {
  const issues = check(`
    import { Node2D } from 'fizzjs/2d';
    class World { _advance() {} }
    new World()._advance();
    new Node2D()._advance();
  `);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /:5 private member/);
});

test('bridge verification requires a real consumer and a complete pinned peer matrix', async (t) => {
  const { bridgeMatrix } = await import('./bridge-consumers.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-bridge-check-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tests = path.join(root, 'tests');
  fs.mkdirSync(tests);
  const pkg = { name: 'example-bridge', peerDependencies: {
    fizzjs: '>=0.9.0 <0.10.0', world: '>=1.0.0 <2.0.0', '@fixture/map': '>=2.0.0 <3.0.0',
  } };
  const check = () => bridgeMatrix(root, pkg);
  const write = (pins) => fs.writeFileSync(path.join(tests, 'peers.json'), JSON.stringify(pins));
  write({ world: ['1.0.0'], '@fixture/map': ['2.0.0'] });
  assert.throws(check, /peer-consumer/);
  const consumer = path.join(tests, 'peer-consumer.mjs');
  fs.writeFileSync(consumer, "import { world } from 'world';");
  assert.throws(check, /import/);
  fs.writeFileSync(consumer, "import 'example-bridge'; import 'world'; import '@fixture/map';");
  assert.throws(check, /bound import|verifyPeer/);
  fs.writeFileSync(consumer, `
    import { createWorldBridge } from 'example-bridge';
    import { world } from 'world';
    import { map } from '@fixture/map';
    export function verifyPeer() {
      createWorldBridge(world, map).update(20);
      return world.elapsed === 0.02;
    }
  `);
  assert.equal(check().length, 1);
  pkg.fizzjsExtension = { entries: { '.': { hosts: ['web'], verification: ['headless'] } } };
  assert.throws(check, /must verify web/);
  pkg.fizzjsExtension.entries['.'].verification = ['web'];
  assert.equal(check().length, 1);
  write({ world: ['1.0.0'] });
  assert.throws(check, /peers/);
  for (const versions of [['1.2.0'], ['1.0.0', '1.0.0'], ['1.0.0', '2.0.0'], ['1.0.0', 'latest']]) {
    write({ world: versions, '@fixture/map': ['2.0.0'] });
    assert.throws(check, /world/);
  }
  write({ world: ['1.0.0', '1.2.0'], '@fixture/map': ['2.0.0', '2.1.0'] });
  assert.equal(check().length, 4);
});

test('resolve protected hooks through actual SDK inheritance and reject private reads and writes', () => {
  const source = `import { Scene2D as Base } from 'fizzjs/2d';
    class Scene extends Base {}
    class Stage extends Scene { read() { return EXPRESSION; } }`;
  for (const expression of ['this._activePointers', "this['_getScene']()._turn", 'super._renderNode()', 'this._width = 9']) {
    assert.match(check(source.replace('EXPRESSION', expression)).join(' '), /private/, expression);
  }
  for (const expression of ['this._getScene()', 'super._drawSelf()', 'this._layoutDirty = true']) {
    assert.deepEqual(check(source.replace('EXPRESSION', expression)), []);
  }
  assert.deepEqual(check('class Shape {} class Local extends Shape { resize() { this._width = 9; } }'), []);
});

test('type-only wildcard re-exports contribute no runtime members even through barrels', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-type-star-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function file(name, source) {
    const target = path.join(root, name + '.d.ts');
    fs.writeFileSync(target, source);
    return target;
  }
  file('world', 'export declare class World {}');
  const type = file('type', "export type * from './world.js'; export declare const visible: true;");
  const barrel = file('barrel', "export * from './type.js';");
  const control = file('control', "export * from './world.js';");
  assert.deepEqual(declaredValues([type, barrel, control]), [['visible'], ['visible'], ['World']]);
});

test('third-party package names allow dots and scopes and reject invalid paths', async () => {
  const { validPackageName } = await import('../skills/fizzjs/scripts/package-spec.mjs');
  for (const name of ['pixi.js', '@org.io/engine.v2', 'three', 'math_kernel']) assert.equal(validPackageName(name), true);
  for (const name of ['../peer', 'Peer', '.hidden', '@org/', 'a/b', 'x//y', null]) assert.equal(validPackageName(name), false);
});

test('comment markers in literals cannot hide contract violations or shift line numbers', () => {
  const code = [
    "const a = '//'; ctx.clip(); // ignored",
    "const b = '/*'; setTimeout(fn); /* ignored",
    "ignored */ const c = '*/';",
    'const d = `// ${/* ignored */ ctx.roundRect()}`;',
    'const r = /[/*]/; /* ignored */ ctx.lineDashOffset = 1;',
  ].join('\n');
  const file = 'test.js';
  const clean = stripComments(packageAnalysis([file], code).tree(file));
  assert.doesNotMatch(clean, /ignored/);
  const lines = clean.split('\n');
  assert.equal(lines.length, 5);
  assert.match(lines[0], /ctx\.clip/);
  assert.match(lines[1], /setTimeout/);
  assert.match(lines[3], /ctx\.roundRect/);
  assert.match(lines[4], /lineDashOffset/);
});

test('blend checks inspect the assigned value across lines and comments', () => {
  for (const code of [
    "ctx.globalCompositeOperation = /* a\nb */ 'multiply';",
    "const p = {blendMode: flag ? 'lighter' : 'screen'};",
    "ctx['globalCompositeOperation'] = (value ?? `overlay`);",
  ]) assert.match(check(code).join('\n'), /unsupported advanced blend mode/);
  assert.deepEqual(check("const p = {blendMode: 'lighter', direction: 'overlay'};"), []);
});

test('publish choices match every official workspace and exclude isolated bridges', async () => {
  const { publishChoices } = await import('./publish-check.mjs');
  const workflow = fs.readFileSync('.github/workflows/publish.yml', 'utf8');
  const dirs = workspaceDirs(process.cwd());
  const choices = publishChoices(workflow, dirs);
  assert.doesNotMatch(workflow, /\b(?:stage|STAGE|candidate)\b/);
  assert.ok(choices.includes('packages/vector'));
  assert.throws(() => publishChoices(workflow, [...dirs, 'packages/unreviewed']), /allowlist/);
  assert.throws(() => publishChoices(workflow.replace('packages/vector', '../unknown'), dirs), /allowlist/);
  assert.equal(workflow.match(/run: npm publish --ignore-scripts --provenance --access public --tag/g)?.length, 2);
  assert.equal(workflow.match(/run: node scripts\/publish-check.mjs/g)?.length, 2);
});

test('publish preflight sends stable versions to latest and previews to beta without overwriting releases', async () => {
  const { publishTag } = await import('./publish-check.mjs');
  const registry = { versions: { '1.0.0': {} }, 'dist-tags': { latest: '1.0.0' } };
  const tag = (version) => publishTag({ name: 'example', version }, registry);
  assert.throws(() => tag('1.0.0'), /already exists/);
  assert.throws(() => tag('0.9.0'), /older stable/);
  assert.equal(tag('1.0.1'), 'latest');
  assert.equal(tag('1.0.1-beta.1'), 'beta');
});

test('release metadata, installation guidance and localized status match the candidate', async () => {
  const { locales } = await import('./site-locales.mjs');
  const { sdkBounds } = await import('../skills/fizzjs/scripts/package-spec.mjs');
  const read = (file) => fs.readFileSync(file, 'utf8');
  const sdk = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, sdk.version);
  assert.equal(lock.packages[''].version, sdk.version);
  for (const file of ['README.md', 'README.zh-CN.md']) {
    assert.ok(read(file).includes('Version-v' + sdk.version + '-blue.svg'), file);
    assert.ok(read(file).includes('alt="Version: v' + sdk.version + '"'), file);
  }
  for (const lang of Object.keys(locales)) {
    assert.ok(read('docs/' + lang + '/index.md').includes('`v' + sdk.version + '`'), lang);
  }
  for (const { dir, name, version, peers, kind } of extensionCatalog(process.cwd())) {
    if (kind === 'bridge') continue;
    const entry = lock.packages[dir];
    assert.equal(entry.version, version, dir);
    assert.deepEqual(entry.peerDependencies, peers, dir);
    const { repository } = JSON.parse(read(dir + '/package.json'));
    assert.equal(repository.directory, dir);
    assert.equal(repository.url, sdk.repository.url);
    const guide = read(dir + '/README.md');
    assert.ok(guide.includes('Requires `fizzjs ' + peers.fizzjs + '`.'), dir);
    assert.ok(guide.includes('npm install fizzjs@' + sdkBounds(sdk.version).min + ' ' + name + '@' + version + '\n'), dir);
  }
});
