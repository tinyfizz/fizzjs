import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function checkCharacterConsumer(root, run, browserTest) {
  // This script runs inside the isolated installed consumer, using its own SDK.
  fs.writeFileSync(path.join(root, 'local-art.mjs'), `
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { Scene2D } from 'fizzjs/2d';
import { createMinigameHost } from '@tinyfizz/fizzjs-host-minigame';
globalThis.URL = undefined;
const { parts, preloadTextures, createCharacter } = await import('./custom hero/scene.mjs');
const files = Object.fromEntries(Object.entries(parts).map(([key, part]) => [key, 'pkg/images/' + part.file]));
const base = createHeadlessHost({ width: 400, height: 420 });
const requests = [];
const host = createMinigameHost({
  canvas: base.canvas,
  api: {
    getSystemInfoSync: () => ({ windowWidth: 400, windowHeight: 420, pixelRatio: 1 }),
    createImage: () => ({
      set src(value) {
        const part = parts[Object.keys(files).find((key) => files[key] === value)];
        requests.push(value);
        this.width = part.width * 2;
        this.height = part.height * 2;
        queueMicrotask(() => this.onload());
      },
    }),
  },
});
const app = createApp({ host, designWidth: 400, designHeight: 420 });
const [a, b] = await Promise.all([preloadTextures(app, files), preloadTextures(app, files)]);
assert.deepEqual(requests.sort(), Object.values(files).sort());
for (const key of Object.keys(parts)) assert.equal(a[key], b[key]);
const scene = new Scene2D();
const left = createCharacter(a);
const right = createCharacter(b);
scene.add(left.rig);
scene.add(right.rig);
app.mount(scene);
left.setAccessory('crown');
left.rig.destroy();
right.setExpression('laugh');
app.step(16);
assert.ok(base.ctx.ops.some((op) => op.op === 'drawImage' && op.args[0] === b.laugh));
assert.equal(right.snapshot().accessory, 'none');
app.destroy();
assert.ok(right.rig.destroyed && !app.assets.has('consumer.eyes'));
`);
  run(['local-art.mjs']);
  console.log('PASS isolated minigame adapter, no URL, concurrent preload and shared textures');
  if (!browserTest) return;
  const { build } = await import('vite');
  const { chromium } = await import('playwright-core');
  const base = '/arcade/characters/';
  const origin = 'https://consumer.test';
  fs.writeFileSync(path.join(root, 'index.html'), `<!doctype html><canvas width="400" height="420"></canvas>
<script type="module" src="./hero.mjs"></script>`);
  fs.writeFileSync(path.join(root, 'hero.mjs'), `
import { createApp } from 'fizzjs/core';
import { createWebHost } from 'fizzjs/host/web';
import { Scene2D } from 'fizzjs/2d';
import { createCharacter, preloadTextures } from './custom hero/scene.mjs';
const canvas = document.querySelector('canvas');
const app = createApp({ host: createWebHost({ canvas }), designWidth: 400, designHeight: 420 });
const scene = new Scene2D();
const actor = createCharacter(await preloadTextures(app));
actor.rig.x = 186;
actor.rig.y = 252;
scene.add(actor.rig);
app.mount(scene);
app.render();
canvas.onclick = () => {
  actor.setAccessory('crown');
  actor.setExpression('laugh');
  app.render();
  canvas.dataset.state = JSON.stringify(actor.snapshot());
};
canvas.dataset.ready = 'true';
`);
  await build({ root, configFile: false, base, logLevel: 'error', build: { assetsInlineLimit: 0, target: 'esnext' } });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    const errors = [];
    const images = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      const file = path.resolve(root, 'dist', url.pathname.slice(base.length) || 'index.html');
      if (url.origin !== origin || !url.pathname.startsWith(base) ||
        !file.startsWith(path.resolve(root, 'dist') + path.sep) || !fs.existsSync(file)) {
        errors.push(url.href);
        return route.abort();
      }
      if (file.endsWith('.png')) images.push(file);
      return route.fulfill({ path: file });
    });
    await page.goto(origin + base);
    assert.deepEqual(errors, []);
    const canvas = page.locator('canvas[data-ready="true"]');
    await canvas.waitFor({ timeout: 5000 });
    const before = await canvas.evaluate((el) => el.toDataURL());
    await canvas.click();
    assert.deepEqual(JSON.parse(await canvas.getAttribute('data-state')), { expression: 'laugh', accessory: 'crown' });
    assert.ok(await canvas.evaluate((el, png) => el.toDataURL() !== png, before));
    assert.equal(images.length, 9);
    assert.equal(new Set(images).size, 9);
    assert.ok(images.some((file) => file.includes('consumer-eyes')));
    assert.deepEqual(errors, []);
    console.log('PASS Vite production build under ' + base + ' with nine packaged images');
  } finally {
    await browser.close();
  }
}
