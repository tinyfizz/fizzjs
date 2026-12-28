import { stage, button, colors } from './stage.mjs';
import { buddy } from './buddy.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'virtual-pet', locale, '#edf8ef');
  const { t, world, scene, status } = game;
  const { rig, blink, poses, springs, face } = buddy(app, world);
  let food;
  let hearts;
  const feed = button('', -144, 256, 260, () => {
    food = Math.min(4, food + 2);
    blink.triggerBlink();
    springs.tail.impulse({ rotation: 5 });
    paint();
  }, colors[2]);
  const play = button('', 144, 256, 260, () => {
    food--;
    hearts++;
    poses.play('jump');
    paint();
  });
  world.add(feed, play);
  function paint() {
    feed.disabled = food === 4 || hearts === 5;
    play.disabled = food === 0 || hearts === 5;
    feed.text = t('feed');
    play.text = t('play');
    status.text = hearts === 5 ? t('friends') + ' ♥ ♥ ♥ ♥ ♥' : t('food', { food, hearts });
    face.fill = food ? colors[1] : '#96b7c2';
  }
  function startClock() {
    return scene.every(4000, () => {
      if (food && hearts < 5) {
        food--;
        paint();
      }
    });
  }
  let timer;
  game.onMount = () => { timer = startClock(); };
  game.paint = paint;
  game.onReset = () => {
    timer?.cancel();
    if (scene.app) timer = startClock();
    poses.stop();
    rig.resetPose();
    springs.tail.reset();
    food = 1;
    hearts = 0;
    paint();
  };
  game.reset();
  return { ...game, feed, play, rig, poses, snapshot: () => ({ food, hearts }) };
}
