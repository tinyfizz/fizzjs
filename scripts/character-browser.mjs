// Exercise the deployed entry, including real image decoding, with networking disabled.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { locales } from './site-locales.mjs';

import { previewConfig, checkBaselines, describeFrame, phases } from './character-visual.mjs';

const root = path.resolve('dist/site');
const config = previewConfig(path.join(root, 'skills/fizzjs/assets/character-slots'));
const { viewports, slots, periodMs } = config.check;
const golden = path.resolve('tests/fixtures/character');
const staged = new Map();
let viewport = 'desktop';
let injected = false;
const out = path.resolve('dist/regression/character-slots');
const origin = 'https://slots.test';
fs.mkdirSync(out, { recursive: true });
const baseline = new URL('./character-baseline.json', import.meta.url);
const record = process.argv.includes('--record');
const index = record ? { fingerprint: config.fingerprint, frames: {} } : JSON.parse(fs.readFileSync(baseline, 'utf8'));
const frames = index.frames;
if (!record) checkBaselines(config, index, (key) => fs.readFileSync(path.join(golden, key + '.png')));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ viewport: viewports.desktop, reducedMotion: 'reduce' });
const canvas = page.locator('canvas');
let fault = '';
const errors = [];
await page.addInitScript(() => {
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  window.drawCount = 0;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    if (this.canvas.isConnected) window.drawCount++;
    return draw.apply(this, args);
  };
});
const requests = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/*', (route) => {
  const url = new URL(route.request().url());
  const file = path.resolve(root, '.' + url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
  if (url.origin !== origin || !file.startsWith(root + path.sep) || !fs.existsSync(file)) {
    errors.push(url.href);
    return route.abort();
  }
  if (file.endsWith('/web.mjs')) {
    const source = fs.readFileSync(file, 'utf8');
    const body = source.replace('app.mount(scene);', 'app.mount(scene); window.previewTest = { app, actor };');
    return route.fulfill({ contentType: 'text/javascript', body });
  }
  if (file.endsWith('/art.mjs') && fault === 'defaults') {
    const source = fs.readFileSync(file, 'utf8');
    const body = source + "\nprofile.defaults.expression = 'laugh'; profile.defaults.accessory = 'cap';";
    injected = true;
    return route.fulfill({ contentType: 'text/javascript', body });
  }
  if (file.endsWith('/eyes.png')) {
    if (['missing', 'decode', 'size'].includes(fault)) injected = true;
    if (fault === 'missing') return route.fulfill({ status: 404, body: '' });
    if (fault === 'decode') return route.fulfill({ contentType: 'image/png', body: 'corrupt' });
    if (fault === 'size') return route.fulfill({ path: path.join(path.dirname(file), 'cap.png') });
  }
  if (file.endsWith('/scene.mjs') && fault) {
    const mutations = {
      crop: ['rig.attach(bone, sprite);', "if (bone === 'eyes') sprite.frame = {x:1000,y:1000,w:10,h:10}; rig.attach(bone, sprite);"],
      stillTail: ['tail: { rotation: 0.1 }', 'tail: { rotation: -0.08 }'],
      weakBlink: ["features: ['blink'],", "features: ['blink'], controllers: { blink: { closedScaleY: 0.9999 } },"],
      looseHat: ["joint('hat', 3),", "{ ...joint('hat', 3), x: 18 },"],
      eyes: ["joint('eyes', 1)", "{ ...joint('eyes', 1), y: 1000 }"],
      order: ["joint('tail', -1)", "joint('tail', 3)"],
      mouth: ["joint('mouth', 2)", "{ ...joint('mouth', 2), y: 57 }"],
      resetHat: ['mouth.texture = textures[expression];', "mouth.texture = textures[expression]; setAccessory('none');"],
      resetFace: ['accessory = profile.slots.accessory.includes', "setExpression('smile'); accessory = profile.slots.accessory.includes"],
      hidden: ['rig.attach(bone, sprite);', "if (bone !== 'eyes') rig.attach(bone, sprite);"],
    };
    if (mutations[fault]) {
      const source = fs.readFileSync(file, 'utf8');
      const body = source.replace(...mutations[fault]);
      injected = body !== source;
      return route.fulfill({ contentType: 'text/javascript', body });
    }
  }
  if (file.endsWith('.png')) requests.push(path.basename(file));
  return route.fulfill({ path: file });
});

const paint = () => page.evaluate(() => new Promise((resolve) =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
const pixels = () => canvas.evaluate((el) => el.toDataURL());
const zones = {
  crop: [12, 16, 25, 22], weakBlink: [12, 16, 25, 22],
  stillTail: [21, 17, 36, 33], looseHat: [11, 4, 26, 14],
  eyes: [12, 16, 25, 22], hidden: [12, 16, 25, 22], mouth: [15, 20, 22, 26],
  order: [20, 19, 33, 34], resetHat: [11, 4, 26, 14], resetFace: [15, 20, 22, 26],
};
async function compare(name, capture = false) {
  const key = viewport + '-' + name;
  const png = Buffer.from((await pixels()).split(',')[1], 'base64');
  const description = describeFrame(png);
  const actual = Buffer.from(description.signature, 'base64');
  if (capture && record) {
    staged.set(key, png);
    frames[key] = description;
    return;
  }
  const frame = frames[key];
  assert.equal(description.width, frame.width, key + ' viewport width');
  assert.equal(description.height, frame.height, key + ' viewport height');
  const expected = Buffer.from(frame.signature, 'base64');
  assert.equal(actual.length, expected.length);
  const cells = new Set();
  let changed = 0;
  actual.forEach((v, i) => {
    if (Math.abs(v - expected[i]) <= 12) return;
    changed++;
    cells.add(i >> 2);
  });
  const region = zones[fault];
  if (changed <= 5) {
    assert.ok(!region, 'Missed injected fault ' + fault);
    return;
  }
  const points = [...cells].map((cell) => [cell % 40, Math.floor(cell / 40)]);
  const hits = region ? points.filter(([x, y]) => x >= region[0] && x <= region[2] &&
    y >= region[1] && y <= region[3]).length : 0;
  const dir = path.join(out, region ? 'faults' : 'failures', key + '-' + (fault || 'clean'));
  fs.mkdirSync(dir, { recursive: true });
  const reference = staged.get(key) || fs.readFileSync(path.join(golden, key + '.png'));
  fs.writeFileSync(path.join(dir, 'expected.png'), reference);
  fs.writeFileSync(path.join(dir, 'actual.png'), png);
  const diff = await canvas.evaluate((el, points) => {
    const layer = document.createElement('canvas');
    layer.width = el.width;
    layer.height = el.height;
    const ctx = layer.getContext('2d');
    ctx.drawImage(el, 0, 0);
    ctx.fillStyle = 'rgba(255,0,60,0.65)';
    for (const [x, y] of points) ctx.fillRect(x * el.width / 40, y * el.height / 42, el.width / 40, el.height / 42);
    return layer.toDataURL().split(',')[1];
  }, points);
  fs.writeFileSync(path.join(dir, 'diff.png'), Buffer.from(diff, 'base64'));
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({
    viewport, key, fault, changed, grid: [40, 42], region, hits, points,
  }, null, 2) + '\n');
  assert.ok(region && injected && hits >= 2, `${key} unexpected visual drift, see ${dir}`);
}

async function checkIdle() {
  await paint();
  const count = await page.evaluate(() => window.drawCount);
  await paint();
  assert.ok(count > 0);
  assert.equal(await page.evaluate(() => window.drawCount), count, 'Paused canvas redrew');
}
async function choose(group, value) {
  const button = page.locator(`[data-${group}="${value}"]`);
  await button.click();
  await paint();
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator(`[data-${group}][aria-pressed="true"]`).count(), 1);
}
async function loadPreview() {
  injected = false;
  errors.length = 0;
  requests.length = 0;
  await page.goto(origin + '/character-slots/?lang=zh-CN&fault=' + fault);
  if (['missing', 'decode', 'size'].includes(fault)) {
    await page.waitForFunction(() => document.querySelector('#notice').textContent === '角色加载失败。', null, { timeout: 4000 });
    assert.ok(injected && await page.locator('#motion').isDisabled());
    assert.equal(await page.locator('body').getAttribute('data-ready'), null);
    assert.ok(errors.some((message) => message.includes('eyes')), errors.join(', '));
    return;
  }
  await page.waitForSelector('body[data-ready="true"]', { timeout: 8000 });
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
  assert.equal(await page.locator('#motion').getAttribute('data-paused'), 'true');
  assert.deepEqual(errors, []);
  assert.equal(injected, Boolean(fault), 'Mutation did not apply: ' + fault);
}

async function gallery() {
  await loadPreview();
  await checkIdle();
  const original = await pixels();
  const variants = new Set();
  for (const face of slots.expression.values) {
    await choose('expression', face);
    for (const hat of slots.accessory.values) {
      await choose('accessory', hat);
      const png = await pixels();
      variants.add(png);
      const name = face + '-' + hat;
      await compare(name, true);
      const file = viewport === 'desktop' ? name : viewport + '-' + name;
      fs.writeFileSync(path.join(out, file + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    }
  }
  assert.equal(variants.size, slots.expression.values.length * slots.accessory.values.length);
  await page.mouse.move(0, 0);
  if (viewport === 'desktop') await page.screenshot({ path: path.join(out, 'studio.png'), fullPage: true });
  await choose('expression', 'smile');
  await compare('smile-crown');
  await choose('expression', config.art.defaults.expression);
  await choose('accessory', config.art.defaults.accessory);
  assert.equal(await pixels() === original, true, 'Round trip changed the paused pose');
  assert.equal(requests.length, 9);
  assert.deepEqual(errors, []);
}

async function advance(ms, blink = false) {
  return page.evaluate(({ ms, blink }) => {
    const { app, actor } = window.previewTest;
    if (blink) actor.blink.triggerBlink();
    while (ms > 0) {
      const dt = Math.min(ms, 20);
      app.step(dt);
      ms -= dt;
    }
    return { closed: actor.blink.isBlinking, time: actor.poses.clipTimeMs };
  }, { ms, blink });
}

async function motion(target = '') {
  await choose('expression', 'laugh');
  await choose('accessory', 'crown');
  const times = [0, periodMs / 4, periodMs / 2, periodMs / 2 + 40, periodMs / 2 + 160, periodMs * 0.75, periodMs];
  const seen = new Set();
  for (const [i, phase] of phases.entries()) {
    const state = await advance(times[i] - (times[i - 1] || 0), phase === 'closed');
    assert.equal(state.time, times[i]);
    assert.equal(state.closed, phase === 'closed');
    if (target && phase !== target) continue;
    if (phase === 'return') await choose('accessory', 'cap');
    if (phase === 'loop') await choose('accessory', 'crown');
    await compare('motion-' + phase, !target);
    if (target) return;
    seen.add(await pixels());
  }
  assert.ok(seen.size >= 5, 'Insufficient distinct motion frames');
  assert.deepEqual(errors, []);
}

async function defaults() {
  for (fault of ['', 'defaults']) {
    await loadPreview();
    const { expression, accessory } = fault ? { expression: 'laugh', accessory: 'cap' } : config.art.defaults;
    const labels = [];
    for (const [group, id] of Object.entries({ expression, accessory })) {
      const selected = page.locator(`[data-${group}][aria-pressed="true"]`);
      assert.equal(await selected.getAttribute('data-' + group), id);
      labels.push((await selected.textContent()).trim());
    }
    const label = await canvas.getAttribute('aria-label');
    assert.ok(labels.every((value) => label.includes(value)));
    await compare(expression + '-' + accessory);
  }
  fault = '';
}

async function faults() {
  for (const kind of ['missing', 'decode', 'size', ...Object.keys(zones)]) {
    // First prove that the identical setup without the mutation passes.
    for (fault of ['', kind]) {
      await loadPreview();
      if (fault && !zones[fault]) continue;
      const phase = { stillTail: 'peak', weakBlink: 'closed', looseHat: 'peak' }[kind];
      if (phase) {
        await motion(phase);
        assert.deepEqual(errors, []);
        continue;
      }
      let expected = config.art.defaults.expression + '-' + config.art.defaults.accessory;
      if (kind === 'resetHat' || kind === 'resetFace') {
        const actions = [['accessory', 'cap'], ['expression', 'laugh']];
        if (kind === 'resetFace') actions.reverse();
        for (const [group, value] of actions) await choose(group, value);
        expected = 'laugh-cap';
      }
      await compare(expected);
      assert.deepEqual(errors, []);
    }
    console.log('PASS', viewport, 'clean control + rejected', kind);
  }
  fault = '';
}

try {
  for (viewport of Object.keys(viewports)) {
    await page.setViewportSize(viewports[viewport]);
    await gallery();
    await loadPreview();
    await motion();
    await defaults();
    await faults();
  }
  viewport = 'desktop';
  await page.setViewportSize(viewports.desktop);
  await loadPreview();
  const original = await pixels();
  await page.locator('#motion').click();
  await page.waitForFunction((before) => document.querySelector('canvas').toDataURL() !== before, original, { timeout: 3000 });
  await choose('expression', 'surprise');
  await choose('accessory', 'cap');
  await page.locator('#motion').click();
  await page.setViewportSize(viewports.mobile);
  await paint();
  await checkIdle();
  describeFrame(Buffer.from((await pixels()).split(',')[1], 'base64'));
  const paused = await pixels();
  const titles = new Set();
  for (const lang of Object.keys(locales)) {
    await page.selectOption('#language', lang);
    await paint();
    titles.add(await page.title());
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(await page.locator('#guide').getAttribute('href'), origin + '/' + lang + '/character-animation.html');
    assert.equal(new URL(await page.locator('#home').getAttribute('href')).searchParams.get('lang'), lang);
    assert.equal(await pixels() === paused, true, lang + ' changed the pose');
    assert.equal(await page.locator('[data-expression="surprise"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-accessory="cap"]').getAttribute('aria-pressed'), 'true');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('fieldset button')].every((b) =>
        b.textContent.trim() && b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1)), lang);
    await page.screenshot({ path: path.join(out, lang + '.png'), fullPage: true });
  }
  assert.equal(titles.size, 6);
  assert.equal(requests.length, 9, 'Unexpected image request after preload');
  assert.equal(new Set(requests).size, 9);
  assert.deepEqual(errors, []);
  if (record) {
    checkBaselines(config, index, (key) => staged.get(key));
    fs.mkdirSync(golden, { recursive: true });
    for (const [key, png] of staged) fs.writeFileSync(path.join(golden, key + '.png'), png);
    fs.writeFileSync(baseline, JSON.stringify(index, null, 2) + '\n');
  }
  console.log('PASS red panda: dual viewport baselines, pause/resume, six locales and nine PNG requests');
} finally {
  await browser.close();
}
