// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const ZERO_DOM_DIRS = ['src/core', 'src/2d', 'src/juice', 'src/input', 'src/storage', 'src/dnd', 'src/physics', 'src/poster', 'src/audio-synth', 'src/i18n', 'src/monetize', 'src/ui', 'src/grid', 'src/fsm'];
const ZERO_DOM_FILES = ['src/host/minigame.js'];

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
];

const BUDGETS_GZIP = [
  { name: 'core (unminified source)', dirs: ['src/core'], maxBytes: 8 * 1024 },
  { name: 'core + 2d (unminified source)', dirs: ['src/core', 'src/2d'], maxBytes: 22 * 1024 },
  {
    name: 'core + 2d + juice + web host (unminified source)',
    dirs: ['src/core', 'src/2d', 'src/juice'],
    files: ['src/host/web.js'],
    maxBytes: 35 * 1024,
  },
];

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function listJsFiles(relDir) {
  const fullDir = path.join(ROOT, relDir);
  if (!fs.existsSync(fullDir)) return [];
  return fs
    .readdirSync(fullDir)
    .filter((f) => f.endsWith('.js'))
    .sort()
    .map((f) => path.join(fullDir, f));
}

let errors = 0;

const HOST_ALLOWED_RULES = new Set(['requestAnimationFrame', 'setTimeout']);

console.log('Checking zero-DOM & Canvas 2D contract rules...');
const coreEngineFiles = ZERO_DOM_DIRS.flatMap((dir) => listJsFiles(dir));
for (const file of coreEngineFiles) {
  const raw = fs.readFileSync(file, 'utf8');
  const code = stripComments(raw);
  for (const rule of FORBIDDEN_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(code)) {
      console.error(`  [FAIL] ${path.relative(ROOT, file)} violates "${rule.name}"`);
      errors += 1;
    }
  }
}

for (const relFile of ZERO_DOM_FILES) {
  const file = path.join(ROOT, relFile);
  if (!fs.existsSync(file)) continue;
  const raw = fs.readFileSync(file, 'utf8');
  const code = stripComments(raw);
  for (const rule of FORBIDDEN_PATTERNS) {
    if (HOST_ALLOWED_RULES.has(rule.name)) continue;
    rule.regex.lastIndex = 0;
    if (rule.regex.test(code)) {
      console.error(`  [FAIL] ${relFile} violates "${rule.name}"`);
      errors += 1;
    }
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
    `  [${status}] ${tier.name}: ${(gzipBytes / 1024).toFixed(2)} KB gzip / ${(rawBytes / 1024).toFixed(2)} KB raw (budget <= ${(tier.maxBytes / 1024).toFixed(0)} KB)`,
  );
  if (!ok) errors += 1;
}

if (errors > 0) {
  console.error(`\nContract check failed with ${errors} error(s).`);
  process.exit(1);
}

console.log('\nAll zero-DOM contract & bundle budget checks passed.');
