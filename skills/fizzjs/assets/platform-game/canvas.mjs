// A Canvas 2D entry for a minigame or web host. No WebGL, DOM or renderer peer.
import { Rect2D, Scene2D } from 'fizzjs/2d';
import { bindHostPointer, createViewGame } from './game.mjs';

export const hostOptions = { keyboardInput: false };

export function createGame(host) {
  const scene = new Scene2D();
  return createViewGame(host, ({ app }, point) => {
    const tile = new Rect2D({ x: 48, y: 48, anchor: 'center', width: 20, height: 20, fill: '#ff0000' });
    scene.add(tile);
    bindHostPointer(app, point);
    return (state) => {
      tile.x = 16 + 32 * state.target;
      app.render();
    };
  }, scene);
}
