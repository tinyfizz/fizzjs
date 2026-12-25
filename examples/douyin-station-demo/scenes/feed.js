// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Button2D, Circle2D, Rect2D, SafeBox2D, Scene2D, Text2D } from '../vendor/fizzjs/2d/index.js';
import { createJuice } from '../vendor/fizzjs/juice/index.js';

export function createFeedScene(_app, state) {
  const scene = new Scene2D({
    background: {
      type: 'linear',
      stops: [
        { offset: 0, color: '#1b1d3a' },
        { offset: 1, color: '#0f1224' },
      ],
    },
  });

  const juice = createJuice(scene);

  // World-space interactive orb (affected by camera shake)
  const orb = new Circle2D({
    x: 360,
    y: 760,
    radius: 86,
    anchor: 'center',
    fill: '#34d399',
    stroke: '#a7f3d0',
    strokeWidth: 6,
  });

  // Fixed safe-area HUD (immune to camera shake and clears Douyin avoidAreas)
  const hudRoot = new SafeBox2D({
    mode: 'centeredBand',
    padding: [48, 24, 64, 24],
    gap: 18,
    align: 'center',
  });

  const title = new Text2D({
    text: 'FizzJS Feed',
    fontSize: 52,
    fontWeight: 'bold',
    fill: '#ffffff',
    stroke: '#0f172a',
    strokeWidth: 6,
    align: 'center',
  });

  const scoreLabel = new Text2D({
    text: `Score: ${state.score}`,
    fontSize: 36,
    fontWeight: 'bold',
    fill: '#fde047',
    align: 'center',
  });

  const spacer = new Rect2D({ flex: 1, fill: null });

  const detailBtn = new Button2D({
    width: 360,
    height: 104,
    text: 'Play Full Mode',
    fill: '#f97316',
    pressedFill: '#ea580c',
    radius: 52,
    onTap: () => {
      juice.pop(detailBtn);
      state.enterDetail();
    },
  });

  orb.onTap((pt) => {
    state.score += 1;
    scoreLabel.text = `Score: ${state.score}`;
    juice.pop(orb);
    juice.burst(pt);
    juice.floatText(pt, '+1');
    juice.shake(scene.camera, 6, 120);
  });

  hudRoot.add(title, scoreLabel, spacer, detailBtn);
  scene.add(orb);
  scene.hud.add(hudRoot);
  return scene;
}
