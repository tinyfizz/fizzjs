// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { checkResources } from './agent-resources.mjs';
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
    for (const [, href] of html.matchAll(/href="https:\/\/fizzjs\.tinyfizz\.com\/([^"?#]*)/g)) {
      assert.ok(fs.existsSync(path.join(root, 'dist/site', href)), `${file}: missing hosted resource ${href}`);
    }
  }
}

function checkSkills() {
  checkResources(root);
  const entry = read(`${skill}/SKILL.md`);
  assert.match(entry, /^---\nname: fizzjs\ndescription: .+\n---/);
  for (const file of references) assert.ok(entry.includes(file.slice(skill.length + 1)), `Unlinked skill reference: ${file}`);
  execFileSync(process.execPath, [`${skill}/assets/tap-game/verify.mjs`], { cwd: root, stdio: 'inherit' });
}

function runModule(code) {
  execFileSync(process.execPath, ['--input-type=module'], { input: code, cwd: root, stdio: ['pipe', 'inherit', 'inherit'] });
}

async function checkExamples() {
  let count = 0;
  const files = ['README.md', 'README.zh-CN.md', 'REFERENCE.md', 'packages/rig/README.md', ...references, ...guides];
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
      count++;
    }
  }
  console.log(`Parsed ${count} JS/TS blocks and checked package imports.`);

  // Swap only the browser bootstrap. Execute the guide's actual scene and tap handlers.
  for (const page of ['getting-started', 'character-animation']) {
    const blocks = [...read(`docs/en/${page}.md`).matchAll(/```js\n([\s\S]*?)```/g)];
    const source = blocks.find(([, code]) => code.includes('document.createElement'))[1];
    const game = source.replace(/const canvas = document\.createElement[\s\S]*?document\.body\.appendChild\(canvas\);/, '')
      .replace('createWebHost({ canvas })', 'createHeadlessHost({ width: 360, height: 780 })');
    const interaction = page === 'getting-started'
      ? `assert.ok(tapNode(app, mascot));
         assert.equal(scoreText.text, 'Score: 1');
         assert.ok(tapNode(app, resetBtn));
         assert.equal(scoreText.text, 'Score: 0');`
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
  console.log('Headless guide and skill interactions passed.');
}

const checks = { docs: checkDocs, skills: checkSkills, examples: checkExamples };
const mode = process.argv[2];
assert.ok(Object.hasOwn(checks, mode), 'Expected docs, skills or examples');
await checks[mode]();
