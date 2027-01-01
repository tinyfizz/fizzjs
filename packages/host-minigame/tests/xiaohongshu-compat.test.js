// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

test('Xiaohongshu rejects an older WebHost and disposes its resources', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'fizz-xhs-compat-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sdk = join(dir, 'node_modules/fizzjs');
  mkdirSync(sdk, { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  writeFileSync(join(sdk, 'package.json'), '{"type":"module","exports":{"./host/web":"./web.js"}}');
  writeFileSync(join(sdk, 'web.js'), 'export function createWebHost() { return { dispose() { globalThis.__fizzXhsDisposed++; } }; }');
  copyFileSync(fileURLToPath(new URL('../src/xiaohongshu.js', import.meta.url)), join(dir, 'xiaohongshu.js'));
  globalThis.__fizzXhsDisposed = 0;
  try {
    const { createXiaohongshuHost } = await import(pathToFileURL(join(dir, 'xiaohongshu.js')).href);
    assert.throws(() => createXiaohongshuHost({ canvas: {} }), /requires fizzjs >=0\.10\.0 <0\.11\.0/);
    assert.equal(globalThis.__fizzXhsDisposed, 1);
  } finally {
    delete globalThis.__fizzXhsDisposed;
  }
});
