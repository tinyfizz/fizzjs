// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { createMinigameHost } from '@tinyfizz/fizzjs-host-minigame';
import { createGame as createCanvasGame } from '../../skills/fizzjs/assets/platform-game/canvas.mjs';

export function createGame(api) {
  return createCanvasGame(createMinigameHost({ api }));
}
