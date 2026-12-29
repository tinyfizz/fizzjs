import { createStorage } from 'fizzjs/storage';
import { stage, button, disc, label, colors } from './stage.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'idle', locale);
  const { t, world, scene, status } = game;
  const store = createStorage(app.host, { namespace: 'fizz-orchard' });
  let unsaved = false;
  let saved = { suns: 0, trees: 0 };
  try {
    saved = store.getJSON('farm', saved);
  } catch {
    unsaved = true;
  }
  const readable = !unsaved;
  let suns = Number.isSafeInteger(saved?.suns) && saved.suns >= 0 ? saved.suns : 0;
  let trees = Number.isSafeInteger(saved?.trees) && saved.trees >= 0 ? saved.trees : 0;
  const sun = disc(0, -75, 155, colors[2]);
  sun.interactive = true;
  const rays = label('✦', -75, 146, '#ffffff');
  const buy = button('', 0, 245, 430, () => {
    if (suns < cost()) return;
    suns -= cost();
    trees++;
    save();
  });
  function cost() {
    return 3 + trees * 2;
  }
  function paint() {
    status.text = t('income', { suns, trees }) + (unsaved ? ' · ' + t('unsaved') : '');
    buy.text = t('tree', { cost: cost() });
    buy.disabled = suns < cost();
  }
  function save() {
    if (!readable) return paint();
    try {
      store.setJSON('farm', { suns, trees });
      unsaved = false;
    } catch {
      unsaved = true;
    }
    paint();
  }
  sun.onTap(() => {
    suns++;
    rays.rotation += 0.24;
    save();
  });
  world.add(disc(0, -75, 214, '#ffe4a4'), sun, rays, buy);
  function startClock() {
    return scene.every(1000, () => {
      if (!trees) return;
      suns += trees;
      save();
    });
  }
  let timer;
  game.onMount = () => { timer = startClock(); };
  game.paint = paint;
  game.onReset = () => {
    timer?.cancel();
    if (scene.app) timer = startClock();
    trees = suns = rays.rotation = 0;
    save();
  };
  paint();
  return { ...game, sun, buy, snapshot: () => ({ suns, trees }) };
}
