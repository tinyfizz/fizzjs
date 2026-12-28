// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Run against an isolated installation. No third-party renderers enter the SDK.
import { buildTarget } from './platform-build.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

const modules = path.resolve(process.argv[2] || 'node_modules');
const versions = ['three', 'leafer-ui', 'littlejsengine'].map((name) =>
  JSON.parse(fs.readFileSync(path.join(modules, name, 'package.json'), 'utf8')).version);
const files = new Map([
  ['/three.js', path.join(modules, 'three/build/three.module.js')],
  ['/three.core.js', path.join(modules, 'three/build/three.core.js')],
  ['/leafer.js', path.join(modules, 'leafer-ui/dist/web.module.js')],
]);
const games = new Map();
const targets = ['canvas', 'leafer', 'three', 'little'];
for (const key of targets) {
  if (key === 'three' || key === 'leafer') {
    games.set('/fault-' + key + '.js', await buildTarget(key, modules, { failSetup: true }));
  }
  games.set('/game-' + key + '.js', await buildTarget(key, modules));
  games.set('/frozen-' + key + '.js', await buildTarget(key, modules, { freeze: true }));
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const errors = [];
  const routeRequest = (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://render.test') return route.abort();
    const name = url.pathname;
    if (name === '/') return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
    if (games.has(name)) return route.fulfill({ body: games.get(name), contentType: 'text/javascript' });
    const file = files.get(name) || (/^\/src\/(core|host)\/[a-z-]+\.js$/.test(name) && path.resolve(name.slice(1)));
    return file ? route.fulfill({ path: file, contentType: 'text/javascript' }) : route.abort();
  };
  async function openPage(size, deviceScaleFactor) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', routeRequest);
    return page;
  }
  const page = await openPage(288, 1);
  await page.goto('https://render.test/');
  // Bound event readiness even if a provider fails to report a frame.
  const results = await page.evaluate(async () => {
    const { createApp } = await import('/src/core/index.js');
    const { createWebHost } = await import('/src/host/web.js');
    function fixture() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      document.body.appendChild(canvas);
      const host = createWebHost({ canvas, pointerInput: false, keyboardInput: false });
      const counters = { steps: 0, captures: 0, frames: 0 };
      host.onPointer(() => counters.captures++);
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1 }));
      host.requestFrame = () => { counters.frames++; return 0; };
      const app = createApp({ host, renderer: 'none', fixedStepMs: 10 });
      app.on('afterFixedUpdate', () => counters.steps++);
      return { app, canvas, counters };
    }
    const deadline = new Promise((_, reject) => {
      AbortSignal.timeout(15000).addEventListener('abort', () => reject(new Error('External renderer timed out')));
    });
    const THREE = await import('/three.js');
    const a = fixture();
    const renderer = new THREE.WebGLRenderer({ canvas: a.canvas });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 2;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    scene.add(mesh);
    const pixel = new Uint8Array(4);
    await Promise.race([deadline, new Promise((resolve, reject) => {
      renderer.setAnimationLoop(() => {
        try {
          renderer.setAnimationLoop(null);
          a.app.update(20);
          renderer.render(scene, camera);
          const gl = renderer.getContext();
          gl.readPixels(48, 48, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          resolve();
        } catch (error) { reject(error); }
      });
    })]);
    a.app.destroy();
    mesh.geometry.dispose();
    mesh.material.dispose();
    renderer.dispose();

    const { Leafer, Rect } = await import('/leafer.js');
    const b = fixture();
    const leafer = new Leafer({ view: b.canvas, width: 96, height: 96, pixelRatio: 1, type: 'draw' });
    const rect = new Rect({ x: 0, y: 8, width: 24, height: 24, fill: '#00ff00' });
    leafer.add(rect);
    b.app.on('afterFixedUpdate', () => { rect.x += 16; });
    b.app.update(20);
    await Promise.race([deadline, new Promise((resolve) => leafer.waitViewReady(resolve))]);
    const green = [...b.canvas.getContext('2d').getImageData(42, 16, 1, 1).data];
    b.app.destroy();
    leafer.destroy(true);
    return [a.counters, b.counters, [...pixel], green];
  });
  await page.close();
  for (const key of targets) {
    const name = '/game-' + key + '.js';
    for (const [size, dpr, secondLane] of [[144, 1, 2], [240, 2, 0]]) {
      const target = await openPage(size, dpr);
      try {
        await target.goto('https://render.test/');
        await verifyGame(target, name, secondLane);
        if (dpr === 2 && !name.includes('little')) await verifyGame(target, name, secondLane);
      } finally {
        await target.close();
      }
    }
    const failure = await openPage(144, 1);
    try {
      await failure.goto('https://render.test/');
      await assert.rejects(verifyGame(failure, '/frozen-' + key + '.js', 2), (error) => {
        return error.code === 'ERR_ASSERTION' && error.actual?.steps === 50 &&
          error.actual?.target === 0 && error.actual.lanes.join() === 'false,true,false';
      });
    } finally {
      await failure.close();
    }
    console.log('PASS', name, 'DPR 1/2, input, pause, 150 steps, frozen target rejected,',
      key === 'little' ? 'fresh document' : 'resize and same-document restart');
  }
  assert.deepEqual(errors, []);
  const counters = { steps: 2, captures: 0, frames: 0 };
  assert.deepEqual(results, [counters, counters, [255, 0, 0, 255], [0, 255, 0, 255]]);
  console.log('PASS external rendering, pixel checks, simulation, pointer ownership and teardown', versions);
} finally {
  await browser.close();
}

// Drive the actual target bundle. Keep the reference timeline independent of the implementation.
async function verifyGame(page, entry, secondLane) {
  await page.evaluate(async (entry) => {
    const { createGame, hostOptions } = await import(entry);
    const { createWebHost } = await import('/src/host/web.js');
    const little = entry.includes('little');
    let canvas;
    let steps = 0;
    let pointers = 0;
    let scheduled = 0;
    let releases = 0;
    function createHost(surface) {
      canvas = surface;
      const host = createWebHost({ canvas, ...hostOptions });
      const release = host.dispose.bind(host);
      host.dispose = () => { releases++; release(); };
      host.requestFrame = () => { scheduled++; return 0; };
      host.onPointer((event) => {
        if (event.type !== 'down') return;
        pointers++;
      });
      return host;
    }
    let game;
    if (little) {
      game = await createGame(createHost);
    } else {
      const surface = document.createElement('canvas');
      surface.style.width = surface.style.height = innerWidth - 16 + 'px';
      document.body.appendChild(surface);
      if (/game-(three|leafer)/.test(entry)) {
        const faulty = await import(entry.replace('game-', 'fault-'));
        const host = createHost(surface);
        const injected = new Error('provider failed after allocating the view');
        host.failSetup = () => { throw injected; };
        let failure;
        try { faulty.createGame(host); } catch (error) { failure = error; }
        if (failure !== injected || releases !== 1) throw new Error('Broken view rollback: ' + failure);
        releases = 0;
      }
      game = createGame(createHost(surface));
    }
    const history = [];
    game.app.on('afterFixedUpdate', () => {
      steps++;
      history.push({ ...game.state });
    });
    const gl = entry.includes('three') && canvas.getContext('webgl2');
    const ctx = !gl && canvas.getContext('2d');
    const red = (lane) => {
      const x = Math.floor((lane + 0.5) * canvas.width / 3);
      const y = Math.floor(canvas.height / 2);
      const pixel = gl ? new Uint8Array(4) : ctx.getImageData(x, y, 1, 1).data;
      if (gl) gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return pixel[0] > 230 && pixel[1] < 25 && pixel[2] < 25 && pixel[3] > 230;
    };
    window.probe = {
      history,
      pause: () => game.app.pause(),
      resume: () => game.app.resume(),
      bounds() {
        const { left, top, width, height } = canvas.getBoundingClientRect();
        return { left, top, width, height };
      },
      async advance(frames) {
        if (little) game.step(frames);
        else for (let i = 0; i < frames; i++) game.frame(1000 / 60);
        // WebGL must be sampled before presenting. Leafer schedules its own repaint.
        if (entry.includes('leafer')) {
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        }
        return { ...game.state, steps, lanes: [0, 1, 2].map(red), scheduled };
      },
      resize() {
        canvas.style.width = innerWidth - 32 + 'px';
        canvas.style.height = innerWidth - 48 + 'px';
        dispatchEvent(new Event('resize'));
      },
      async recoverContext() {
        const loss = gl.getExtension('WEBGL_lose_context');
        if (!loss) throw new Error('Missing WebGL context-loss test extension');
        const waitFor = (type) => new Promise((resolve, reject) => {
          const timeout = AbortSignal.timeout(5000);
          timeout.addEventListener('abort', () => reject(new Error('Missing ' + type)));
          canvas.addEventListener(type, () => resolve(), { once: true, signal: timeout });
        });
        const lost = waitFor('webglcontextlost');
        loss.loseContext();
        await lost;
        await new Promise(requestAnimationFrame);
        const restored = waitFor('webglcontextrestored');
        loss.restoreContext();
        await restored;
      },
      dimensions() {
        const { width, height } = this.bounds();
        return [canvas.width, canvas.height, width * devicePixelRatio, height * devicePixelRatio];
      },
      dispose() {
        game.dispose();
        game.dispose();
        canvas.remove();
        return { releases, pointers, scheduled, steps };
      },
    };
  }, entry);
  // Real DOM listener inventory, without modifying the host or library prototypes.
  const session = await page.context().newCDPSession(page);
  const watched = await Promise.all(['window', 'document', 'document.querySelector("canvas")'].map(async (expression) => {
    const { result } = await session.send('Runtime.evaluate', { expression });
    return result.objectId;
  }));
  async function listeners() {
    const result = [];
    for (const objectId of watched) {
      const events = await session.send('DOMDebugger.getEventListeners', { objectId });
      for (const { type } of events.listeners) {
        if (['keydown', 'mousedown', 'pointerdown', 'webglcontextlost', 'webglcontextrestored'].includes(type)) result.push(type);
      }
    }
    return result.sort();
  }

  async function click(lane) {
    const rect = await page.evaluate(() => window.probe.bounds());
    await page.mouse.click(rect.left + rect.width * (lane + 0.5) / 3, rect.top + rect.height / 2);
  }
  async function check(frames, round, score, target) {
    const sample = await page.evaluate((count) => window.probe.advance(count), frames);
    assert.deepEqual(sample, {
      round, score, target, chosen: -1, steps: round * 50,
      lanes: [0, 1, 2].map((lane) => lane === target), scheduled: 0,
    }, entry + ' round ' + round + ' ' + JSON.stringify(sample));
  }
  await page.evaluate(() => window.probe.pause());
  await check(1, 0, 0, 1);
  if (!entry.includes('little')) {
    const dimensions = async (marginX, marginY) => {
      const [w, h, expectedW, expectedH] = await page.evaluate(() => window.probe.dimensions());
      const viewport = page.viewportSize();
      const { width, height } = await page.evaluate(() => window.probe.bounds());
      assert.deepEqual([width, height], [viewport.width - marginX, viewport.height - marginY], entry + ' CSS dimensions');
      assert.deepEqual([w, h], [expectedW, expectedH], entry + ' backing pixel dimensions');
    };
    await dimensions(16, 16);
    await page.evaluate(() => window.probe.resize());
    await check(1, 0, 0, 1);
    await dimensions(32, 48);
    if (entry.includes('three') && !entry.includes('frozen')) {
      await page.evaluate(() => window.probe.recoverContext());
      await check(1, 0, 0, 1);
    }
  }
  const active = await listeners();
  assert.equal(active.filter((type) => type === 'pointerdown').length, entry.includes('little') ? 0 : 1, entry);
  assert.equal(active.filter((type) => type === 'keydown').length, /little|leafer/.test(entry) ? 1 : 0, entry);
  await click(0);
  await check(1, 0, 0, 1);
  await page.evaluate(() => window.probe.resume());
  const secondScore = secondLane === 0 ? 2 : 1;
  for (const [lane, round, score, target] of [[1, 1, 1, 0], [secondLane, 2, secondScore, 2], [2, 3, secondScore + 1, 1]]) {
    await click(lane);
    const input = await page.evaluate(() => window.probe.advance(1));
    assert.equal(input.chosen, lane, entry + ' input at round ' + round);
    await check(29, round, score, target);
  }
  const history = await page.evaluate(() => window.probe.history);
  for (const [index, state] of history.entries()) {
    const round = Math.floor((index + 1) / 50);
    assert.deepEqual(state, {
      round,
      score: [0, 1, secondScore, secondScore + 1][round],
      target: [1, 0, 2, 1][round],
      chosen: (index + 1) % 50 ? [1, secondLane, 2][round] : -1,
    }, entry + ' state at tick ' + (index + 1));
  }
  const counts = await page.evaluate(() => window.probe.dispose());
  // The LittleJS boundary fixture has document lifetime, and is closed by the caller.
  if (!entry.includes('little')) assert.deepEqual(await listeners(), [], entry + ' leaked event listeners');
  await session.detach();
  assert.deepEqual(counts, { releases: 1, pointers: /little|leafer/.test(entry) ? 0 : 4, scheduled: 0, steps: 150 });
}
