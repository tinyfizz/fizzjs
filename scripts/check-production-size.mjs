// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { buildTarget } from './platform-build.mjs';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { rolldown } from 'rolldown';
import { extensionCatalog } from './workspaces.mjs';

const tiers = [
  ['simulation only', ['core'], 7, "export { createApp } from 'fizzjs/core';"],
  ['core', ['core'], 7],
  ['input', ['input'], 2],
  ['geometry', ['geometry'], 3],
  ['core + 2d', ['core', '2d'], 22],
  ['core + 2d + juice + web', ['core', '2d', 'juice', 'host/web'], 28],
];

const unused = ['fizzjs/geometry', ...extensionCatalog(process.cwd())
  .filter((entry) => entry.kind !== 'bridge').flatMap(({ entries }) => entries.map(({ entry }) => entry))];
tiers.push(['core with unused extensions', ['core'], 7, [
  "export * from 'fizzjs/core';",
  ...unused.map((name, index) => "import * as unused" + index + " from '" + name + "';"),
].join('\n')]);
let coreBytes;
for (const [label, paths, limit, selection] of tiers) {
  const id = path.resolve('fizz-size-entry.js');
  const bundle = await rolldown({
    input: id,
    plugins: [{
      name: 'fizz-size',
      resolveId(source) { if (source === id) return id; },
      load(source) {
        if (source === id) return selection ?? paths.map((key) => `export * from 'fizzjs/${key}';`).join('\n');
      },
    }],
  });
  try {
    const { output } = await bundle.generate({ format: 'esm', minify: true });
    assert.equal(output.length, 1);
    const [chunk] = output;
    assert.ok(chunk.exports.length && !chunk.imports.length && !chunk.dynamicImports.length);
    for (const file of Object.keys(chunk.modules)) {
      const rel = path.relative(process.cwd(), file).split(path.sep).join('/');
      assert.ok(file === id || paths.some((key) => rel.startsWith('src/' + key + '/') || rel === 'src/' + key + '.js'),
        label + ' pulled in ' + rel);
    }
    const bytes = gzipSync(chunk.code, { level: 9 }).length;
    if (label === 'core') coreBytes = bytes;
    if (label === 'core with unused extensions') assert.equal(bytes, coreBytes);
    console.log(label, (bytes / 1024).toFixed(2), '/', limit, 'KiB minified gzip');
    assert.ok(bytes <= limit * 1024, label + ' exceeds production budget');
  } finally {
    await bundle.close();
  }
}

await buildTarget('canvas', path.resolve('node_modules'));
