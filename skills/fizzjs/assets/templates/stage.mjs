// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { Button2D, Circle2D, Node2D, Rect2D, SafeBox2D, Scene2D, Text2D } from 'fizzjs/2d';
import { translator } from './messages.mjs';

export const ink = '#18334b';
export const colors = ['#ff977d', '#62d3c0', '#ffcf62', '#abacf8'];
export const disc = (x, y, radius, fill) => new Circle2D({ x, y, radius, fill, anchor: 'center', interactive: false });
export const box = (x, y, width, height, fill, radius = 24) =>
  new Rect2D({ x, y, width, height, fill, radius, anchor: 'center', interactive: false });
export const label = (text, y, fontSize, fill = ink) => new Text2D({
  text, y, fontSize, fill, anchor: 'center', align: 'center', fontWeight: 'bold', interactive: false,
});

export function button(text, x, y, width, onTap, fill = ink) {
  return new Button2D({
    x, y, width, height: 98, text, onTap, fill, depth: 7, radius: 30,
    hitPadding: 0, padding: 8, fontSize: 32, textColor: fill === ink ? '#ffffff' : ink,
  });
}

// World coordinates are relative to the middle of a 640 × 800 play area.
/** @param {import('fizzjs/core').FizzApp} app */
export function stage(app, id, locale, background = '#fff5dd') {
  const i18n = translator(locale);
  const { t } = i18n;
  class GameScene extends Scene2D {
    onMount(owner) {
      super.onMount(owner);
      fit();
      for (const event of ['resize', 'safeAreaChange']) this.trackMount(owner.on(event, fit));
      game.onMount();
    }
  }
  const scene = new GameScene({ background });
  const world = new Node2D();
  scene.add(world);
  const hud = new SafeBox2D({ mode: 'centeredBand', padding: [44, 18], gap: 18, align: 'center' });
  const heading = label(t(id + '.title'), 0, 52);
  const status = label('', 0, 34, '#335873');
  const prompt = label(t(id + '.hint'), 0, 27, '#335873');
  prompt.wrap = true;
  function reset() {
    scene.cancelPointers(true);
    game.onReset();
  }
  const resetBtn = button(t('reset'), 0, 0, 250, reset);
  hud.add(heading, status, new Rect2D({ flex: 1, fill: null }), prompt, resetBtn);
  scene.hud.add(hud);
  function setLocale(next) {
    i18n.setLocale(next);
    heading.text = t(id + '.title');
    prompt.text = t(id + '.hint');
    resetBtn.text = t('reset');
    game.paint();
  }
  const game = {
    t, setLocale, scene, world, status, resetBtn, reset, hudNodes: [heading, status, prompt, resetBtn],
    onMount() {}, onReset() {}, paint() {},
  };
  function fit() {
    const safe = app.layout.getSafeRect();
    const band = app.layout.centeredBand(safe.top, safe.height);
    const width = Math.min(640, Math.max(1, band.width - 40));
    status.wrap = width < 480;
    world.x = band.centerX;
    world.y = (safe.top + safe.bottom) / 2;
    world.setScale(Math.max(0.01, Math.min(width / 640, (safe.height - 480) / 800)));
    for (const node of [heading, status, prompt]) node.width = width;
    resetBtn.width = Math.min(250, width);
  }
  fit();
  return game;
}
