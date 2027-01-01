// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { checkSignatures } from './example-types.mjs';
import { checkResources } from './agent-resources.mjs';
import { workspaceDirs } from './workspaces.mjs';
import { locales } from './site-locales.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const skill = 'skills/fizzjs';
const references = fs.readdirSync(path.join(root, skill, 'references')).map((file) => `${skill}/references/${file}`);
const guides = Object.keys(locales).flatMap((lang) =>
  fs.readdirSync(path.join(root, 'docs', lang)).map((file) => `docs/${lang}/${file}`));

function checkDocs() {
  checkResources(path.join(root, 'dist/site'), true);
  const full = read('dist/site/llms-full.txt');
  for (const file of ['REFERENCE.md', `${skill}/SKILL.md`, ...references, ...guides.filter((f) => f.startsWith('docs/en/'))]) {
    assert.ok(full.includes(`## ${file}\n`), `Missing from llms-full.txt: ${file}`);
  }
  for (const file of guides) {
    const html = read('dist/site/' + file.slice(5).replace(/\.md$/, '.html'));
    if (/\/(architecture|comparison)\.md$/.test(file)) {
      assert.ok(!html.includes('fizzjs:budgets') && html.includes('<th>gzip (KiB)</th>'), file + ' budget table');
    }
    if (/\/(architecture|api-design)\.md$/.test(file)) {
      for (const term of ['createSimulationStep', 'unhandledPointerDown', 'tickEnd', 'inputMode']) {
        assert.ok(html.includes(term), file + ' missing simulation contract ' + term);
      }
      if (file.endsWith('/api-design.md')) assert.ok(html.includes('onFocus'), file + ' missing focus subscription');
    }
    if (file.endsWith('/architecture.md')) {
      assert.ok(!html.includes('fizzjs:entries') && html.includes('<td><code>@tinyfizz/fizzjs-host-minigame/douyin-station</code></td>'), file + ' entry table');
      for (const term of ['createMountScope', 'planId', 'artifactId', 'bridge-delivery.md', 'pointerInput', 'getRenderChildren', 'select-modules.mjs',
        'advanceTicks', 'tickCount', 'droppedMs', 'baseTimeScale', 'rng.fork', 'keyboardInput', 'AppEvents',
        'SceneLike.update', 'temporary', 'probe.json', 'keep-engine', 'verified', 'blocked', 'simulated',
        'platform-game/three.mjs', 'platform-game/leafer.mjs', 'platform-game/canvas.mjs']) {
        assert.ok(html.includes(term), file + ' missing integration guidance for ' + term);
      }
    }
    for (const [, href] of html.matchAll(/href="https:\/\/fizzjs\.tinyfizz\.com\/([^"?#]*)/g)) {
      assert.ok(fs.existsSync(path.join(root, 'dist/site', href)), `${file}: missing hosted resource ${href}`);
    }
  }
}

function checkSkills() {
  checkResources(root);
  execFileSync(process.execPath, ['scripts/compile-character-schemas.mjs', '--check'], { cwd: root, stdio: 'inherit' });
  for (const name of ['rig-manifest', 'animation-clip', 'character-art', 'character-check']) {
    const file = `schemas/${name}.schema.json`;
    assert.equal(read(`${skill}/assets/${file}`), read(file), 'Outdated portable schema ' + file);
  }
  const entry = read(`${skill}/SKILL.md`);
  assert.match(entry, /^---\nname: fizzjs\ndescription: .+\n---/);
  for (const file of references) assert.ok(entry.includes(file.slice(skill.length + 1)), `Unlinked skill reference: ${file}`);
  const templates = `${skill}/assets/templates`;
  execFileSync(process.execPath, [
    `${skill}/scripts/check-api.mjs`, `${skill}/assets/tap-game/scene.mjs`,
    `${skill}/scripts/check-character.mjs`, `${skill}/scripts/character-worker.mjs`, `${skill}/assets/character-slots/scene.mjs`,
    `${skill}/assets/character-slots/web.mjs`, `${skill}/assets/bounce-scene.mjs`,
    `${skill}/scripts/acceptance.mjs`, `${skill}/assets/tap-game/verify.mjs`,
    ...fs.readdirSync(path.join(root, templates)).filter((name) => name.endsWith('.mjs')).map((name) => `${templates}/${name}`),
  ], { cwd: root, stdio: 'inherit' });
  execFileSync(process.execPath, [`${skill}/assets/tap-game/verify.mjs`], { cwd: root, stdio: 'inherit' });
}

function runModule(code) {
  execFileSync(process.execPath, ['--input-type=module'], { input: code, cwd: root, stdio: ['pipe', 'inherit', 'inherit'] });
}

async function checkExamples() {
  let count = 0;
  const snippets = [];
  const guidesByPackage = workspaceDirs(root).filter((dir) => dir.startsWith('packages/')).map((dir) => dir + '/README.md');
  const files = ['README.md', 'README.zh-CN.md', 'REFERENCE.md', ...guidesByPackage, ...references, ...guides];
  for (const file of files) {
    for (const [, language, source] of read(file).matchAll(/^```(js|ts|javascript)\n([\s\S]*?)^```/gm)) {
      const block = ts.createSourceFile(file + (language === 'ts' ? '.ts' : '.js'), source, ts.ScriptTarget.Latest);
      for (const error of block.parseDiagnostics) assert.fail(`${file}: ${error.messageText}`);
      for (const node of block.statements.filter(ts.isImportDeclaration)) {
        const specifier = node.moduleSpecifier.text;
        if (specifier.startsWith('.')) continue;
        const mod = await import(specifier);
        const bindings = node.importClause?.namedBindings;
        if (bindings && ts.isNamedImports(bindings)) {
          for (const part of bindings.elements) {
            const key = (part.propertyName || part.name).text;
            assert.ok(Object.hasOwn(mod, key), `${file}: missing export ${specifier}#${key}`);
          }
        }
      }
      snippets.push({ file, source });
      count++;
    }
  }
  checkSignatures(root, snippets);
  console.log(`Parsed ${count} JS/TS blocks and checked imports and API arguments.`);

  // Swap only the browser bootstrap. Execute the guide's actual scene and tap handlers.
  for (const { file, source } of snippets.filter((s) => s.source.includes('document.createElement'))) {
    const game = source.replace(/const canvas = document\.createElement[\s\S]*?document\.body\.appendChild\(canvas\);/, '')
      .replace('createWebHost({ canvas })', 'createHeadlessHost({ width: 360, height: 780 })');
    const target = file.startsWith('README') ? 'orb' : 'mascot';
    const interaction = !file.endsWith('character-animation.md')
      ? `assert.ok(tapNode(app, ${target}));
         assert.equal(score, ${target === 'orb' ? 10 : 1});
         assert.ok(scoreText.text.endsWith(String(score)));
         assert.ok(tapNode(app, resetBtn));
         assert.equal(score, 0);
         assert.ok(scoreText.text.endsWith('0'));`
      : `assert.ok(tapNode(app, body));
         for (let i = 0; i < 18; i++) app.host.advanceFrame(16);
         assert.ok(rig.getBone('body').y < 0);
         for (let i = 0; i < 20; i++) app.host.advanceFrame(16);
         assert.equal(poses.isPlaying, false);
         assert.equal(rig.getBone('body').y, 0);`;
    runModule(`import assert from 'node:assert/strict';
      import { createHeadlessHost, tapNode } from 'fizzjs/host/headless';
      ${game}
      app.host.advanceFrame(16);
      ${interaction}
      app.destroy();`);
  }

  const example = read(`${skill}/references/character-animation.md`).split('```js\n')[1].split('```')[0];
  runModule(`import assert from 'node:assert/strict';
    import { createApp } from 'fizzjs/core';
    import { createHeadlessHost } from 'fizzjs/host/headless';
    import { Scene2D, Circle2D } from 'fizzjs/2d';
    ${example}
    const app = createApp({ host: createHeadlessHost(), seed: 42 });
    const scene = new Scene2D();
    app.mount(scene);
    const { rig, poses, blink } = addCharacter(app, scene,
      ${read(skill + '/assets/character.json')}, ${read(skill + '/assets/nod.json')},
      () => new Circle2D({ radius: 10 }));
    assert.ok(blink);
    for (let i = 0; i < 10; i++) app.step(20);
    assert.ok(rig.getBone('head').rotation > 0.15);
    for (let i = 0; i < 11; i++) app.step(20);
    assert.equal(poses.isPlaying, false);
    app.destroy();`);
  const slots = snippets.find((s) => s.file.endsWith('/character-slots.md')).source;
  runModule(`import assert from 'node:assert/strict';
    import { createApp } from 'fizzjs/core';
    import { Scene2D } from 'fizzjs/2d';
    import { createCharacterHost } from './skills/fizzjs/scripts/check-character.mjs';
    const { host } = createCharacterHost();
    const app = createApp({ host, designWidth: 400, designHeight: 420 });
    const scene = new Scene2D();
    ${slots.replace('./scene.mjs', './skills/fizzjs/assets/character-slots/scene.mjs')}
    app.mount(scene);
    app.step(16);
    assert.deepEqual(actor.snapshot(), { expression: 'laugh', accessory: 'crown' });
    assert.ok(actor.poses.isPlaying);
    app.destroy();`);
  const rigExample = snippets.find((s) => s.file === 'packages/rig/README.md').source;
  runModule(`import assert from 'node:assert/strict';
    import { Scene2D } from 'fizzjs/2d';
    const scene = new Scene2D();
    ${rigExample}
    rig.tick(180);
    assert.equal(rig.getBone('tail').rotation, 0.25);
    scene.dispose();`);
  const harness = snippets.find((s) => s.file.endsWith('/testing.md')).source;
  runModule(harness.replace('./idle.mjs', './skills/fizzjs/assets/templates/idle.mjs')
    .replace('./acceptance.mjs', './skills/fizzjs/scripts/acceptance.mjs'));
  console.log('Headless guide and skill interactions passed.');
}

const checks = { docs: checkDocs, skills: checkSkills, examples: checkExamples };
const mode = process.argv[2];
assert.ok(Object.hasOwn(checks, mode), 'Expected docs, skills or examples');
await checks[mode]();
