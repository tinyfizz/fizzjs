// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { CustomNode2D, NineSlice, Scene2D, Text2D } from '../vendor/fizzjs/2d/index.js';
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

  const title = new Text2D({
    text: 'FizzJS Feed',
    x: 360,
    y: 260,
    fontSize: 52,
    fontWeight: 'bold',
    fill: '#ffffff',
    stroke: '#0f172a',
    strokeWidth: 6,
    align: 'center',
  });

  const scoreLabel = new Text2D({
    text: `Score: ${state.score}`,
    x: 360,
    y: 360,
    fontSize: 36,
    fontWeight: 'bold',
    fill: '#fde047',
    align: 'center',
  });

  const orb = new CustomNode2D({
    x: 360,
    y: 740,
    width: 180,
    height: 180,
    anchor: [0.5, 0.5],
    draw(ctx) {
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(90, 90, 82, 0, Math.PI * 2);
      ctx.fill();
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

  const detailBtn = new NineSlice({
    x: 360,
    y: 1180,
    width: 360,
    height: 104,
    anchor: [0.5, 0.5],
    fallbackFill: '#f97316',
    fallbackRadius: 52,
  });

  const detailText = new Text2D({
    text: 'Play Full Mode',
    x: 360,
    y: 1180,
    fontSize: 32,
    fontWeight: 'bold',
    fill: '#ffffff',
    align: 'center',
  });

  detailBtn.onTap(() => {
    juice.pop(detailBtn);
    state.enterDetail();
  });

  scene.add(title, scoreLabel, orb, detailBtn, detailText);
  return scene;
}
