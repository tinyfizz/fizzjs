// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { games } from '../skills/fizzjs/assets/templates/catalog.mjs';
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
  for (const file of ['build-site.mjs', 'site-locales.mjs', 'workspaces.mjs']) {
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

test('The AI skills guide covers all ten template sources across all locales and omits public starters links', (t) => {
  const site = buildSite(t);
  const dir = path.join(site, 'starters');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.ok(fs.statSync(path.join(dir, 'frame-sampler.mjs')).isFile());
  assert.ok(html.includes('../skills/fizzjs/assets/templates/catalog.mjs'));
  assert.ok(fs.existsSync(path.join(site, 'skills/fizzjs/assets/templates/catalog.mjs')));
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
  for (const specifier of Object.values(imports)) {
    assert.ok(fs.statSync(path.resolve(dir, specifier)).isFile(), specifier);
  }
  const expectedFiles = games.map(({ id }) => (id === 'tap-game' ? 'tap-game/scene.mjs' : `templates/${id}.mjs`)).sort();
  for (const lang of languages) {
    const guide = fs.readFileSync(path.join(site, lang, 'index.html'), 'utf8');
    assert.ok(guide.includes('href="ai-skills.html"'), lang);
    assert.ok(!guide.includes('../starters/'), `${lang}/index.html should not link to starters`);
    const skills = fs.readFileSync(path.join(site, lang, 'ai-skills.html'), 'utf8');
    assert.ok(!skills.includes('../starters/'), `${lang}/ai-skills.html should not link to starters`);
    assert.ok(skills.includes('install.mjs') && skills.includes('--update') && skills.includes('--check'), lang);
    const sources = [...skills.matchAll(/href="\.\.\/skills\/fizzjs\/assets\/((?:tap-game\/scene|templates\/[a-z0-9-]+)\.mjs)"/g)]
      .map(([, file]) => file)
      .sort();
    assert.deepEqual(sources, expectedFiles, lang);
  }
});

test('Both character previews resolve their modules and all six guides link to localized controls', (t) => {
  const site = buildSite(t);
  const assets = 'skills/fizzjs/assets/character-slots';
  const read = (file) => fs.readFileSync(path.join(site, file), 'utf8');
  for (const route of ['character-slots', assets]) {
    const html = read(`${route}/index.html`);
    const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
    for (const entry of Object.values(imports)) {
      assert.ok(fs.existsSync(path.resolve(site, route, entry)), entry);
    }
    for (const file of ['scene.mjs', 'web.mjs']) {
      const target = path.join(site, assets, file);
      assert.ok(fs.existsSync(target));
      assert.ok(html.includes(path.relative(path.join(site, route), target).split(path.sep).join('/')));
    }
  }
  assert.equal(fs.readdirSync(path.join(site, assets)).filter((file) => file.endsWith('.png')).length, 9);
  for (const lang of languages) {
    for (const page of ['index', 'character-animation']) {
      const html = read(`${lang}/${page}.html`);
      assert.ok(html.includes(`href="../character-slots/?lang=${lang}"`), `${lang}/${page}`);
      const folder = path.join(root, 'docs', lang);
      const source = fs.readFileSync(path.join(folder, page + '.md'), 'utf8');
      assert.ok(source.includes(`https://fizzjs.tinyfizz.com/character-slots/?lang=${lang}`));
      for (const [, target] of source.matchAll(/\]\(([^)]+character-slots\/[^)]+)\)/g)) {
        if (!target.startsWith('https://')) assert.ok(fs.statSync(path.resolve(folder, target)).isFile());
      }
      if (page === 'character-animation') {
        for (const file of ['scene.mjs', 'character-art.json', 'character-check.json']) {
          assert.ok(source.includes(`../../${assets}/${file}`));
          assert.ok(html.includes(`href="../${assets}/${file}"`));
        }
        for (const token of ['check:character', '--entry', 'test:character-browser', 'sync-art.mjs', 'test:consumer-browser', 'report.json', 'minRange', 'clipTimeMs', 'CHARACTER_PERIOD_MISMATCH',
          'character-art.schema.json', 'character-check.schema.json', 'maxClosedRatio']) {
          assert.ok(html.includes(token), lang + ' missing ' + token);
        }
      }
    }
  }
  assert.ok(read('llms-full.txt').includes('export function createCharacter('));
});
