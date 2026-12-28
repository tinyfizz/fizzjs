import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost, getNodeCenterScreen, tapNode, swipeNode } from 'fizzjs/host/headless';

const phone = {
  safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
  avoidAreas: [{ left: 320, top: 380, right: 390, bottom: 720 }],
};
const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** @param {{ safeArea: typeof phone.safeArea, avoidAreas?: typeof phone.avoidAreas }} area */
export function checkHud(app, nodes, area) {
  const { safeArea, avoidAreas = [] } = area;
  assert.ok(nodes.length, 'Missing HUD probes');
  const bounds = [];
  for (const [i, node] of nodes.entries()) {
    const name = `HUD[${i}] ${node.text}`;
    let parent = node;
    while (parent) {
      assert.ok(parent.visible && !parent.destroyed && parent.alpha > 0 &&
        parent.scaleX && parent.scaleY, name + ' hidden or collapsed');
      if (parent === app.scene.hud) break;
      parent = parent.parent;
    }
    assert.ok(parent && node.visible && node.width > 0 && node.height > 0, name + ' missing from HUD');
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => {
      const point = node.localToGlobal((x - node.anchor[0]) * node.width, (y - node.anchor[1]) * node.height);
      return app.layout.designToScreen(point.x, point.y);
    });
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    const rect = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    assert.ok(rect.left >= safeArea.left && rect.top >= safeArea.top && rect.right <= safeArea.right &&
      rect.bottom <= safeArea.bottom, name + ' outside safe area ' + JSON.stringify(rect));
    assert.ok(!avoidAreas.some((other) => overlaps(rect, other)), name + ' intersects avoid area');
    assert.ok(!bounds.some((other) => overlaps(rect, other)), name + ' overlaps HUD');
    bounds.push(rect);
  }
  return bounds;
}

// Instrument this test app only. Count unique subscriptions, including explicit off().
function monitorListeners(app, host) {
  const subscriptions = new Map();
  const group = (key) => {
    if (!subscriptions.has(key)) subscriptions.set(key, new Set());
    return subscriptions.get(key);
  };
  const on = app.on.bind(app);
  const off = app.off.bind(app);
  app.on = (event, fn) => {
    const remove = on(event, fn);
    const set = group('app:' + event);
    set.add(fn);
    return () => { set.delete(fn); remove(); };
  };
  app.off = (event, fn) => {
    group('app:' + event).delete(fn);
    off(event, fn);
  };
  app.once = (event, fn) => {
    const remove = app.on(event, (...args) => { remove(); fn(...args); });
    return remove;
  };
  for (const key of ['onResize', 'onVisibilityChange', 'onMuteChange', 'onPointer', 'onKey']) {
    const subscribe = host[key].bind(host);
    const set = group(key);
    host[key] = (fn) => {
      const remove = subscribe(fn);
      set.add(fn);
      return () => { set.delete(fn); remove(); };
    };
  }
  return () => Array.from(subscriptions.values()).reduce((sum, set) => sum + set.size, 0);
}

function resources(app, scene, subscriptions) {
  const counts = {
    nodes: 0, inputs: 0, subscriptions: subscriptions(),
    timers: scene.timers.count, tweens: scene.tweens.count,
    appTimers: app.timers.count, appTweens: app.tweens.count,
  };
  function visit(node) {
    assert.ok([node.x, node.y, node.scaleX, node.scaleY, node.rotation].every(Number.isFinite), 'Invalid transform');
    counts.nodes++;
    for (const key of ['_tapHandlers', '_downHandlers', '_upHandlers', '_dragHandlers', '_swipeHandlers']) {
      counts.inputs += node[key].length;
    }
    for (const child of node.children) visit(child);
  }
  visit(scene);
  visit(scene.hud);
  return counts;
}

function replay(createGameScene, play, checkRestart, seed, stress, prepareRestart) {
  const host = createHeadlessHost({ width: 390, height: 844, dpr: 2, safeArea: phone });
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed });
  const subscriptions = monitorListeners(app, host);
  const trace = [];
  function advance(ms = 16) {
    for (; ms > 0; ms -= 16) {
      host.ctx.ops.length = 0;
      host.advanceFrame(Math.min(ms, 16));
    }
  }
  try {
    const game = createGameScene(app);
    const { scene, hudNodes, snapshot } = game;
    app.mount(scene);
    app.start();
    advance();
    assert.ok(host.ctx.ops.some(({ op }) => ['fillText', 'drawImage', 'fill', 'stroke', 'strokeText', 'fillRect'].includes(op)),
      'Empty first frame');
    const baseline = resources(app, scene, subscriptions);
    function checkGrowth(phase) {
      const current = resources(app, scene, subscriptions);
      for (const key of Object.keys(current)) {
        assert.ok(current[key] <= baseline[key],
          `Growing scene: ${key} ${baseline[key]} -> ${current[key]} at ${phase}`);
      }
    }
    const initial = structuredClone(snapshot());
    trace.push(initial);
    /** @type {{ safeArea: typeof phone.safeArea, avoidAreas?: typeof phone.avoidAreas }} */
    let area = phone;
    const inspect = () => checkHud(app, hudNodes, area);
    const bounds = inspect();
    scene.camera.offsetX = 50;
    scene.camera.zoom = 1.2;
    advance();
    assert.deepEqual(checkHud(app, hudNodes, phone), bounds, 'Moving HUD');
    scene.camera.offsetX = 0;
    scene.camera.zoom = 1;
    advance();
    function controlsFor(current, recordTrace) {
      function record() {
        checkHud(app, current.hudNodes, area);
        if (recordTrace) trace.push(structuredClone(current.snapshot()));
      }
      const tap = (...nodes) => {
        for (const node of nodes) {
          assert.ok(tapNode(app, node), 'Tap failed');
          advance();
          record();
        }
      };
      function drag(from, to) {
        for (const type of /** @type {const} */ (['down', 'move', 'up'])) {
          const p = getNodeCenterScreen(app, type === 'down' ? from : to);
          assert.ok(p, 'Missing drag coordinates');
          host.simulatePointer(type, p.x, p.y);
          advance();
        }
        record();
      }
      function swipe(node, direction) {
        assert.ok(swipeNode(app, node, direction));
        advance();
        record();
      }
      return { game: current, app, host, tap, drag, swipe, advance, snapshot: current.snapshot, record };
    }
    function round(controls, prepare, expected, phase) {
      const { game: current, snapshot, record } = controls;
      const before = structuredClone(snapshot());
      prepare(controls);
      record();
      const progress = structuredClone(snapshot());
      assert.notDeepEqual(progress, before, 'No observable progress before ' + phase);
      const button = current.resetBtn;
      let hits = 0;
      const receive = () => { hits++; };
      // onTap enables interaction. Never make an inert button pass by probing it.
      if (button.interactive) button.onTap(receive);
      try {
        assert.ok(tapNode(app, button), 'Missing restart coordinates at ' + phase);
      } finally {
        button.offTap(receive);
      }
      advance();
      record();
      advance(500);
      checkHud(app, current.hudNodes, area);
      const restored = snapshot();
      checkRestart(restored, expected);
      assert.equal(hits, 1, 'Restart button did not receive one tap at ' + phase);
      assert.notDeepEqual(restored, progress, 'Restart did not clear progress at ' + phase);
    }
    round(controlsFor(game, true), play, initial, 'first restart');
    checkGrowth('first restart');
    const phoneTrace = trace.slice();
    if (stress) {
      const controls = controlsFor(game, false);
      for (const [width, height] of [[320, 568], [768, 1024], [844, 390]]) {
        host.setSafeArea(null);
        host.setViewport(width, height, 1);
        advance();
        area = { safeArea: { left: 0, top: 0, right: width, bottom: height } };
        inspect();
        round(controls, play, initial, 'viewport restart');
      }
      for (let i = 1; i <= 50; i++) {
        round(controls, prepareRestart, initial, 'restart ' + i);
        checkGrowth('restart ' + i);
      }
      for (let i = 0; i < 20; i++) {
        advance(1600);
        inspect();
        checkGrowth('frame ' + (i + 1) * 100);
      }
    }
    function discard(old) {
      app.replaceScene(null);
      assert.ok(old.destroyed && !old.timers.count && !old.tweens.count &&
        !app.timers.count && !app.tweens.count && !subscriptions(), 'Scene resources retained');
    }
    discard(scene);
    const end = structuredClone(snapshot());
    advance(4200);
    assert.deepEqual(snapshot(), end, 'Old scene still updating');
    if (stress) {
      host.setViewport(390, 844, 2);
      host.setSafeArea(phone);
      area = phone;
      for (let i = 0; i < 5; i++) {
        const next = createGameScene(app);
        app.mount(next.scene);
        advance();
        checkHud(app, next.hudNodes, phone);
        const mounted = resources(app, next.scene, subscriptions);
        app.mount(null);
        advance();
        app.mount(next.scene);
        advance();
        checkHud(app, next.hudNodes, phone);
        assert.deepEqual(resources(app, next.scene, subscriptions), mounted, 'Resources changed on remount');
        const fresh = structuredClone(next.snapshot());
        round(controlsFor(next, false), prepareRestart, fresh, 'remount restart ' + (i + 1));
        discard(next.scene);
      }
    }
    return phoneTrace;
  } finally {
    app.destroy();
    advance();
    assert.equal(host.ctx.ops.length, 0, 'Draw after destroy');
  }
}

/**
 * @template {{ scene: import('fizzjs/2d').Scene2D, snapshot: () => unknown }} Game
 * @typedef {(controls: {
 *   game: Game, app: import('fizzjs/core').FizzApp, host: ReturnType<typeof createHeadlessHost>,
 *   snapshot: Game['snapshot'], advance: (ms?: number) => void,
 *   tap: (...nodes: import('fizzjs/2d').Node2D[]) => void,
 *   drag: (from: import('fizzjs/2d').Node2D, to: import('fizzjs/2d').Node2D) => void,
 *   swipe: (node: import('fizzjs/2d').Node2D, direction: 'left'|'right'|'up'|'down') => void
 * }) => void} Play
 */

/**
 * @template {{ scene: import('fizzjs/2d').Scene2D, snapshot: () => unknown }} Game
 * @param {(app: import('fizzjs/core').FizzApp) => Game} createGameScene
 * @param {Play<Game>} play
 * @param {Play<Game>} [prepareRestart] Shorter input path leaving observable progress for each stress reset.
 */
export function acceptGame(createGameScene, play, checkRestart = assert.deepEqual, seed = 1, prepareRestart = play) {
  const expected = replay(createGameScene, play, checkRestart, seed, false, prepareRestart);
  const actual = replay(createGameScene, play, checkRestart, seed, true, prepareRestart);
  assert.deepEqual(actual, expected, 'Seeded replay diverged');
}
