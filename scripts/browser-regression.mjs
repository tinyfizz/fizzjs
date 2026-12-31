// Browser tests use an isolated route and leave the shipped site and SDK unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { observeCanvas, missingGlyphs, capture, checkLayout, checkTapActionLayout } from './browser-visual.mjs';
import { driveWorkload, verifyWorkload } from './browser-workload.mjs';
import { checkCelRotation } from './browser-vector.mjs';
import { games } from '../skills/fizzjs/assets/templates/catalog.mjs';
import { languages, messages } from '../skills/fizzjs/assets/templates/messages.mjs';

const site = path.resolve('dist/site');
const artifacts = path.resolve('dist/regression');
fs.mkdirSync(artifacts, { recursive: true });
const baselineFile = new URL('./visual-baseline.json', import.meta.url);
const update = process.argv.includes('--update');
const baseline = update ? {} : JSON.parse(fs.readFileSync(baselineFile));
const origin = 'https://fizzjs.test';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures = [];
const page = await browser.newPage({ viewport: { width: 320, height: 780 }, hasTouch: true });
page.on('pageerror', (error) => failures.push(error.message));
page.on('console', (msg) => { if (msg.type() === 'error') failures.push(msg.text()); });
await page.route('**/*', (route) => {
  const url = new URL(route.request().url());
  const file = path.resolve(site, '.' + url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
  if (url.origin !== origin || !file.startsWith(site + path.sep) || !fs.existsSync(file)) {
    failures.push(url.href);
    return route.abort();
  }
  // Expose only test-page instances. Keep ordinary gallery runs on their exact HTML.
  const wide = url.searchParams.has('wide');
  if (url.pathname === '/starters/' && (wide || url.searchParams.has('perf'))) {
    let body = fs.readFileSync(file, 'utf8').replace('app.mount(game.scene);',
      'window.testGame = game; app.mount(game.scene);');
    if (wide) {
      body = body.replace('</style>', 'body canvas { width: 100vw; height: 310px !important; }</style>')
        .replace('const app = createApp', `
          host.getSafeArea = () => ({
            safeArea: { left: 32, top: 16, right: 812, bottom: 294 },
            avoidAreas: [{ left: 748, top: 0, right: 844, bottom: 310 }],
          });
          const app = createApp`);
    }
    return route.fulfill({ body, contentType: 'text/html' });
  }
  return route.fulfill({ path: file });
});

await page.addInitScript(observeCanvas);
const canvas = page.locator('canvas');
const settle = () => page.evaluate(() => new Promise((resolve) =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
async function open(id, suffix = '') {
  await page.goto(`${origin}/starters/?game=${id}&lang=en${suffix}`);
  await page.waitForFunction(() => window.labels?.length && document.querySelector('#language')?.length === 6);
}
async function point(x, y) {
  const rect = await canvas.boundingBox();
  const scale = Math.min(rect.width / 720, rect.height / 1560);
  return [rect.x + rect.width / 2 + x * scale, rect.y + rect.height / 2 + y * scale];
}
const tap = async (x, y) => page.touchscreen.tap(...await point(x, y));
async function drag(from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
}
async function expectText(value) {
  await settle();
  const labels = await page.evaluate(() => window.labels.map((l) => l.value));
  assert.ok(labels.includes(value), `Expected "${value}" in ${labels.join(' | ')}`);
}

const glyphs = new Map();
const phone = { width: 320, height: 780 };
async function screenshots(id, state = '', expected) {
  // Let the final jump/impulse or collision shake finish before comparing pixels.
  if (expected && ['runner', 'virtual-pet', 'character'].includes(id)) {
    await page.evaluate(() => new Promise((resolve) => {
      let frames = 0;
      function next() {
        if (++frames >= 50) resolve();
        else requestAnimationFrame(next);
      }
      next();
    }));
  }
  const frames = new Set();
  for (const code of languages) {
    await page.selectOption('#language', code);
    await settle();
    const name = [id, state, code].filter(Boolean).join('-');
    const frame = await canvas.evaluate(capture);
    const { pixels, labels, png } = frame;
    fs.writeFileSync(path.join(artifacts, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    frames.add(png);
    checkLayout(name, frame);
    if (state === 'wide') {
      assert.equal(frame.width, 844);
      assert.equal(frame.height, 310);
      for (const label of labels) {
        const bounds = label.surface || label;
        assert.ok(bounds.x >= 32 && bounds.right <= 748 && bounds.y >= 16 && bounds.bottom <= 294,
          name + ' outside safe bounds ' + label.value);
      }
    }
    assert.equal(await page.locator('html').getAttribute('lang'), code);
    assert.ok((await page.locator('nav a').first().getAttribute('href')).includes('lang=' + code));
    assert.equal(await page.locator('#game option:checked').textContent(), messages[code][id]);
    if (id !== 'tap-game') assert.ok(labels.some((l) => l.value === messages[code][id + '.title']), name);
    if (expected) assert.ok(labels.some((l) => l.value === expected(messages[code])), name + ' lost game state');
    for (const { font, value } of labels) {
      if (!glyphs.has(font)) glyphs.set(font, new Set());
      for (const ch of value) glyphs.get(font).add(ch);
    }
    // Each shape is compared to its own compact luminance baseline.
    if (update) baseline[name] = Buffer.from(pixels).toString('base64');
    const reference = Buffer.from(baseline[name], 'base64');
    const errors = pixels.map((p, i) => Math.abs(p - reference[i]));
    const mean = errors.reduce((a, b) => a + b) / errors.length;
    assert.ok(mean < 5 && Math.max(...errors) < 95, name + ' visual regression: ' + mean);
  }
  assert.equal(frames.size, 6, id + ' unchanged language');
  await page.selectOption('#language', 'en');
  await settle();
}

async function outsideRelease() {
  const twos = () => page.evaluate(() => window.labels.filter((l) => l.value === '2')
    .map((l) => Math.round((l.x + l.right) / 2)).sort((a, b) => a - b));
  const before = await twos();
  assert.equal(before.length, 3);
  const start = await point(-204, -204);
  const rect = await canvas.boundingBox();
  await drag(start, [rect.x - 2, start[1]]);
  await page.mouse.move(...await point(0, -204));
  await page.waitForFunction((x) => window.labels.some((l) => l.value === '2' &&
    Math.round((l.x + l.right) / 2) === x), before[0], { timeout: 2000 });
  assert.deepEqual(await twos(), before, 'Tile followed pointer after release outside the canvas');
  await expectText('Merges 0 · Best 16');
}

// Seed 1 gives fixed swaps and pairs. Exercise the complete game through
// browser input and require the corresponding localized result on the canvas.
const swaps = [[1, 6], [5, 6], [5, 6], [6, 11], [0, 1], [10, 15], [7, 8], [0, 5], [1, 6], [7, 12], [11, 16], [0, 5]];
const plays = {
  async 'tap-game'() {
    await tap(0, 0);
    await expectText('10');
  },
  async 'match-3'() {
    for (const [i, pair] of swaps.entries()) {
      for (const cell of pair) await tap((cell % 5 - 2) * 120, (Math.floor(cell / 5) - 2) * 120);
      if (!i) await expectText('30 pts · 11 moves left');
    }
    await screenshots('match-3', 'end', (t) => t.end.replace('{score}', '770'));
  },
  async merge() {
    await outsideRelease();
    const tile = (i) => point((i % 3 - 1) * 204, (Math.floor(i / 3) - 1) * 204);
    for (const [from, to] of [[0, 1], [1, 2], [2, 3], [3, 8]]) {
      await drag(await tile(from), await tile(to));
      if (!from) await expectText('Merges 1 · Best 16');
    }
    await expectText('32');
    await screenshots('merge', 'win', (t) => t.fused);
  },
  async idle() {
    for (let i = 0; i < 3; i++) await tap(0, -75);
    await expectText('Suns 3 · +0/s');
    await tap(0, 245);
    await expectText('Plant tree · 5 suns');
    await page.waitForFunction(() => window.labels.some((l) => /^Suns [1-9]\d* · \+1\/s$/.test(l.value)));
  },
  async runner() {
    await canvas.click();
    await page.keyboard.down('Space');
    await expectText('Jump');
    await page.keyboard.up('Space');
    await page.waitForFunction(() => window.labels.some((l) => l.value === 'Run over · 0'));
    await screenshots('runner', 'lose', (t) => t.over.replace('{score}', '0'));
  },
  async 'virtual-pet'() {
    for (let i = 0; i < 5; i++) {
      await tap(-144, 256);
      await tap(144, 256);
    }
    await screenshots('virtual-pet', 'win', (t) => t.friends + ' ♥ ♥ ♥ ♥ ♥');
  },
  async 'dress-up'() {
    for (const side of [-1, 1, 1, -1, 1, -1, 1]) await tap(144 * side, 282);
    await screenshots('dress-up', 'win', (t) => t.complete);
  },
  async cards() {
    for (const i of [0, 4, 1, 2, 3, 5]) await tap((i % 3 - 1) * 205, i < 3 ? -142 : 142);
    await screenshots('cards', 'win', (t) => t.solved.replace('{moves}', '3'));
  },
  async 'interest-card'() {
    await drag(await point(0, -80), await point(160, -80));
    await expectText('Choice 2/5');
    for (const side of [-1, 1, -1, 1]) await tap(146 * side, 275);
    await screenshots('interest-card', 'end', (t) => t.night);
  },
  async character() {
    const actions = ['Jump', 'Blink', 'Wag'];
    const readCue = () => page.evaluate(() => window.labels.find((l) => l.value.includes('  '))?.value);
    const first = (await readCue())?.split('  ')[0];
    assert.ok(actions.includes(first), 'Expected a playable character cue');
    const wrong = actions.findIndex((action) => action !== first);
    await tap((wrong - 1) * 204, 315);
    await screenshots('character', 'lose', (t) => t.lost);
    await open('character');
    for (let count = 2; count <= 4; count++) {
      const cue = await readCue();
      assert.equal(cue?.split('  ').length, count);
      for (const action of cue.split('  ')) {
        assert.ok(actions.includes(action));
        await tap((actions.indexOf(action) - 1) * 204, 315);
      }
      await settle();
    }
    await screenshots('character', 'win', (t) => t.won);
  },
};

async function landscape(id) {
  await open(id, '&wide=1');
  await screenshots(id, 'wide');
  const rect = await canvas.boundingBox();
  const reset = await page.evaluate(() => {
    window.resetCount = 0;
    window.testGame.resetBtn.onTap(() => window.resetCount++);
    return window.labels.find((l) => l.value === window.testGame.resetBtn.text).surface;
  });
  if (id === 'tap-game') {
    await tap(0, 0);
    await expectText('10');
  }
  await page.touchscreen.tap(rect.x + (reset.x + reset.right) / 2, rect.y + (reset.y + reset.bottom) / 2);
  assert.equal(await page.evaluate(() => window.resetCount), 1, id + ' landscape HUD touch');
  if (id === 'tap-game') await expectText('0');
}

async function inject(fault, workload, id, error) {
  await open(id, '&perf=1');
  await page.selectOption('#language', 'zh-CN');
  await settle();
  await canvas.evaluate(driveWorkload, { workload, cadence: workload === 'character' ? 12 : 2, fault });
  await page.waitForFunction(() => window.work.frames === 60);
  const stats = await page.evaluate(() => window.work);
  assert.throws(() => verifyWorkload(workload, stats), error);
  console.log('PASS rejected fault', fault);
}

async function throttle(workload, id, cadence) {
  await open(id, '&perf=1');
  if (workload === 'tap-game') await plays['tap-game']();
  await page.selectOption('#language', 'zh-CN');
  await settle();
  if (workload === 'tap-game') await expectText('10');
  await canvas.evaluate(driveWorkload, { workload, cadence });
  const link = page.locator('output a');
  await link.waitFor({ timeout: 45000 });
  const report = await link.evaluate((a) => fetch(a.href).then((response) => response.json()));
  assert.equal(report.intervals.length, 300);
  assert.equal(report.locale, 'zh-CN');
  assert.equal(report.game, id);
  assert.ok(report.p99Ms >= report.p95Ms && report.p95Ms >= report.p50Ms && report.p50Ms > 0);
  report.workload = workload;
  Object.assign(report, await page.evaluate(() => window.work));
  verifyWorkload(workload, report);
  assert.ok(report.over50ms >= 0 && report.longestOver33msRun <= report.over33ms);
  assert.ok(report.inputs >= Math.floor(300 / cadence));
  const file = workload === 'tap-game' ? 'throttled.json' : `throttled-${workload}.json`;
  fs.writeFileSync(path.join(artifacts, file), JSON.stringify(report));
  console.log('4x CPU throttle', workload, 'browser callback P95 (ms)', report.p95Ms);
}

async function gallery() {
  for (const { id } of games) {
    await open(id);
    await screenshots(id);
    for (const [name, width, height] of [['tablet', 768, 1024], ['landscape', 844, 390]]) {
      await page.setViewportSize({ width, height });
      await screenshots(id, name);
    }
    await landscape(id);
    await page.setViewportSize(phone);
    await open(id);
    await settle();
    await plays[id]();
    console.log('PASS', id, 'six locales + layouts + gameplay');
  }
  const fonts = Array.from(glyphs, ([font, chars]) => ({ font, value: [...chars].join('') }));
  fonts.push({ font: '36px system-ui', value: Object.values(messages).flatMap(Object.values).join('') });
  const missing = await page.evaluate(missingGlyphs, fonts);
  assert.deepEqual(missing, [], 'Missing CJK glyphs: ' + missing.join(''));
}

// Validate actual button geometry independently of the 12 × 20 image sample.
async function localActionLayout() {
  for (const [name, width, height] of [['phone', 320, 780], ['tablet', 768, 1024], ['landscape', 844, 390]]) {
    await page.setViewportSize({ width, height });
    await open('tap-game', '&perf=1');
    for (const code of languages) {
      await page.selectOption('#language', code);
      await settle();
      const texts = await page.evaluate(() => ({ boost: window.testGame.boostBtn.text, reset: window.testGame.resetBtn.text }));
      const frame = await canvas.evaluate(capture);
      checkTapActionLayout(name + '-' + code, frame, texts);
    }
    for (const [button, axis, delta] of [
      ['boostBtn', 'x', -70], ['boostBtn', 'x', 70], ['resetBtn', 'x', -70],
      ['resetBtn', 'x', 70], ['boostBtn', 'y', 70],
    ]) {
      await page.evaluate(({ button, axis, delta }) => { window.testGame[button][axis] += delta; }, { button, axis, delta });
      await settle();
      const texts = await page.evaluate(() => ({ boost: window.testGame.boostBtn.text, reset: window.testGame.resetBtn.text }));
      const frame = await canvas.evaluate(capture);
      assert.throws(() => checkTapActionLayout(name + ' shifted ' + button, frame, texts), /action columns/);
      await page.evaluate(({ button, axis, delta }) => { window.testGame[button][axis] -= delta; }, { button, axis, delta });
      await settle();
      checkTapActionLayout(name + ' restored ' + button, await canvas.evaluate(capture), texts);
    }
    console.log('PASS', name, 'six locales and five local action shifts');
  }
  await page.setViewportSize(phone);
}

async function measuredRuns() {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await throttle('tap-game', 'tap-game', 30);
  await throttle('character', 'character', 24);
  await throttle('match-3', 'match-3', 8);
  await throttle('particles', 'tap-game', 2);
}

try {
  const faultsOnly = process.argv.includes('--faults-only');
  assert.ok(!(faultsOnly && update), 'Cannot update a baseline in faults-only mode');
  if (!faultsOnly) {
    await checkCelRotation(browser);
    await gallery();
    await localActionLayout();
  }
  await inject('blocked', 'particles', 'tap-game', /input/);
  await inject('no-bursts', 'particles', 'tap-game', /particle/);
  await inject('frozen', 'character', 'character', /motion/);
  if (!faultsOnly) await measuredRuns();
  assert.deepEqual(failures, []);
  if (update) fs.writeFileSync(baselineFile, JSON.stringify(baseline, null, 2) + '\n');
} finally {
  await browser.close();
}
