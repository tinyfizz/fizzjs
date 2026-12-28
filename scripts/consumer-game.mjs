// Exercise a developer's copy, with no imports from the repository or the original skill.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function checkAdaptation(root, portable, run, withBrowser) {
  const local = (file) => path.join(root, file);
  const api = (status) => JSON.parse(run([
    portable + '/scripts/check-api.mjs', 'idle.mjs', 'verify.mjs', '--json',
  ], status));
  for (const name of ['idle', 'stage', 'messages']) {
    fs.copyFileSync(local(`${portable}/assets/templates/${name}.mjs`), local(name + '.mjs'));
  }
  fs.copyFileSync(local(portable + '/scripts/acceptance.mjs'), local('acceptance.mjs'));
  fs.writeFileSync(local('verify.mjs'), `import assert from 'node:assert/strict';
import { acceptGame } from './acceptance.mjs';
import { createGameScene } from './idle.mjs';

acceptGame(createGameScene, ({ game, tap, advance, snapshot }) => {
  tap(game.sun, game.sun);
  assert.equal(snapshot().suns, 4, 'Double harvest');
  tap(game.buy);
  advance(1100);
  assert.deepEqual(snapshot(), { suns: 2, trees: 1 });
});
`);
  // A valid but unmodified game must fail the new rules.
  assert.match(run(['verify.mjs'], 1), /Double harvest/);
  const original = fs.readFileSync(local('idle.mjs'), 'utf8');
  const adapted = original.replace('suns++;', 'suns += 2;');
  assert.notEqual(original, adapted);
  fs.writeFileSync(local('idle.mjs'), adapted + "\nimport 'fizzjs/missing-game-plugin';\nimport './absent.mjs';\nimport { Circle2D } from 'fizzjs/2d'; new Circle2D({ radius: 'wrong' });");
  const error = api(1);
  assert.ok(error.issues.some((e) => e.code === 'TS2322' && e.file.endsWith('idle.mjs') && e.line > 0));
  for (const missing of ['fizzjs/missing-game-plugin', './absent.mjs']) {
    assert.ok(error.issues.some((e) => e.code === 'TS2307' && e.message.includes(missing)));
  }
  fs.writeFileSync(local('idle.mjs'), adapted);
  assert.equal(api(0).ok, true);
  run(['verify.mjs']);
  console.log('Adapted consumer passed API repair, scoring, purchase, timer and lifecycle checks.');
  if (withBrowser) await playCopy(root);
}

async function playCopy(root) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const origin = 'https://consumer.test';
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/fizzjs/package.json')));
    const imports = {};
    for (const key of ['core', '2d', 'host/web', 'i18n', 'storage']) {
      imports['fizzjs/' + key] = '/node_modules/fizzjs/' + pkg.exports['./' + key].import.slice(2);
    }
    const html = `<style>body{margin:0}canvas{width:360px;height:780px}</style><canvas></canvas>
      <script type="importmap">${JSON.stringify({ imports })}</script>
      <script type="module">
        import { createApp } from 'fizzjs/core';
        import { createWebHost } from 'fizzjs/host/web';
        import { createGameScene } from './idle.mjs';
        const app = createApp({ host: createWebHost({ canvas: document.querySelector('canvas') }),
          designWidth: 720, designHeight: 1560, seed: 1 });
        const game = createGameScene(app);
        app.mount(game.scene);
        app.start();
        window.snapshot = game.snapshot;
      </script>`;
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
      const file = path.resolve(root, '.' + url.pathname);
      if (!file.startsWith(root + path.sep) || !file.endsWith('js') || !fs.existsSync(file)) return route.abort();
      return route.fulfill({ path: file, contentType: 'text/javascript' });
    });
    await page.goto(origin);
    assert.deepEqual(errors, []);
    await page.waitForFunction(() => window.snapshot?.().suns === 0);
    for (const suns of [2, 4]) {
      await page.touchscreen.tap(180, 353);
      assert.equal(await page.evaluate(() => window.snapshot().suns), suns);
    }
    await page.touchscreen.tap(180, 513);
    await page.waitForFunction(() => window.snapshot().trees === 1 && window.snapshot().suns >= 2, null, { timeout: 5000 });
    assert.deepEqual(errors, []);
    console.log('Chromium verified double harvest and passive income in the isolated consumer.');
  } finally {
    await browser.close();
  }
}
