// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFilesRecursive, measureBundles } from './footprint.mjs';
import { extensionCatalog } from './workspaces.mjs';
import { checkImports, packageAnalysis } from './extension-contracts.mjs';
import { validPackageName } from '../skills/fizzjs/scripts/package-spec.mjs';
import { bridgeMatrix } from './bridge-consumers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const catalog = extensionCatalog(ROOT);
const extensions = catalog.map((entry) => entry.dir);
const sources = ['src', ...extensions.map((dir) => dir + '/src')];
const publicPaths = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).exports)
  .filter((key) => key.startsWith('./')).map((key) => 'fizzjs' + key.slice(1)));

const FORBIDDEN_PATTERNS = [
  { name: 'window global', regex: /\bwindow\s*\./g },
  { name: 'document global', regex: /\bdocument\s*\./g },
  { name: 'HTMLElement', regex: /\bHTMLElement\b/g },
  { name: 'new Image()', regex: /\bnew\s+Image\s*\(/g },
  { name: 'new Audio()', regex: /\bnew\s+Audio\s*\(/g },
  { name: 'requestAnimationFrame', regex: /\brequestAnimationFrame\b/g },
  { name: 'Path2D', regex: /\bPath2D\b/g },
  { name: 'roundRect', regex: /\broundRect\b/g },
  { name: 'ctx.clip()', regex: /\.\s*clip\s*\(/g },
  { name: 'lineDashOffset', regex: /\blineDashOffset\b/g },
  { name: 'setTimeout', regex: /\bsetTimeout\b/g },
  { name: 'setInterval', regex: /\bsetInterval\b/g },
  { name: 'ownerDocument', regex: /\bownerDocument\b/g },
  { name: 'parentElement', regex: /\bparentElement\b/g },
  { name: 'parentNode', regex: /\bparentNode\b/g },
  { name: 'non-contract canvasX/Y', regex: /\bcanvas[XY]\b/g },
  { name: 'localStorage', regex: /\blocalStorage\b/g },
  {
    name: 'unsupported advanced blend mode',
    regex: /['"](?:screen|multiply|overlay|darken|lighten|color-dodge|color-burn|hard-light|soft-light|difference|exclusion|hue|saturation|color|luminosity)['"]/g,
    matchLine: /globalCompositeOperation|blendMode/,
  },
];

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function listJsFiles(relDir) {
  return listFilesRecursive(ROOT, relDir, '.js');
}

let errors = 0;

const hostClock = new Set(['requestAnimationFrame', 'setTimeout']);
const hostExceptions = new Map([
  ['packages/host-minigame/src/index.js', hostClock],
  // The Station adapter can fall back to the host window's storage.
  ['packages/host-minigame/src/douyin-station.js', new Set([...hostClock, 'localStorage'])],
]);

function checkForbidden(fileLabel, code, skipRules = null) {
  for (const rule of FORBIDDEN_PATTERNS) {
    if (skipRules && skipRules.has(rule.name)) continue;
    if (rule.matchLine) {
      const lines = code.split('\n');
      for (let i = 0; i < lines.length; i++) {
        rule.regex.lastIndex = 0;
        if (rule.matchLine.test(lines[i]) && rule.regex.test(lines[i])) {
          console.error(`  [FAIL] ${fileLabel}:${i + 1} violates "${rule.name}"`);
          errors += 1;
        }
      }
      continue;
    }
    rule.regex.lastIndex = 0;
    if (rule.regex.test(code)) {
      console.error(`  [FAIL] ${fileLabel} violates "${rule.name}"`);
      errors += 1;
    }
  }
}

console.log('Checking zero-DOM rules, layer boundaries and public extension imports...');
for (const dir of sources) {
  const entry = catalog.find((item) => dir === item.dir + '/src');
  const files = [...listJsFiles(dir), ...listFilesRecursive(ROOT, dir, '.d.ts')];
  const policy = {
    ...entry, analysis: packageAnalysis(files),
    exists: (target) => fs.statSync(path.join(ROOT, target), { throwIfNoEntry: false })?.isFile(),
  };
  for (const file of files) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const code = fs.readFileSync(file, 'utf8');
    if (rel.endsWith('.js') && !rel.startsWith('src/host/')) {
      checkForbidden(rel, stripComments(code), hostExceptions.get(rel));
    }
    for (const issue of checkImports(rel, code, dir, publicPaths, policy)) {
      console.error('  [FAIL] ' + issue);
      errors += 1;
    }
    if (rel.endsWith('.d.ts') && /extends\s+import\s*\(/.test(code)) {
      console.error(`  [FAIL] ${rel} uses invalid "extends import(...)" syntax; use static import instead`);
      errors += 1;
    }
  }
}

console.log('Checking package manifests, zero runtime deps, exports, and declarations...');
function isSourceFile(dir, target, suffix) {
  return typeof target === 'string' && target.startsWith('./src/') && target.endsWith(suffix)
    && path.posix.normalize(target) === target.slice(2)
    && fs.statSync(path.join(dir, target), { throwIfNoEntry: false })?.isFile();
}

const pkgJsonPaths = ['package.json', ...extensions.map((dir) => dir + '/package.json')];
for (const relPkg of pkgJsonPaths) {
  const absPkg = path.join(ROOT, relPkg);
  const pkgDir = path.dirname(absPkg);
  const pkg = JSON.parse(fs.readFileSync(absPkg, 'utf8'));
  if (pkg.type !== 'module' || pkg.sideEffects !== false) {
    console.error(`  [FAIL] ${relPkg} requires type: module and sideEffects: false`);
    errors += 1;
  }
  const peers = Object.keys(pkg.peerDependencies || {});
  if (relPkg !== 'package.json') {
    const tests = path.join(pkgDir, 'tests');
    const samples = fs.existsSync(tests) ? fs.readdirSync(tests) : [];
    const browser = pkg.fizzjsExtension?.kind === 'bridge' &&
      Object.values(pkg.fizzjsExtension.entries).every((route) => route.verification.includes('web')) &&
      samples.includes('peer-consumer.web.mjs');
    if ((!browser && !samples.some((file) => file.endsWith('.test.js'))) || !fs.existsSync(path.join(pkgDir, 'README.md'))) {
      console.error(`  [FAIL] ${relPkg} requires a README and behavior tests`);
      errors += 1;
    }
  }
  const bridge = pkg.fizzjsExtension?.kind === 'bridge';
  const thirdParty = peers.filter((name) => name !== 'fizzjs');
  const invalid = !/^>=\d+\.\d+\.\d+ <\d+\.\d+\.\d+$/.test(pkg.peerDependencies?.fizzjs) ||
    (bridge ? thirdParty.length === 0 : thirdParty.length > 0) ||
    thirdParty.some((name) => name.startsWith('@tinyfizz/fizzjs-') ||
      !validPackageName(name) || !/^>=\d+\.\d+\.\d+ <\d+\.\d+\.\d+$/.test(pkg.peerDependencies[name]));
  if (relPkg === 'package.json' ? peers.length > 0 : invalid) {
    console.error(`  [FAIL] ${relPkg} invalid peers. Only bridges can declare bounded third-party peers`);
    errors += 1;
  }
  if (bridge && !invalid) {
    try {
      bridgeMatrix(pkgDir, pkg);
    } catch (error) {
      console.error('  [FAIL] ' + relPkg + ' ' + error.message);
      errors += 1;
    }
  }
  if (Object.keys(pkg.dependencies || {}).length || Object.keys(pkg.optionalDependencies || {}).length) {
    console.error(`  [FAIL] ${relPkg} must have zero runtime dependencies`);
    errors += 1;
  }
  const exportsObj = pkg.exports || {};
  if (!exportsObj['.']) {
    console.error(`  [FAIL] ${relPkg} missing default entry`);
    errors += 1;
  }
  for (const [subpath, target] of Object.entries(exportsObj)) {
    if (target && Object.keys(target).some((key) => !['import', 'types'].includes(key))) {
      console.error(`  [FAIL] ${relPkg} unexpected export condition in "${subpath}"`);
      errors += 1;
    }
    const importPath = typeof target === 'string' ? target : target?.import;
    const typesPath = target?.types;
    if (!isSourceFile(pkgDir, importPath, '.js')) {
      console.error(`  [FAIL] ${relPkg} export "${subpath}" invalid import file: ${importPath}`);
      errors += 1;
    }
    if (!isSourceFile(pkgDir, typesPath, '.d.ts')) {
      console.error(`  [FAIL] ${relPkg} export "${subpath}" invalid types file: ${typesPath}`);
      errors += 1;
    }
  }
}

console.log('Checking tiered gzip bundle budgets...');
for (const tier of measureBundles(ROOT)) {
  const { rawBytes, gzipBytes } = tier;
  const ok = gzipBytes <= tier.maxBytes;
  const status = ok ? 'OK' : 'FAIL';
  console.log(
    `  [${status}] ${tier.name}: ${(gzipBytes / 1024).toFixed(2)} KiB gzip / ${(rawBytes / 1024).toFixed(2)} KiB raw (budget <= ${(tier.maxBytes / 1024).toFixed(0)} KiB)`,
  );
  if (!ok) {
    console.error('  Over budget by ' + (gzipBytes - tier.maxBytes) + ' B');
    errors += 1;
  }
}

if (errors > 0) {
  console.error(`\nContract check failed with ${errors} error(s).`);
  process.exit(1);
}

console.log('\nAll zero-DOM contract, import-graph, declaration & bundle budget checks passed.');
