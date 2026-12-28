import { Paperdoll2D } from '@tinyfizz/fizzjs-motion';
import { stage, button, box, disc, colors, ink } from './stage.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'dress-up', locale, '#ffe9ed');
  const { t, world, status } = game;
  const names = ['peach', 'mint', 'honey'];
  const doll = new Paperdoll2D({ slots: ['coat', 'head', 'hat'] });
  const head = disc(0, -100, 114, '#ffcfaa');
  head.add(disc(-41, -8, 12, ink), disc(41, -8, 12, ink), box(0, 36, 35, 10, ink, 5));
  doll.setSlot('head', head);
  let hat;
  let coat;
  let looks;
  const hatBtn = button('', -144, 282, 252, () => {
    hat = (hat + 1) % 3;
    change();
  });
  const coatBtn = button('', 144, 282, 252, () => {
    coat = (coat + 1) % 3;
    change();
  });
  world.add(doll, hatBtn, coatBtn);
  function change() {
    const cap = box(0, -219, 184, 108, colors[hat], 44);
    cap.add(box(0, 42, 276, 33, colors[hat], 16), disc(0, -56, 23, '#ffffff'));
    const jacket = box(0, 79, 222, 198, colors[coat], 56);
    for (const y of [-26, 18, 62]) jacket.add(disc(0, y, 9, '#ffffff'));
    doll.setSlot('hat', cap, { destroyPrevious: true });
    doll.setSlot('coat', jacket, { destroyPrevious: true });
    if (hat === (looks + 1) % 3 && coat === (looks + 2) % 3) looks++;
    hatBtn.disabled = coatBtn.disabled = looks === 3;
    paint();
  }
  function paint() {
    hatBtn.text = t('hat');
    coatBtn.text = t('coat');
    status.text = looks === 3 ? t('complete') : t('brief', {
      n: looks + 1, hat: t(names[(looks + 1) % 3]), coat: t(names[(looks + 2) % 3]),
    });
  }
  game.paint = paint;
  game.onReset = () => {
    hat = coat = looks = 0;
    change();
  };
  game.reset();
  return { ...game, hatBtn, coatBtn, doll, snapshot: () => ({ hat, coat, looks }) };
}
