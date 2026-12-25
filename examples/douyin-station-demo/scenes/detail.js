// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { NineSlice, Scene2D, Text2D } from '../vendor/fizzjs/2d/index.js';
import { createJuice } from '../vendor/fizzjs/juice/index.js';

export function createDetailScene(_app, state) {
  const scene = new Scene2D({ background: '#111827' });
  const juice = createJuice(scene);

  const heading = new Text2D({
    text: 'FizzJS Detail Mode',
    x: 360,
    y: 300,
    fontSize: 48,
    fontWeight: 'bold',
    fill: '#f8fafc',
    align: 'center',
  });

  const scoreLabel = new Text2D({
    text: `Score: ${state.score}`,
    x: 360,
    y: 420,
    fontSize: 38,
    fontWeight: 'bold',
    fill: '#34d399',
    align: 'center',
  });

  const actionBtn = new NineSlice({
    x: 360,
    y: 860,
    width: 360,
    height: 112,
    anchor: [0.5, 0.5],
    fallbackFill: '#3b82f6',
    fallbackRadius: 28,
  });

  const actionText = new Text2D({
    text: 'Combo +10',
    x: 360,
    y: 860,
    fontSize: 34,
    fontWeight: 'bold',
    fill: '#ffffff',
    align: 'center',
  });

  let combo = 1;
  actionBtn.onTap((pt) => {
    combo += 1;
    state.score += 10;
    scoreLabel.text = `Score: ${state.score}`;
    juice.pop(actionBtn);
    juice.combo(combo, pt);
  });

  scene.add(heading, scoreLabel, actionBtn, actionText);
  return scene;
}
