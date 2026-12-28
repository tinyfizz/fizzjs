// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createLaneGame } from '../../skills/fizzjs/assets/platform-game/game.mjs';

export function createGame() {
  return createLaneGame(createHeadlessHost());
}
