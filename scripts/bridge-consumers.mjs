// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { checkValues, declaredValues } from './public-api.mjs';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const exact = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
function compare(left, right) {
  const other = right.split('.');
  return left.split('.').map((v, i) => Number(v) - Number(other[i])).find(Boolean) || 0;
}

function casesForHost(dir, pkg, peers) {
  const routes = pkg.fizzjsExtension?.entries ?? { '.': { verification: ['headless'] } };
  for (const route of Object.values(routes)) {
    if (route.hosts?.includes('web')) {
      assert.ok(route.verification.includes('web'), pkg.name + ' must verify web bridges in a browser');
    }
  }
  const hosts = new Set(Object.values(routes).flatMap((route) => route.verification));
  return [...hosts].map((host) => {
    assert.ok(['web', 'headless', 'simulated'].includes(host), 'Unsupported bridge test environment ' + host);
    const entries = Object.keys(routes).filter((key) => routes[key].verification.includes(host))
      .map((key) => pkg.name + key.slice(1));
    const specific = path.join(dir, 'tests/peer-consumer.' + host + '.mjs');
    const sample = fs.existsSync(specific) ? specific : path.join(dir, 'tests/peer-consumer.mjs');
    const source = fs.readFileSync(sample, 'utf8');
    const tree = ts.createSourceFile(sample, source, ts.ScriptTarget.Latest);
    const imports = tree.statements.filter(ts.isImportDeclaration);
    const faults = [];
    // Replace a provider's imports with an inert callable surface. Each negative
    // control must change the consumer outcome, including side-effect-only adapters.
    for (const name of [...entries, ...peers]) {
      const references = imports.filter(({ moduleSpecifier: { text } }) =>
        text === name || (peers.includes(name) && text.startsWith(name + '/')));
      assert.ok(references.length, sample + ' must import ' + name);
      let fault = source;
      for (const decl of references.reverse()) {
        const binding = decl.importClause;
        const names = [binding?.name?.text];
        const named = binding?.namedBindings;
        if (named && ts.isNamedImports(named)) names.push(...named.elements.map((item) => item.name.text));
        else names.push(named?.name.text);
        assert.ok(names.some(Boolean), sample + ' requires a bound import of ' + name);
        const replacement = names.filter(Boolean).map((local) => 'const ' + local + ' = inertPeer;').join('\n');
        fault = fault.slice(0, decl.getStart(tree)) + replacement + fault.slice(decl.end);
      }
      const inert = 'const inertPeer = new Proxy(function() {}, { get: (_, key) => key === "then" ? undefined : inertPeer, apply: () => inertPeer, construct: () => inertPeer });';
      faults.push({ name, source: inert + '\n' + fault });
    }
    assert.ok(tree.statements.some((node) => ts.isFunctionDeclaration(node) && node.name?.text === 'verifyPeer' &&
      node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)), sample + ' must export function verifyPeer()');
    return { host, entries, source, faults };
  });
}

// Every combination is a separate consumer. Never silently omit a missing pin.
export function bridgeMatrix(dir, pkg) {
  const peers = Object.keys(pkg.peerDependencies).filter((name) => name !== 'fizzjs').sort();
  casesForHost(dir, pkg, peers);
  const pins = read(path.join(dir, 'tests/peers.json'));
  assert.deepEqual(Object.keys(pins).sort(), peers, pkg.name + ' tests/peers.json must match declared peers');
  let cases = [[]];
  for (const name of peers) {
    const versions = pins[name];
    const [, min, max] = /^>=(\d+\.\d+\.\d+) <(\d+\.\d+\.\d+)$/.exec(pkg.peerDependencies[name]) || [];
    assert.ok(min && Array.isArray(versions) && new Set(versions).size === versions.length &&
      versions.includes(min) && versions.every((v) => typeof v === 'string' && exact.test(v) &&
        compare(v, min) >= 0 && compare(v, max) < 0), name + ' must pin the minimum and only supported exact versions');
    cases = cases.flatMap((row) => versions.map((version) => [...row, { name, version }]));
  }
  return cases;
}

// Use a temporary copy for bundling locked transitive dependencies. Never edit installed manifests.
function packLockedPeer(root, peer, cwd, runNpm) {
  const lock = read(path.join(root, 'package-lock.json')).packages;
  const locate = (from, name) => {
    for (let at = from; ; at = path.dirname(at)) {
      const candidate = path.join(at, 'node_modules', name);
      const item = lock[path.relative(root, candidate).split(path.sep).join('/')];
      if (item && !item.link && fs.existsSync(path.join(candidate, 'package.json'))) {
        const pkg = read(path.join(candidate, 'package.json'));
        assert.equal(pkg.name, name);
        assert.equal(pkg.version, item.version, name + ' differs from lockfile');
        return { candidate, pkg };
      }
      if (at === root || at === path.dirname(at)) return null;
    }
  };
  const installed = locate(root, peer.name);
  assert.ok(installed?.pkg.version === peer.version,
    'Missing locked ' + peer.name + '@' + peer.version + '. Install from lockfile or supply tests/peers/*.tgz');
  const stage = fs.mkdtempSync(path.join(cwd, 'pack-'));
  const seen = new Set();
  function copy({ candidate, pkg }, dest) {
    if (seen.has(candidate)) return;
    seen.add(candidate);
    fs.cpSync(candidate, dest, { recursive: true, filter: (file) => path.basename(file) !== 'node_modules' });
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) {
      const child = locate(candidate, dep);
      if (!child && Object.hasOwn(pkg.optionalDependencies || {}, dep)) continue;
      assert.ok(child, 'Missing locked dependency ' + dep);
      // Preserve hoisting so sibling imports resolve one peer instance.
      const base = child.candidate.startsWith(installed.candidate + path.sep) ? installed.candidate : root;
      copy(child, path.join(stage, path.relative(base, child.candidate)));
    }
  }
  copy(installed, stage);
  fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ ...installed.pkg, bundleDependencies: true }));
  return path.join(cwd, runNpm(['pack', '--silent', '--ignore-scripts', '--pack-destination', cwd], stage).trim());
}

export function verifyBridge({ root, dir, sdk, bridge, tmp, npm, env, archives = [], providers }) {
  const pkg = read(path.join(dir, 'package.json'));
  const cases = bridgeMatrix(dir, pkg);
  const peerDir = path.join(dir, 'tests/peers');
  const lockDir = path.join(dir, 'tests/providers');
  const locked = providers || (fs.existsSync(path.join(lockDir, 'package-lock.json')) ? lockDir : root);
  const checks = casesForHost(dir, pkg, Object.keys(pkg.peerDependencies).filter((name) => name !== 'fizzjs'));
  const inputs = [...archives];
  if (fs.existsSync(peerDir)) {
    for (const file of fs.readdirSync(peerDir)) {
      if (file.endsWith('.tgz')) inputs.push(path.join(peerDir, file));
    }
  }
  const pinned = new Map();
  for (const file of new Set(inputs)) {
    const item = JSON.parse(execFileSync('tar', ['-xOf', file, 'package/package.json'], { encoding: 'utf8' }));
    const id = item.name + '@' + item.version;
    assert.ok(!pinned.has(id), 'Duplicate peer tarball ' + id);
    pinned.set(id, file);
  }
  for (const row of cases) {
    const cwd = fs.mkdtempSync(path.join(tmp, 'bridge-'));
    const runNpm = (args, where = cwd) => execFileSync(npm, args, {
      cwd: where, encoding: 'utf8', env: { ...env, npm_config_cache: path.join(cwd, 'cache'), npm_config_offline: 'true' },
    });
    const peers = row.map((item) => pinned.get(item.name + '@' + item.version) || packLockedPeer(locked, item, cwd, runNpm));
    fs.writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
    runNpm(['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--strict-peer-deps',
      '--no-legacy-peer-deps', sdk, bridge, ...peers]);
    for (const { name, version } of row) {
      assert.equal(read(path.join(cwd, 'node_modules', name, 'package.json')).version, version);
    }
    const entries = Object.keys(pkg.exports).map((key) => pkg.name + key.slice(1));
    const types = Object.values(pkg.exports).map((item) => path.join(cwd, 'node_modules', pkg.name, item.types));
    const values = declaredValues(types);
    fs.copyFileSync(path.join(dir, 'tests/consumer.mts'), path.join(cwd, 'consumer.mts'));
    const smoke = fs.readdirSync(path.join(dir, 'tests')).filter((file) => file.endsWith('.test.js'));
    for (const file of smoke) fs.copyFileSync(path.join(dir, 'tests', file), path.join(cwd, file));
    if (smoke.length) execFileSync(process.execPath, ['--test', ...smoke], { cwd, env });
    fs.appendFileSync(path.join(cwd, 'consumer.mts'), entries.map((name) => '\nimport ' + JSON.stringify(name) + ';').join(''));
    execFileSync(process.execPath, [process.env.TSC || path.join(root, 'node_modules/typescript/bin/tsc'),
      'consumer.mts', '--noEmit', '--strict', '--noUncheckedSideEffectImports', '--noImplicitOverride',
      '--verbatimModuleSyntax', '--module', 'nodenext', '--target', 'es2022'], { cwd, stdio: 'inherit' });
    for (const { host, entries: targets, source, faults } of checks) {
      fs.writeFileSync(path.join(cwd, 'peer-consumer.mjs'), source);
      faults.forEach((fault, index) => fs.writeFileSync(path.join(cwd, 'fault-' + index + '.mjs'), fault.source));
      const runner = fileURLToPath(new URL('bridge-runtime.mjs', import.meta.url));
      execFileSync(process.execPath, [runner, host, JSON.stringify(targets), JSON.stringify(faults.map((fault) => fault.name))],
        { cwd, env, stdio: ['ignore', 'inherit', 'pipe'], timeout: 60000 });
      const keys = read(path.join(cwd, 'exports.json'));
      targets.forEach((name, i) => checkValues(name, values[entries.indexOf(name)], keys[i]));
    }
    console.log('PASS isolated bridge', pkg.name, row.map(({ name, version }) => name + '@' + version).join(' '));
  }
}
