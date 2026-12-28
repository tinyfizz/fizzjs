import { createDropZone, makeDraggable } from 'fizzjs/dnd';
import { stage, button, colors, box } from './stage.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'merge', locale, '#edeaff');
  const { t, world, scene, status } = game;
  const tiles = [];
  const values = [];
  const slots = [];
  let finished;
  let moves;
  function paint() {
    for (const [i, tile] of tiles.entries()) {
      tile.text = String(values[i]);
      tile.fill = colors[(Math.log2(values[i]) - 1) % 4];
      tile.interactive = !finished;
    }
    status.text = finished ? t('fused') : t('best', { moves, best: Math.max(...values) });
  }
  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * 204;
    const y = (Math.floor(i / 3) - 1) * 204;
    const base = box(x, y, 194, 194, '#d2cdf6', 38);
    const tile = button('', x, y, 170, undefined, colors[0]);
    tile.height = 166;
    tile.label.fontSize = 56;
    world.add(base, tile);
    slots.push(base);
    tiles.push(tile);
  }
  const zones = slots.map((slot, i) => createDropZone(slot, {
    /** @param {number} from */
    accept: (from) => !finished && from !== i && values[from] === values[i],
    onDrop: ({ data: from }) => {
      moves++;
      values[i] *= 2;
      values[from] = app.rng.pick([2, 2, 4]);
      finished = values[i] >= 32;
      handles[from].reset();
      paint();
    },
  }));
  const handles = tiles.map((tile, i) => scene.track(makeDraggable(tile, {
    data: i, zones, snap: 'none', tweens: scene.tweens,
  })));
  game.paint = paint;
  function restoreSlots() {
    tiles.forEach((tile, i) => {
      scene.tweens.killOf(tile);
      handles[i].reset();
      tile.x = slots[i].x;
      tile.y = slots[i].y;
    });
  }
  game.onMount = restoreSlots;
  game.onReset = () => {
    moves = 0;
    finished = false;
    values.splice(0, 9, 2, 2, 4, 8, 4, 2, 4, 8, 16);
    restoreSlots();
    paint();
  };
  game.reset();
  return { ...game, tiles, snapshot: () => ({ moves, values: [...values], finished }) };
}
