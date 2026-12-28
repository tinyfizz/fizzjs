import { stage, button, colors, label } from './stage.mjs';

const choices = [
  ['sunrise', 'midnight'], ['forest', 'city'], ['book', 'party'], ['lake', 'ocean'], ['tea', 'coffee'],
];

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'interest-card', locale, '#fcf0dc');
  const { t, world, status } = game;
  const answers = [];
  const card = button('', 0, -80, 520, undefined, colors[2]);
  card.height = 454;
  card.label.fontSize = 42;
  const left = button('', -146, 275, 268, () => choose(0));
  const right = button('', 146, 275, 268, () => choose(1));
  const mark = label('', -129, 62);
  card.add(mark);
  card.onSwipe(({ direction }) => {
    if (direction === 'left' || direction === 'right') choose(direction === 'right' ? 1 : 0);
  }, 60);
  world.add(card, left, right);
  function choose(side) {
    if (answers.length >= choices.length) return;
    // Invalidate other gestures that started on the previous question.
    game.scene.cancelPointers(true);
    answers.push(side);
    paint();
  }
  function paint() {
    const i = answers.length;
    const pair = choices[i]?.map((key) => t(key));
    card.fill = colors[(i + 2) % 4];
    left.visible = right.visible = Boolean(pair);
    mark.text = pair ? '↔' : '✦';
    if (pair) {
      status.text = t('choice', { n: i + 1 });
      card.text = t('either', { a: pair[0], b: pair[1] });
      left.text = '← ' + pair[0];
      right.text = pair[1] + ' →';
    } else {
      status.text = t('tempo');
      card.text = answers.reduce((a, b) => a + b, 0) >= 3 ? t('night') : t('morning');
    }
  }
  game.paint = paint;
  game.onReset = () => {
    answers.length = 0;
    paint();
  };
  game.reset();
  return { ...game, card, left, right, snapshot: () => ({ answers: [...answers], text: card.text }) };
}
