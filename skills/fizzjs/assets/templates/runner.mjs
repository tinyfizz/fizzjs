import { createInput } from 'fizzjs/input';
import { stepBody, circleRectOverlap } from 'fizzjs/physics';
import { stage, button, box, disc, colors, ink } from './stage.mjs';

/** @param {import('fizzjs/core').FizzApp} app */
export function createGameScene(app, locale = 'en') {
  const game = stage(app, 'runner', locale, '#ffeddf');
  const { t, scene, world, status } = game;
  let input;
  game.onMount = () => {
    input = scene.trackMount(createInput(app.host));
  };
  const hero = disc(-190, 64, 36, ink);
  hero.add(disc(15, -6, 8, '#ffffff'));
  const gate = box(262, 59, 48, 82, '#e35b46', 12);
  const jumpBtn = button('', 0, 290, 308, jump);
  world.add(disc(115, -170, 90, colors[2]), box(0, 109, 630, 18, ink, 9), gate, hero, jumpBtn);
  const body = { x: -190, y: 64, r: 36, vy: 0 };
  const obstacle = { x: 0, y: 18, w: 48, h: 82 };
  const physics = { gravity: 1650, radius: 36, bounce: 0, bounds: { bottom: 100 } };
  let phase;
  let score;

  function paint() {
    jumpBtn.text = t(phase === 'ready' ? 'start' : 'Jump');
    status.text = t(phase === 'over' ? 'over' : 'gates', { score });
  }

  function jump() {
    if (phase === 'over') return;
    if (phase === 'ready') {
      phase = 'running';
      paint();
    } else if (body.y === 64) body.vy = -720;
  }

  scene.onUpdate = (dt) => {
    if (input.read().confirmJustPressed) jump();
    if (phase !== 'running') return;
    stepBody(body, dt, physics);
    hero.y = body.y;
    gate.x -= Math.min(0.58, 0.34 + score * 0.025) * dt;
    obstacle.x = gate.x - 24;
    if (circleRectOverlap(body, obstacle)) {
      phase = 'over';
      paint();
      jumpBtn.disabled = true;
      scene.camera.shake(5, 140);
    } else if (gate.x < -290) {
      gate.x = 290;
      score++;
      paint();
    }
  };
  game.paint = paint;
  game.onReset = () => {
    input?.reset();
    phase = 'ready';
    score = 0;
    hero.y = body.y = 64;
    body.vy = 0;
    gate.x = 262;
    jumpBtn.disabled = false;
    paint();
  };
  game.reset();
  return { ...game, jumpBtn, snapshot: () => ({ score, phase, y: body.y, gate: gate.x }) };
}
