// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// One fresh document per game. LittleJS installs document listeners and initializes once.
import {
  drawRect, engineInit, engineObjectsDestroy, engineStep, mainCanvas, mousePosScreen,
  mouseWasPressed, RED, setCanvasFixedSize, setCanvasPixelRatio, setEngineManualStep,
  setGLEnable, setShowSplashScreen, setSoundEnable, timeDelta, vec2,
} from 'littlejsengine';
import { createLaneGame } from '../../skills/fizzjs/assets/platform-game/game.mjs';

export const hostOptions = { keyboardInput: false, pointerInput: false };

export async function createGame(createHost) {
  setEngineManualStep(true);
  setShowSplashScreen(false);
  setSoundEnable(false);
  setGLEnable(false);
  setCanvasFixedSize(vec2(96, 96));
  setCanvasPixelRatio(devicePixelRatio);
  let game;
  let disposed = false;
  function init() {
    game = createLaneGame(createHost(mainCanvas));
  }
  function update() {
    if (disposed || game.app.isPaused) return;
    if (mouseWasPressed(0)) game.choose(Math.floor(mousePosScreen.x / 32));
    game.frame(timeDelta * 1000);
  }
  function render() {
    if (disposed) return;
    drawRect(vec2(16 + 32 * game.state.target, 48), vec2(20, 20), RED, 0, false, true);
  }
  try {
    await engineInit(init, update, undefined, render);
    if (!game) throw new Error('LittleJS requires a fresh document');
  } catch (error) {
    game?.dispose();
    throw error;
  }
  return {
    app: game.app,
    state: game.state,
    step(frames) {
      if (!disposed) engineStep(frames);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      game.dispose();
      engineObjectsDestroy(true);
    },
  };
}
