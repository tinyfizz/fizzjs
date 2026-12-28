// One command per 50 simulation ticks. The game owns outcomes, views only read them.
import { createApp } from 'fizzjs/core';

export function createLaneGame(host, scene = null) {
  const app = createApp({ host, renderer: scene ? '2d' : 'none', fixedStepMs: 10,
    designWidth: 96, designHeight: 96 });
  const state = { round: 0, score: 0, target: 1, chosen: -1 };
  let ticks = 0;
  let disposed = false;
  app.track(() => { disposed = true; });
  function choose(lane) {
    if (disposed || app.isPaused || state.chosen !== -1) return;
    if (Number.isInteger(lane) && lane >= 0 && lane < 3) state.chosen = lane;
  }
  function update() {
    if (++ticks < 50) return;
    ticks = 0;
    if (state.chosen === state.target) state.score++;
    state.round++;
    state.target = (state.target + 2) % 3;
    state.chosen = -1;
  }
  if (scene) scene.onUpdate = update;
  app.mount(scene || { update });
  function frame(dtMs) {
    app.update(dtMs);
    return state;
  }
  return { app, state, choose, frame, dispose: () => app.destroy(), get disposed() { return disposed; } };
}

// Register each resource as it is allocated so later failures release earlier resources.
export function createViewGame(host, setup, scene = null) {
  const game = createLaneGame(host, scene);
  const { app } = game;
  try {
    const point = (x, y) => {
      if (y >= 0 && y < 96 && app.layout.isPointInteractive(x, y)) game.choose(Math.floor(x / 32));
    };
    const draw = setup(game, point);
    if (typeof draw !== 'function') throw new TypeError('Expected a draw function');
    const update = game.frame;
    game.frame = (dtMs) => {
      if (!game.disposed) update(dtMs);
      if (!game.disposed) draw(game.state);
      return game.state;
    };
    return game;
  } catch (error) {
    try { game.dispose(); } catch (cleanup) { console.error('View cleanup failed', cleanup); }
    throw error;
  }
}

export function bindHostPointer(app, point) {
  app.track(app.on('unhandledPointerDown', point));
}
