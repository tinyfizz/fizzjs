// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import path from 'node:path';
import assert from 'node:assert/strict';
import { rolldown } from 'rolldown';
import { gzipSync } from 'node:zlib';

export async function buildTarget(target, modules, { freeze = false, failSetup = false } = {}) {
  const entry = ['little', 'headless', 'minigame'].includes(target) ? path.resolve('scripts/fixtures', target + '.mjs')
    : path.resolve('skills/fizzjs/assets/platform-game', target + '.mjs');
  const bundle = await rolldown({
    input: entry,
    // Change only the isolated negative-control builds.
    plugins: freeze || failSetup ? [{
      name: 'view-fault',
      transform(code, file) {
        if (file !== entry) return;
        if (failSetup) {
          const anchor = "app.track(app.on('resize',";
          assert.ok(code.includes(anchor), 'Expected a renderer with a resize subscription');
          return code.replace(anchor, 'host.failSetup(); ' + anchor);
        }
        const frozen = code.replace(/(?:game\.)?state\.target/g, '1');
        assert.notEqual(frozen, code, 'Expected a renderer target lookup');
        return frozen;
      },
    }] : [],
    resolve: {
      modules: [modules, path.resolve('node_modules')],
      conditionNames: ['production', 'browser', 'import', 'default'],
    },
  });
  try {
    const { output } = await bundle.generate({ format: 'esm', minify: true });
    assert.equal(output.length, 1);
    const [chunk] = output;
    assert.ok(!chunk.imports.length && !chunk.dynamicImports.length);
    const files = Object.keys(chunk.modules).map((name) => name.split(path.sep).join('/'));
    for (const [name, expected] of [
      ['/three/build/', ['three']], ['/leafer-ui/dist/', ['leafer']], ['/littlejsengine/dist/', ['little']],
      ['/src/2d/', ['canvas', 'minigame']], ['/src/host/web.js', []],
      ['/src/host/headless.js', ['headless']], ['/packages/host-minigame/src/index.js', ['minigame']],
    ]) {
      assert.equal(files.some((file) => file.includes(name)), expected.includes(target), target + ' dependency ' + name);
    }
    if (!freeze && !failSetup) console.log(target, 'entry excluding art', gzipSync(chunk.code, { level: 9 }).length, 'bytes gzip');
    return chunk.code;
  } finally {
    await bundle.close();
  }
}
