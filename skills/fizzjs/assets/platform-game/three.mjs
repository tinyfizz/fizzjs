// WebGL owns the drawing buffer. WebHost owns pointer input. The caller owns the frame loop.
import { WebGLRenderer, Scene, OrthographicCamera, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { bindHostPointer, createViewGame } from './game.mjs';

export const hostOptions = { keyboardInput: false };

export function createGame(host) {
  return createViewGame(host, ({ app }, point) => {
    const renderer = app.track(new WebGLRenderer({ canvas: host.canvas }));
    const scene = new Scene();
    const camera = new OrthographicCamera(0, 96, 96, 0, 0.1, 20);
    camera.position.z = 10;
    const geometry = app.track(new BoxGeometry(20, 20, 2));
    const material = app.track(new MeshBasicMaterial({ color: 0xff0000 }));
    const tile = new Mesh(geometry, material);
    scene.add(tile);
    function resize(layout) {
      const { scale, offsetX, offsetY, physicalWidth, physicalHeight } = layout;
      renderer.setDrawingBufferSize(layout.logicalWidth, layout.logicalHeight, layout.dpr);
      camera.left = -offsetX / scale;
      camera.right = (physicalWidth - offsetX) / scale;
      camera.bottom = -offsetY / scale;
      camera.top = (physicalHeight - offsetY) / scale;
      camera.updateProjectionMatrix();
    }
    resize(app.layout);
    app.track(app.on('resize', resize));
    bindHostPointer(app, point);
    return (state) => {
      tile.position.set(16 + 32 * state.target, 48, 0);
      renderer.render(scene, camera);
    };
  });
}
