// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
import { buildBridge } from './bridge-build.mjs';

const [host, targetNames, disabled] = process.argv.slice(2);
const targets = JSON.parse(targetNames);
const providers = JSON.parse(disabled);
const name = targets[0].split('/').slice(0, targets[0].startsWith('@') ? 2 : 1).join('/');
const dir = path.resolve('node_modules', name);
const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
const input = targets.map((entry) => path.join(dir, pkg.exports['.' + entry.slice(name.length)].import));
await buildBridge(input, path.join(dir, 'src'));

const entry = path.resolve('exercise.mjs');
fs.writeFileSync(entry, [
  ...targets.map((target, index) => 'import * as entry' + index + ' from ' + JSON.stringify(target) + ';'),
  "import { verifyPeer } from './peer-consumer.mjs';",
  ...providers.map((_, index) => "import { verifyPeer as fault" + index + " } from './fault-" + index + ".mjs';"),
  'export async function exercise() {',
  "  if (await verifyPeer() !== true) throw new Error('Bridge failed its positive control');",
  '  const controls = [' + providers.map((_, index) => 'fault' + index).join(',') + '];',
  '  const names = ' + disabled + ';',
  '  for (const [index, action] of controls.entries()) {',
  '    let result;',
  '    try { result = await action(); } catch { continue; }',
  "    if (result === true) throw new Error('Inactive provider passed: ' + names[index]);",
  '  }',
  '  return [' + targets.map((_, index) => 'Object.keys(entry' + index + ')').join(',') + '];',
  '}',
].join('\n'));

async function browserExercise() {
  const { chromium } = await import('playwright-core');
  const bundle = await rolldown({ input: entry, platform: 'browser' });
  const files = new Map();
  try {
    const { output } = await bundle.generate({ format: 'esm', entryFileNames: 'entry.mjs' });
    for (const chunk of output) if (chunk.type === 'chunk') files.set('/' + chunk.fileName, chunk.code);
  } finally {
    await bundle.close();
  }
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    const origin = 'https://bridge.test';
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
      if (!files.has(url.pathname)) return route.abort();
      return route.fulfill({ contentType: 'text/javascript', body: files.get(url.pathname) });
    });
    await page.goto(origin);
    return await page.evaluate(async () => (await import('/entry.mjs')).exercise());
  } finally {
    await browser.close();
  }
}

const keys = host === 'web' ? await browserExercise() : await (await import(pathToFileURL(entry))).exercise();
fs.writeFileSync('exports.json', JSON.stringify(keys));
