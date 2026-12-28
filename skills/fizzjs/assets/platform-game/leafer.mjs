// Leafer handles its own interaction and redraw. Pass hostOptions to createWebHost.
import { Leafer, Rect, PointerEvent } from 'leafer-ui';
import { createViewGame } from './game.mjs';

export const hostOptions = { pointerInput: false, keyboardInput: false };

function size(layout) {
  return { width: layout.logicalWidth, height: layout.logicalHeight, pixelRatio: layout.dpr };
}

export function createGame(host) {
  return createViewGame(host, ({ app }, point) => {
    // The DOM canvas belongs to the caller. Leafer may detach it on destroy.
    const { canvas } = host;
    const { parentNode, nextSibling, width, height } = canvas;
    const style = canvas.style.cssText;
    app.track(() => {
      canvas.style.cssText = style;
      canvas.width = width;
      canvas.height = height;
      if (parentNode && !canvas.parentNode) {
        parentNode.insertBefore(canvas, nextSibling?.parentNode === parentNode ? nextSibling : null);
      }
    });
    const view = new Leafer({ view: canvas, ...size(app.layout), type: 'draw' });
    app.track(() => view.destroy(true));
    const tile = new Rect({ fill: '#ff0000' });
    view.add(tile);
    view.on(PointerEvent.DOWN, (event) => {
      const { x, y } = app.layout.screenToDesign(event.x, event.y);
      point(x, y);
    });
    app.track(app.on('resize', (layout) => view.resize(size(layout))));
    return (state) => {
      const { scale, dpr, offsetX, offsetY } = app.layout;
      tile.x = (offsetX + (6 + 32 * state.target) * scale) / dpr;
      tile.y = (offsetY + 38 * scale) / dpr;
      tile.width = tile.height = 20 * scale / dpr;
    };
  });
}
