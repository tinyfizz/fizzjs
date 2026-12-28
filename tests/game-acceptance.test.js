import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createFrameSampler } from '../examples/starters/frame-sampler.mjs';
import { acceptGame } from '../skills/fizzjs/scripts/acceptance.mjs';
import { createGameScene } from '../skills/fizzjs/assets/templates/idle.mjs';
import { languages, messages, resolveLocale } from '../skills/fizzjs/assets/templates/messages.mjs';
import { games } from '../skills/fizzjs/assets/templates/catalog.mjs';

test('All ten game starters have unique IDs and a scene factory', async () => {
  assert.equal(games.length, 10);
  assert.equal(new Set(games.map(({ id }) => id)).size, 10);
  for (const entry of games) assert.equal(typeof (await entry.load()).createGameScene, 'function');
});

const play = ({ game, tap }) => tap(game.sun);
for (const [name, inject, message] of [
  ['overlap', (game) => game.hudNodes.push(game.resetBtn), /overlaps HUD/],
  ['unsafe bounds', (game) => game.resetBtn.setScale(20), /outside safe area/],
  ['broken restart', (game) => { game.resetBtn.disabled = true; }, /deep-equal/],
  ['unbounded timers', (game) => {
    game.scene.every(1000, () => game.scene.after(60000, () => {}));
  }, /Growing scene/],
]) {
  test('Acceptance rejects ' + name, () => {
    assert.throws(() => acceptGame((app) => {
      const game = createGameScene(app);
      inject(game);
      return game;
    }, play), message);
  });
}

test('Acceptance rejects divergent seeded replays', () => {
  let session = 0;
  assert.throws(() => acceptGame((app) => {
    const game = createGameScene(app);
    const id = session++;
    return { ...game, snapshot: () => ({ ...game.snapshot(), id }) };
  }, play), /Seeded replay diverged/);
});

test('Template translations cover every locale, game and placeholder', () => {
  assert.deepEqual(languages, ['en', 'zh-CN', 'ja', 'ko', 'es', 'pt-BR']);
  const fields = (text) => (text.match(/\{\w+\}/g) || []).sort();
  for (const code of languages) {
    for (const [key, text] of Object.entries(messages.en)) {
      const translated = messages[code][key];
      assert.ok(translated?.trim(), code + ' missing ' + key);
      assert.deepEqual(fields(translated), fields(text), code + ' placeholders in ' + key);
    }
    for (const { id } of games) {
      assert.ok(messages[code][id], id);
      if (id !== 'tap-game') {
        assert.ok(messages[code][id + '.title']);
        assert.ok(messages[code][id + '.hint']);
      }
    }
  }
  assert.equal(resolveLocale('pt-PT', 'ja'), 'pt-BR');
  assert.equal(resolveLocale(null, 'ko', 'es-MX'), 'ko');
  assert.equal(resolveLocale(null, '', 'zh-Hans'), 'zh-CN');
  assert.equal(resolveLocale('xx'), 'en');
});

test('Browser pacing discards warmup and keeps ordered intervals for the report', () => {
  const sample = createFrameSampler({ warmup: 1, samples: 4 });
  for (const timestamp of [0, 900, 911, 951, 967]) assert.equal(sample(timestamp), null);
  assert.deepEqual(sample(979), {
    warmup: 1, samples: 4, p50Ms: 12, p95Ms: 40, p99Ms: 40, over33ms: 1, intervals: [11, 40, 16, 12],
  });
});

test('Translated hints and long cues fit a phone with an exclusion zone', async () => {
  for (const { id, load } of games) {
    const { createGameScene } = await load();
    const host = createHeadlessHost({
      width: 390, height: 844,
      safeArea: {
        safeArea: { left: 0, top: 44, right: 390, bottom: 810 },
        avoidAreas: [{ left: 320, top: 380, right: 390, bottom: 720 }],
      },
    });
    const app = createApp({ host, designWidth: 720, designHeight: 1560, seed: 1 });
    try {
      const game = createGameScene(app);
      app.mount(game.scene);
      game.setSequence?.(Array(5).fill('Blink'));
      for (const locale of languages) {
        game.setLocale(locale);
        app.step(16);
        const labels = [...game.hudNodes, ...(game.world?.children || [])].filter((n) => n.lines);
        for (const label of labels) {
          assert.doesNotMatch(label.text, /\{\w+\}/);
          if (!label.wrap) continue;
          host.ctx.font = label.fontSize + 'px sans-serif';
          for (const line of label.lines) {
            assert.ok(host.ctx.measureText(line).width <= label.width + 1, id + ' ' + locale + ' ' + line);
          }
        }
      }
    } finally {
      app.destroy();
    }
  }
});
