// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const ZERO_DOM_DIRS = [
  'src/core',
  'src/2d',
  'src/juice',
  'src/input',
  'src/storage',
  'src/dnd',
  'src/physics',
  'src/audio-synth',
  'src/i18n',
  'src/ui',
  'src/grid',
  'src/fsm',
  'packages/motion/src',
  'packages/effects/src',
  'packages/rig/src',
];
const ZERO_DOM_FILES = ['packages/host-minigame/src/index.js'];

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
  { name: 'CanvasRenderingContext2D.prototype', regex: /CanvasRenderingContext2D\.prototype/g },
  { name: 'non-contract canvasX/Y', regex: /\bcanvas[XY]\b/g },
  { name: 'localStorage', regex: /\blocalStorage\b/g },
  {
    name: 'unsupported advanced blend mode',
    regex: /['"](?:screen|multiply|overlay|darken|lighten|color-dodge|color-burn|hard-light|soft-light|difference|exclusion|hue|saturation|color|luminosity)['"]/g,
    matchLine: /globalCompositeOperation|blendMode/,
  },
];

// Unidirectional dependency boundaries (checked both via relative paths and fizzjs/* self-imports)
const LAYER_FORBID_TARGETS = {
  'src/core': new Set(['2d', 'juice', 'host', 'ui', 'dnd', 'input', 'physics', 'poster', 'audio-synth', 'i18n', 'monetize', 'grid', 'fsm', 'storage']),
  'src/2d': new Set(['juice', 'host', 'ui', 'dnd', 'input', 'physics', 'poster', 'audio-synth', 'i18n', 'monetize', 'grid', 'fsm', 'storage']),
  'src/juice': new Set(['host', 'ui', 'dnd', 'input', 'physics', 'poster', 'audio-synth', 'i18n', 'monetize', 'grid', 'fsm', 'storage']),
  'src/host': new Set(['2d', 'juice', 'ui', 'dnd', 'input', 'physics', 'poster', 'audio-synth', 'i18n', 'monetize', 'grid', 'fsm', 'storage']),
};

const BUDGETS_GZIP = [
  { name: 'core (unminified source)', dirs: ['src/core'], maxBytes: 9 * 1024 },
  { name: 'core + 2d (unminified source)', dirs: ['src/core', 'src/2d'], maxBytes: 26 * 1024 },
  {
    name: 'core + 2d + juice + web host (unminified source)',
    dirs: ['src/core', 'src/2d', 'src/juice'],
    files: ['src/host/web.js'],
    maxBytes: 35 * 1024,
  },
  {
    name: 'input pure keyboard/gamepad (unminified source)',
    dirs: [],
    files: ['src/input/index.js'],
    maxBytes: 2 * 1024,
  },
];

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function listFilesRecursive(relDir, ext) {
  const fullDir = path.join(ROOT, relDir);
  if (!fs.existsSync(fullDir)) return [];
  const results = [];
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(ext)) {
        results.push(full);
      }
    }
  };
  walk(fullDir);
  return results;
}

function listJsFiles(relDir) {
  return listFilesRecursive(relDir, '.js');
}

function extractModuleSpecifiers(code) {
  const specs = [];
  const staticRe = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = staticRe.exec(code)) !== null) specs.push(m[1]);
  while ((m = dynamicRe.exec(code)) !== null) specs.push(m[1]);
  return specs;
}

let errors = 0;

const HOST_ALLOWED_RULES = new Set(['requestAnimationFrame', 'setTimeout']);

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

console.log('Checking zero-DOM & Canvas 2D contract rules (recursive)...');
const coreEngineFiles = ZERO_DOM_DIRS.flatMap((dir) => listJsFiles(dir));
for (const file of coreEngineFiles) {
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  checkForbidden(path.relative(ROOT, file), code);
}

for (const relFile of ZERO_DOM_FILES) {
  const file = path.join(ROOT, relFile);
  if (!fs.existsSync(file)) continue;
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  checkForbidden(relFile, code, HOST_ALLOWED_RULES);
}

console.log('Checking unidirectional import graph & zero-dependency boundaries...');
const srcFiles = listJsFiles('src');
for (const file of srcFiles) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  const specs = extractModuleSpecifiers(code);

  // Determine owning layer (e.g. 'src/core')
  const parts = rel.split('/');
  const layer = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : rel;
  const forbiddenTargets = LAYER_FORBID_TARGETS[layer] || null;

  for (const spec of specs) {
    if (spec.startsWith('.')) {
      const resolved = path.resolve(path.dirname(file), spec);
      const targetRel = path.relative(ROOT, resolved).split(path.sep).join('/');
      const targetParts = targetRel.split('/');
      const targetSubdir = targetParts[0] === 'src' && targetParts.length >= 2 ? targetParts[1] : null;
      if (forbiddenTargets && targetSubdir && forbiddenTargets.has(targetSubdir)) {
        console.error(`  [FAIL] ${rel} violates unidirectional import rule: "${spec}" -> ${targetRel}`);
        errors += 1;
      }
      if (rel === 'src/input/index.js' && (targetRel.includes('/2d/') || targetRel.endsWith('/controls.js'))) {
        console.error(`  [FAIL] ${rel} must not statically import 2D controls ("${spec}"); keep them in fizzjs/input/2d`);
        errors += 1;
      }
    } else if (spec === 'fizzjs' || spec.startsWith('fizzjs/')) {
      const targetSubdir = spec === 'fizzjs' ? '2d' : spec.slice('fizzjs/'.length).split('/')[0];
      if (forbiddenTargets && forbiddenTargets.has(targetSubdir)) {
        console.error(`  [FAIL] ${rel} violates unidirectional self-import rule: "${spec}"`);
        errors += 1;
      } else {
        console.error(`  [FAIL] ${rel} should use relative imports inside src/, not bare self-import "${spec}"`);
        errors += 1;
      }
    } else {
      console.error(`  [FAIL] ${rel} imports forbidden external dependency "${spec}"`);
      errors += 1;
    }
  }
}

// Workspace packages may only import relative modules or fizzjs / fizzjs/*
const pkgSrcDirs = ['packages/motion/src', 'packages/effects/src', 'packages/rig/src', 'packages/host-minigame/src'];
for (const dir of pkgSrcDirs) {
  for (const file of listJsFiles(dir)) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const spec of extractModuleSpecifiers(code)) {
      if (!spec.startsWith('.') && spec !== 'fizzjs' && !spec.startsWith('fizzjs/')) {
        console.error(`  [FAIL] ${rel} imports forbidden external dependency "${spec}"`);
        errors += 1;
      }
    }
  }
}

console.log('Checking package manifests, zero runtime deps, exports, and .d.ts syntax...');
const pkgJsonPaths = [
  'package.json',
  'packages/motion/package.json',
  'packages/effects/package.json',
  'packages/rig/package.json',
  'packages/host-minigame/package.json',
];
for (const relPkg of pkgJsonPaths) {
  const absPkg = path.join(ROOT, relPkg);
  const pkgDir = path.dirname(absPkg);
  const pkg = JSON.parse(fs.readFileSync(absPkg, 'utf8'));
  if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
    console.error(`  [FAIL] ${relPkg} must have zero runtime dependencies`);
    errors += 1;
  }
  const exportsObj = pkg.exports || {};
  for (const [subpath, target] of Object.entries(exportsObj)) {
    const importPath = typeof target === 'string' ? target : target.import;
    const typesPath = typeof target === 'object' ? target.types : null;
    if (!importPath || !fs.existsSync(path.join(pkgDir, importPath))) {
      console.error(`  [FAIL] ${relPkg} export "${subpath}" missing import file: ${importPath}`);
      errors += 1;
    }
    if (!typesPath || !fs.existsSync(path.join(pkgDir, typesPath))) {
      console.error(`  [FAIL] ${relPkg} export "${subpath}" missing types file: ${typesPath}`);
      errors += 1;
    }
  }
}

const allDtsFiles = [
  ...listFilesRecursive('src', '.d.ts'),
  ...listFilesRecursive('packages/motion/src', '.d.ts'),
  ...listFilesRecursive('packages/effects/src', '.d.ts'),
  ...listFilesRecursive('packages/rig/src', '.d.ts'),
  ...listFilesRecursive('packages/host-minigame/src', '.d.ts'),
];
for (const dts of allDtsFiles) {
  const rel = path.relative(ROOT, dts).split(path.sep).join('/');
  const text = fs.readFileSync(dts, 'utf8');
  if (/extends\s+import\s*\(/.test(text)) {
    console.error(`  [FAIL] ${rel} uses invalid "extends import(...)" syntax; use static import instead`);
    errors += 1;
  }
}

console.log('Checking tiered gzip bundle budgets...');
for (const tier of BUDGETS_GZIP) {
  const files = [];
  for (const dir of tier.dirs) {
    files.push(...listJsFiles(dir));
  }
  for (const relFile of tier.files || []) {
    files.push(path.join(ROOT, relFile));
  }
  const combined = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const rawBytes = Buffer.byteLength(combined, 'utf8');
  const gzipBytes = zlib.gzipSync(combined, { level: 9 }).length;
  const ok = gzipBytes <= tier.maxBytes;
  const status = ok ? 'OK' : 'FAIL';
  console.log(
    `  [${status}] ${tier.name}: ${(gzipBytes / 1024).toFixed(2)} KiB gzip / ${(rawBytes / 1024).toFixed(2)} KiB raw (budget <= ${(tier.maxBytes / 1024).toFixed(0)} KiB)`,
  );
  if (!ok) errors += 1;
}

if (errors > 0) {
  console.error(`\nContract check failed with ${errors} error(s).`);
  process.exit(1);
}

console.log('\nAll zero-DOM contract, import-graph, declaration & bundle budget checks passed.');
