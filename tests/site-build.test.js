// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { runInNewContext } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const languages = ['en', 'zh-CN', 'ja', 'ko', 'es', 'pt-BR'];
const root = fileURLToPath(new URL('../', import.meta.url));

function buildSite(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-site-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tmp, 'scripts'));
  for (const file of ['build-site.mjs', 'site-locales.mjs']) {
    fs.copyFileSync(path.join(root, 'scripts', file), path.join(tmp, 'scripts', file));
  }
  fs.copyFileSync(path.join(root, 'package.json'), path.join(tmp, 'package.json'));
  for (const name of ['assets', 'docs', 'examples', 'src', 'packages', 'schemas', 'skills']) {
    fs.symlinkSync(path.join(root, name), path.join(tmp, name), 'junction');
  }
  for (const file of ['llms.txt', 'REFERENCE.md']) {
    fs.copyFileSync(path.join(root, file), path.join(tmp, file));
  }
  execFileSync(process.execPath, ['scripts/build-site.mjs'], { cwd: tmp });
  return path.join(tmp, 'dist/site');
}

test('Built showcase resolves every import map entry inside the deployed demo', (t) => {
  const demo = path.join(buildSite(t), 'demo');
  const html = fs.readFileSync(path.join(demo, 'index.html'), 'utf8');
  assert.match(html, /<a class="home-link" href="\.\.\/index\.html">/);
  assert.ok(fs.existsSync(path.resolve(demo, '../index.html')));
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
  assert.ok(imports['@tinyfizz/fizzjs-rig']);
  for (const [name, specifier] of Object.entries(imports)) {
    const file = path.resolve(demo, specifier);
    assert.ok(file.startsWith(demo + path.sep), name);
    assert.ok(fs.statSync(file).isFile(), name);
  }
});

test('Rig package and controllers are discoverable in both guides and all locales', () => {
  for (const file of ['REFERENCE.md', 'skills/fizzjs/SKILL.md', ...languages.map((code) => `docs/${code}/architecture.md`)]) {
    const guide = fs.readFileSync(path.join(root, file), 'utf8');
    for (const name of ['@tinyfizz/fizzjs-rig', 'createRigFromManifest', 'Rig2D', 'PosePlayer', 'SpringFollow', 'LookAt2D', 'BlinkController']) {
      assert.ok(guide.includes(name), `${file} is missing ${name}`);
    }
  }
});

test('Every locale has matching pages, working relative links and a page-preserving switch', (t) => {
  const site = buildSite(t);
  const pages = ['home.html', ...fs.readdirSync(path.join(root, 'docs/en')).map((file) => file.replace('.md', '.html'))];
  for (const code of languages) {
    for (const file of pages) {
      const dir = path.join(site, code);
      const html = fs.readFileSync(path.join(dir, file), 'utf8');
      assert.ok(html.includes(`<html lang="${code}"`));
      assert.ok(html.includes(`demo/?lang=${code}"`));
      assert.ok(html.includes(`value="${code}" selected`));
      assert.doesNotMatch(html, /undefined|github\.com\/tinyfizz\/fizzjs\/blob\/main\/REFERENCE\.html/);
      const handler = html.match(/onchange="([^"]+)"/)[1];
      for (const target of languages) {
        assert.ok(html.includes(`hreflang="${target}" href="https://fizzjs.tinyfizz.com/${target}/${file}"`));
        const location = {};
        runInNewContext(handler, { location, value: target });
        assert.equal(location.href, `../${target}/${file}`);
      }
      for (const [, url] of html.matchAll(/href="([^"]+)"/g)) {
        if (url.startsWith('https:')) continue;
        if (url.startsWith('#')) assert.ok(html.includes(`id="${url.slice(1)}"`), url);
        else assert.ok(fs.existsSync(path.resolve(dir, url.split(/[?#]/)[0])), url);
      }
    }
  }
});

test('Landing locale respects query, saved choice, regional browser tags and English fallback', (t) => {
  const html = fs.readFileSync(path.join(buildSite(t), 'index.html'), 'utf8');
  const boot = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  function detect(search, saved, languages) {
    let destination;
    const location = { search, hash: '', replace(url) { destination = url; } };
    const localStorage = { getItem: () => saved, setItem() {} };
    runInNewContext(boot, { URLSearchParams, location, localStorage, navigator: { languages } });
    return destination;
  }
  assert.equal(detect('?lang=ko-KR', 'ja', ['en']), 'ko/home.html?lang=ko-KR');
  assert.equal(detect('', 'ja', ['en']), 'ja/home.html');
  assert.equal(detect('', null, ['fr', 'pt-PT']), 'pt-BR/home.html');
  assert.equal(detect('', null, ['es-MX']), 'es/home.html');
  assert.equal(detect('', null, ['zh-Hans']), 'zh-CN/home.html');
  assert.equal(detect('', null, ['fr']), 'en/home.html');
});

test('Localized guides keep the canonical code examples and diagrams', () => {
  function examples(lang, page) {
    const md = fs.readFileSync(path.join(root, 'docs', lang, page), 'utf8');
    return md.match(/```[\s\S]*?```/g);
  }
  for (const page of ['getting-started.md', 'architecture.md', 'api-design.md', 'character-animation.md']) {
    const canonical = examples('en', page);
    const translations = page === 'character-animation.md' ? languages.slice(1) : languages.slice(2);
    for (const lang of translations) {
      assert.deepEqual(examples(lang, page), canonical, `${lang}/${page}`);
    }
  }
});
