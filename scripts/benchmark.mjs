// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { compareReports } from './perf-trend.mjs';
import { measureActivity } from './workload-activity.mjs';
import { measureHeap } from './heap-growth.mjs';
import { parseArgs } from 'node:util';
import { createApp } from 'fizzjs/core';
import { Grid2D, Rect2D, Scene2D, Text2D } from 'fizzjs/2d';
import { ParticlePool } from 'fizzjs/juice';
import { createHeadlessHost, getNodeCenterScreen, tapNode } from 'fizzjs/host/headless';
import { games } from '../skills/fizzjs/assets/templates/catalog.mjs';
import { buddy } from '../skills/fizzjs/assets/templates/buddy.mjs';

const { values: options } = parseArgs({
  options: {
    output: { type: 'string' }, compare: { type: 'string' }, check: { type: 'boolean' },
  },
});
const config = {
  version: 3, seed: 42, width: 390, height: 844, dpr: 2, dtMs: 16,
  warmup: 120, frames: 480, trials: options.check ? 1 : 5,
};
const environment = { node: process.version, os: process.platform, arch: process.arch, cpu: cpus()[0]?.model };
const results = { config, environment, workloads: {} };

// Include normal player actions in the timed frame. Repeat a 120-frame round.
const actions = {
  'tap-game': (g) => g.target,
  'match-3': (g, i) => g.cells[[1, 6, 0, 1, 2, 3][i]],
  idle: (g, i) => i === 3 ? g.buy : g.sun,
  runner: (g, i) => i === 0 || i === 3 ? g.jumpBtn : null,
  'virtual-pet': (g, i) => i % 2 ? g.play : g.feed,
  'dress-up': (g, i) => i % 2 ? g.hatBtn : g.coatBtn,
  cards: (g, i) => g.cards[i],
  'interest-card': (g, i) => i % 2 ? g.left : g.right,
  character: (g) => {
    const { sequence, step } = g.snapshot();
    return g.buttons[['Jump', 'Blink', 'Wag'].indexOf(sequence[step])];
  },
};

function template(id, createGameScene) {
  return (app) => {
    const game = createGameScene(app);
    app.mount(game.scene);
    const input = (frame) => {
      const tick = frame % 120;
      if (tick === 119) tapNode(app, game.resetBtn);
      if (tick % 20) return;
      const i = tick / 20;
      if (id === 'merge') {
        if (i >= 4) return;
        const a = getNodeCenterScreen(app, game.tiles[i]);
        const b = getNodeCenterScreen(app, game.tiles[[1, 2, 3, 8][i]]);
        app.host.simulatePointer('down', a.x, a.y);
        app.host.simulatePointer('move', b.x, b.y);
        app.host.simulatePointer('up', b.x, b.y);
      } else {
        const target = actions[id](game, i);
        if (target) tapNode(app, target);
      }
    };
    input.game = game;
    return input;
  };
}

const workloads = {
  'nodes-1000'(app) {
    const scene = new Scene2D();
    for (let i = 0; i < 1000; i++) {
      scene.add(new Rect2D({ x: i % 25 * 28, y: Math.floor(i / 25) * 38, width: 20, height: 20, fill: '#097' }));
    }
    app.mount(scene);
    return (frame) => { scene.camera.offsetX = frame % 10; };
  },
  'layout-100'(app) {
    const scene = new Scene2D();
    const grid = new Grid2D({ columns: 10, cellWidth: 68, cellHeight: 88 });
    const cells = Array.from({ length: 100 }, () => new Text2D({ text: '0', fontSize: 20 }));
    grid.add(...cells);
    scene.hud.add(grid);
    app.mount(scene);
    return (frame) => { cells[frame % cells.length].text = String(frame); };
  },
  'particles-500'(app) {
    const scene = new Scene2D();
    const pool = new ParticlePool({ max: 500, rng: app.rng });
    scene.add(pool);
    pool.burst({ x: 360, y: 780, count: 500, lifeMs: 60000, gravity: 0, speed: 10 });
    assert.equal(pool.activeCount, 500);
    app.mount(scene);
    return () => {};
  },
};
for (const [count, columns] of [[20, 4], [100, 10]]) {
  workloads[`rig-${count}`] = (app) => {
    const scene = new Scene2D();
    const actors = Array.from({ length: count }, (_, i) => {
      const actor = buddy(app, scene);
      actor.rig.x = (i % columns + 0.5) * 720 / columns;
      actor.rig.y = (Math.floor(i / columns) + 0.55) * 1500 / (count / columns);
      actor.rig.setScale(1.6 / columns);
      return actor;
    });
    app.mount(scene);
    return (frame) => {
      if (frame % 30 === 0) for (const actor of actors) actor.poses.play('jump');
    };
  };
}
for (const { id, load } of games) workloads[id] = template(id, (await load()).createGameScene);

function trial(setup) {
  const host = createHeadlessHost(config);
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: config.seed });
  const times = [];
  let peakOps = 0;
  let totalOps = 0;
  try {
    const start = performance.now();
    const input = setup(app);
    app.step(config.dtMs);
    const firstFrameMs = performance.now() - start;
    for (let i = 0; i < config.warmup + config.frames; i++) {
      host.ctx.ops.length = 0;
      const before = performance.now();
      input(i);
      app.step(config.dtMs);
      const elapsed = performance.now() - before;
      if (i < config.warmup) continue;
      times.push(elapsed);
      peakOps = Math.max(peakOps, host.ctx.ops.length);
      totalOps += host.ctx.ops.length;
    }
    assert.ok(totalOps > 0, 'Empty frame trace');
    return { firstFrameMs, times, peakOps, totalOps };
  } finally {
    app.destroy();
  }
}

function percentile(samples, fraction) {
  const ordered = samples.slice().sort((a, b) => a - b);
  return Number(ordered[Math.ceil(fraction * ordered.length) - 1].toFixed(5));
}

// Rotate through all workloads before repeating one, spreading samples over time.
const trials = Object.keys(workloads).map((id) => [id, []]);
for (let i = 0; i < config.trials; i++) {
  for (const [id, runs] of trials) runs.push(trial(workloads[id]));
}
for (const [id, runs] of trials) {
  const { peakOps, totalOps } = runs[0];
  assert.ok(runs.every((r) => r.peakOps === peakOps && r.totalOps === totalOps), id + ' unstable operation count');
  // Give each trial one vote, so a single slow process pause cannot dominate the tail.
  const median = (fraction) => percentile(runs.map((r) => percentile(r.times, fraction)), 0.5);
  results.workloads[id] = {
    firstFrameMs: percentile(runs.map((r) => r.firstFrameMs), 0.5),
    p50Ms: median(0.5), p95Ms: median(0.95), p99Ms: median(0.99),
    peakOps, totalOps,
  };
}
for (const [id, setup] of Object.entries(workloads)) {
  const host = createHeadlessHost(config);
  const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: config.seed });
  try {
    const { totalOps, activity } = measureActivity(id, app, setup, config);
    assert.equal(totalOps, results.workloads[id].totalOps, id + ' replay diverged from timed workload');
    results.workloads[id].activity = activity;
  } finally {
    app.destroy();
  }
}
console.log('Verified workload activity (untimed replay)');
console.table(Object.fromEntries(Object.entries(results.workloads).map(([id, w]) => [id, w.activity])));
if (global.gc) {
  results.memory = {};
  results.remount = {};
  for (const [id, setup] of Object.entries(workloads)) {
    const reuseHost = createHeadlessHost(config);
    const reuseApp = createApp({ host: reuseHost, designWidth: 720, designHeight: 1560, seed: config.seed });
    try {
      const input = setup(reuseApp);
      const scene = reuseApp.scene;
      reuseApp.step(config.dtMs);
      results.remount[id] = measureHeap(() => {
        reuseApp.mount(null);
        reuseApp.mount(scene);
        reuseHost.ctx.ops.length = 0;
        reuseApp.step(config.dtMs);
        input(0);
        reuseApp.step(config.dtMs);
      });
    } finally {
      reuseApp.destroy();
    }
    results.memory[id] = measureHeap(() => {
      const host = createHeadlessHost(config);
      const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: config.seed });
      try {
        const input = setup(app);
        app.step(config.dtMs);
        for (let i = 0; i < 24; i++) {
          host.ctx.ops.length = 0;
          input(i);
          app.step(config.dtMs);
        }
      } finally {
        app.destroy();
      }
    });
  }
  console.log('Post-GC heap growth (bytes)');
  console.table(Object.fromEntries(Object.entries(results.memory).map(([name, data]) => [name, {
    growth: data.growthBytes, remount: results.remount[name].growthBytes, perCycle: data.bytesPerCycle,
  }])));
}
console.log(environment, config);
console.table(Object.fromEntries(Object.entries(results.workloads).map(([id, { activity, ...timings }]) => [id, timings])));
if (options.output) writeFileSync(options.output, JSON.stringify(results, null, 2) + '\n');
if (options.check) {
  assert.ok(results.memory, 'Run with --expose-gc for memory checks');
  for (const [id, memory] of Object.entries(results.memory)) {
    const retained = results.remount[id];
    assert.ok(retained.growthBytes <= retained.budgetBytes, id + ' exceeded remount heap budget');
    assert.ok(memory.growthBytes <= memory.budgetBytes, id + ' exceeded retained heap budget');
  }
  const budgets = JSON.parse(readFileSync(new URL('./benchmark-budgets.json', import.meta.url)));
  assert.deepEqual(Object.keys(budgets).sort(), Object.keys(workloads).sort(), 'Missing benchmark budget');
  for (const [id, { peakOps, totalOps }] of Object.entries(results.workloads)) {
    const budget = budgets[id];
    assert.ok(peakOps <= budget.peakOps && totalOps <= budget.totalOps, id + ' exceeded Canvas operation budget');
    assert.ok(totalOps >= budget.totalOps * 0.7, id + ' workload dropped unexpectedly');
  }
}
if (options.compare) {
  const baseline = JSON.parse(readFileSync(options.compare));
  compareReports([baseline, results], ['baseline', 'current'], { gate: true });
}
