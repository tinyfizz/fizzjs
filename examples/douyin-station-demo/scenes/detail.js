// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Button2D, Rect2D, SafeBox2D, Scene2D, Text2D } from '../vendor/fizzjs/2d/index.js';
import { createJuice } from '../vendor/fizzjs/juice/index.js';

export function createDetailScene(_app, state) {
  const scene = new Scene2D({ background: '#111827' });
  const juice = createJuice(scene);

  const hudRoot = new SafeBox2D({
    mode: 'centeredBand',
    padding: [56, 24, 80, 24],
    gap: 24,
    align: 'center',
  });

  const heading = new Text2D({
    text: 'FizzJS Detail Mode',
    fontSize: 48,
    fontWeight: 'bold',
    fill: '#f8fafc',
    align: 'center',
  });

  const scoreLabel = new Text2D({
    text: `Score: ${state.score}`,
    fontSize: 38,
    fontWeight: 'bold',
    fill: '#34d399',
    align: 'center',
  });

  const spacer = new Rect2D({ flex: 1, fill: null });

  let combo = 1;
  const actionBtn = new Button2D({
    width: 360,
    height: 112,
    text: 'Combo +10',
    fill: '#3b82f6',
    pressedFill: '#2563eb',
    radius: 28,
    onTap: (pt) => {
      combo += 1;
      state.score += 10;
      scoreLabel.text = `Score: ${state.score}`;
      juice.pop(actionBtn);
      juice.combo(combo, pt);
    },
  });

  hudRoot.add(heading, scoreLabel, spacer, actionBtn);
  scene.hud.add(hudRoot);
  return scene;
}
