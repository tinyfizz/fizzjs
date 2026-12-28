import { stage, button, colors, ink } from './stage.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'cards', locale, '#e7f1ff');
  const { t, scene, world, status } = game;
  const deck = [];
  const cards = [];
  const found = new Set();
  let first;
  let pending;
  let moves;

  function paint() {
    cards.forEach((card, index) => {
      const shown = found.has(index) || index === first || index === pending;
      card.text = shown ? ['★', '◆', '♥'][deck[index]] : '?';
      card.fill = shown ? colors[deck[index]] : ink;
      card.label.fill = shown ? ink : '#ffffff';
    });
    status.text = t(found.size === 6 ? 'solved' : 'pairs', { pairs: found.size / 2, moves });
  }
  function flip(i) {
    if (pending !== null || first === i || found.has(i)) return;
    if (first === null) first = i;
    else {
      moves++;
      if (deck[i] === deck[first]) {
        found.add(first);
        found.add(i);
        first = null;
      } else {
        pending = i;
        scene.after(650, () => {
          first = pending = null;
          paint();
        });
      }
    }
    paint();
  }

  for (let i = 0; i < 6; i++) {
    const card = button('?', (i % 3 - 1) * 205, i < 3 ? -142 : 142, 180, () => flip(i));
    card.height = 252;
    card.label.fontSize = 68;
    cards.push(card);
    world.add(card);
  }
  game.paint = paint;
  game.onMount = () => {
    // A mismatch timer is cancelled on unmount. Close the pair before resuming play.
    if (pending !== null) {
      first = pending = null;
      paint();
    }
  };
  game.onReset = () => {
    scene.timers.clear();
    first = pending = null;
    moves = 0;
    found.clear();
    deck.splice(0, 6, 0, 0, 1, 1, 2, 2);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = app.rng.int(0, i);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    paint();
  };
  game.reset();
  return { ...game, cards, snapshot: () => ({ deck: [...deck], moves, pairs: found.size / 2, first, pending }) };
}
