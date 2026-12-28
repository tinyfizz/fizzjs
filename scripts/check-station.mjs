// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve('examples/douyin-station-demo');
const origin = 'https://station.test';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const file = path.resolve(root, '.' + url.pathname);
    if (url.origin !== origin || !file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
    if (url.pathname !== '/main.js') return route.fulfill({ path: file });
    const body = fs.readFileSync(file, 'utf8').replace('const state = {', 'const state = window.stationState = {');
    return route.fulfill({ body, contentType: 'text/javascript' });
  });
  await page.goto(origin + '/index.html');
  await page.waitForFunction(() => {
    const surface = document.querySelector('canvas');
    return surface?.getContext('2d').getImageData(180, 380, 1, 1).data[1] > 160;
  }, null, { timeout: 5000 });
  assert.equal(await page.locator('canvas').count(), 1);
  await page.mouse.click(180, 380);
  assert.equal(await page.evaluate(() => window.stationState.score), 1);
  await page.touchscreen.tap(180, 380);
  assert.equal(await page.evaluate(() => window.stationState.score), 2);
  assert.deepEqual(errors, []);
  console.log('PASS station browser preview, single canvas, one score per pointer or touch');
} finally {
  await browser.close();
}
