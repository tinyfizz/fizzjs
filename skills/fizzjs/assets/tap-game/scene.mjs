import {
  Button2D,
  Circle2D,
  Grid2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';

export function createGameScene(app) {
  const scene = new Scene2D({
    background: {
      type: 'linear',
      stops: [
        { offset: 0, color: '#14172b' },
        { offset: 1, color: '#0b0d18' },
      ],
    },
  });

  const juice = createJuice(scene);
  let score = 0;
  let multiplier = 1;

  // 1. World layer (affected by camera shake/zoom)
  const target = new Circle2D({
    x: app.designWidth / 2,
    y: app.designHeight / 2,
    radius: 84,
    anchor: 'center',
    fill: '#34d399',
    stroke: '#a7f3d0',
    strokeWidth: 6,
  });
  scene.add(target);

  // 2. Fixed HUD layer (immune to camera shake, respects SafeArea + AvoidAreas)
  const hud = new SafeBox2D({
    mode: 'centeredBand',
    padding: [36, 24, 48, 24],
    gap: 16,
    align: 'stretch',
  });

  const topBar = new Stack2D({
    direction: 'row',
    justify: 'space-between',
    align: 'center',
    padding: [14, 20],
    fill: 'rgba(30, 41, 59, 0.85)',
    radius: 18,
  });

  const title = new Text2D({ text: 'Fizz Tap', fontSize: 30, fontWeight: 'bold' });
  const scoreText = new Text2D({ text: '0', fontSize: 34, fontWeight: 'bold', fill: '#fde047' });
  topBar.add(title, scoreText);

  const playWindowSpacer = new Rect2D({ flex: 1, fill: null });

  const actionGrid = new Grid2D({ columns: 2, gap: 14 });
  const boostBtn = new Button2D({
    text: 'Fever x2',
    height: app.metrics.buttonHeight,
    fill: '#f97316',
    pressedFill: '#ea580c',
    radius: 22,
    onTap: () => {
      multiplier = 2;
      boostBtn.text = '2x active';
      juice.pop(boostBtn);
    },
  });
  const resetBtn = new Button2D({
    text: 'Reset',
    height: app.metrics.buttonHeight,
    fill: '#334155',
    pressedFill: '#1e293b',
    radius: 22,
    onTap: () => {
      score = 0;
      multiplier = 1;
      boostBtn.text = 'Fever x2';
      scoreText.text = '0';
      juice.pop(resetBtn);
    },
  });
  actionGrid.add(boostBtn, resetBtn);

  target.onTap((pt) => {
    const points = 10 * multiplier;
    score += points;
    scoreText.text = String(score);
    juice.pop(target);
    juice.burst(pt);
    juice.floatText(pt, `+${points}`);
    juice.shake(scene.camera, 6, 120);
  });

  hud.add(topBar, playWindowSpacer, actionGrid);
  scene.hud.add(hud);
  return { scene, target, scoreText, boostBtn, resetBtn };
}
