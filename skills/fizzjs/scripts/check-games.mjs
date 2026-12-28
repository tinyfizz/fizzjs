import assert from 'node:assert/strict';
import { games } from '../assets/templates/catalog.mjs';
import { languages, messages } from '../assets/templates/messages.mjs';
import { acceptGame } from './acceptance.mjs';

const cases = {
  'tap-game'({ game, tap, snapshot }) {
    tap(game.target, game.boostBtn, game.target);
    assert.equal(snapshot().score, 30);
  },
  'match-3'({ game: { cells, board }, tap, snapshot }) {
    const start = snapshot();
    tap(cells[0], cells[1]);
    assert.deepEqual(snapshot(), start);
    tap(cells[1], cells[6]);
    assert.ok(snapshot().score >= 30);
    assert.equal(snapshot().turns, 11);
    assert.equal(board.findMatches().length, 0);
  },
  merge({ game: { tiles }, drag, advance, snapshot }) {
    const x = tiles[0].x;
    drag(tiles[0], tiles[3]);
    advance(400);
    assert.equal(tiles[0].x, x);
    assert.equal(snapshot().moves, 0);
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 8]]) drag(tiles[a], tiles[b]);
    assert.equal(snapshot().values[8], 32);
    assert.ok(snapshot().finished);
  },
  idle({ game: { sun, buy }, host, tap, advance, snapshot }) {
    tap(buy);
    assert.equal(snapshot().trees, 0);
    tap(sun, sun, sun, buy);
    advance(1100);
    assert.deepEqual(snapshot(), { trees: 1, suns: 1 });
    assert.deepEqual(JSON.parse(host.storage.getItem('fizz-orchard:farm')), snapshot());
  },
  runner({ game, tap, host, advance, snapshot }) {
    tap(game.jumpBtn);
    advance(900);
    host.simulateKey('down', 'Space');
    advance();
    host.simulateKey('up', 'Space');
    assert.ok(snapshot().y < 64);
    advance(950);
    assert.equal(snapshot().score, 1);
    assert.equal(snapshot().y, 64);
    advance(1500);
    assert.equal(snapshot().phase, 'over');
  },
  'virtual-pet'({ game: { feed, play, rig }, tap, advance, snapshot }) {
    const body = rig.getBone('body');
    tap(feed, play);
    advance(260);
    assert.ok(body.y < 0, 'Jump did not lift body');
    advance(650);
    assert.equal(body.y, 0);
    advance(3200);
    assert.equal(snapshot().food, 1);
    for (let i = 0; i < 4; i++) tap(feed, play);
    assert.equal(snapshot().hearts, 5);
  },
  'dress-up'({ game: { hatBtn, coatBtn }, tap, snapshot }) {
    tap(hatBtn, coatBtn, coatBtn, hatBtn, coatBtn, hatBtn, coatBtn);
    assert.equal(snapshot().looks, 3);
  },
  cards({ game: { cards, resetBtn }, tap, advance, snapshot }) {
    const before = snapshot().deck;
    tap(cards[0], cards[before.findIndex((v) => v !== before[0])]);
    assert.notEqual(snapshot().pending, null);
    tap(resetBtn, cards[0]);
    advance(700);
    assert.equal(snapshot().first, 0, 'Stale flip timer');
    const { deck } = snapshot();
    for (const value of new Set(deck)) {
      if (value !== deck[0]) tap(cards[deck.indexOf(value)]);
      tap(cards[deck.lastIndexOf(value)]);
    }
    assert.equal(snapshot().pairs, 3);
  },
  'interest-card'({ game: { card, left, right, t }, swipe, tap, snapshot }) {
    swipe(card, 'right');
    tap(left, right, left, right);
    assert.deepEqual(snapshot().answers, [1, 0, 1, 0, 1]);
    assert.equal(snapshot().text, t('night'));
  },
  character({ game: { buttons, setSequence, resetBtn }, tap, snapshot }) {
    assert.equal(setSequence(['Run']), false);
    assert.ok(setSequence(['Jump']));
    tap(buttons[1]);
    assert.equal(snapshot().phase, 'lost');
    tap(resetBtn);
    for (let i = 0; i < 3; i++) {
      for (const action of snapshot().sequence) tap(buttons[['Jump', 'Blink', 'Wag'].indexOf(action)]);
    }
    assert.equal(snapshot().phase, 'won');
  },
};

// Leave real progress without replaying every complete game for each reset.
const prepareRestart = {
  'tap-game': ({ game, tap }) => tap(game.target),
  'match-3': ({ game, tap }) => tap(game.cells[1], game.cells[6]),
  merge: ({ game, drag }) => drag(game.tiles[0], game.tiles[1]),
  idle: ({ game, tap }) => tap(game.sun),
  runner: ({ game, tap }) => tap(game.jumpBtn),
  'virtual-pet': ({ game, tap }) => tap(game.feed),
  'dress-up': ({ game, tap }) => tap(game.hatBtn),
  cards: ({ game, tap }) => tap(game.cards[0]),
  'interest-card': ({ game, tap }) => tap(game.left),
  character: ({ game, tap }) => tap(game.buttons[0]),
};

const restart = {
  cards: (state) => assert.deepEqual([state.first, state.pending, state.moves, state.pairs], [null, null, 0, 0]),
  character: (state) => assert.deepEqual([state.phase, state.step, state.round], ['playing', 0, 1]),
};

const args = process.argv.slice(2);
const json = args.includes('--json');
const [id, ...extra] = args.filter((arg) => arg !== '--json');
const results = [];
const selected = games.filter((entry) => !id || entry.id === id);
if (!selected.length || extra.length) {
  const message = 'Expected one game ID. Choose ' + games.map((g) => g.id).join(', ');
  if (json) console.log(JSON.stringify({ ok: false, message }));
  else console.error(message);
  process.exit(1);
}
for (const entry of selected) {
  let language;
  try {
    const { createGameScene } = await entry.load();
    for (const locale of languages) {
      language = locale;
      acceptGame((app) => createGameScene(app, locale), (controls) => {
        const { game, snapshot } = controls;
        cases[entry.id](controls);
        const before = snapshot();
        const title = game.hudNodes[0].text;
        game.setLocale(locale === 'en' ? 'ja' : 'en');
        assert.notEqual(game.hudNodes[0].text, title);
        game.setLocale(locale);
        assert.equal(game.hudNodes[0].text, title);
        assert.deepEqual(snapshot(), before, 'Language change altered progress');
        if (entry.id !== 'tap-game') assert.equal(title, messages[locale][entry.id + '.title']);
      }, restart[entry.id], 1, prepareRestart[entry.id]);
      results.push({ id: entry.id, locale, ok: true });
    }
    if (!json) console.log('PASS', entry.id, languages.join(', '));
  } catch (error) {
    results.push({ id: entry.id, locale: language, ok: false, message: error.message,
      expected: error.expected, actual: error.actual });
    if (!json) console.error('FAIL', entry.id, language, error);
    process.exitCode = 1;
  }
}
if (json) console.log(JSON.stringify({ ok: !process.exitCode, seed: 1, results }));
