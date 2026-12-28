# Optional modules

Import only the subpaths used by the game.
- `fizzjs/ui`: `Badge2D`, `IconButton2D`, `Modal2D`, `RichText2D`, `Toast2D` — zero-DOM casual UI kit (pill badges, icon+subtitle+badge buttons, click-blocking modals, inline multi-color text, auto-fading toasts).
- `fizzjs/grid`: `GridBoard` — 2D board model (`swap`, `neighbors4`/`neighbors8`, `findMatches`, `collapseGravity`, `cellToDesign`/`designToCell`) for match-3, Gomoku, 2048, Minesweeper, puzzles.
- `fizzjs/fsm`: `createStateMachine` — deterministic game-loop FSM (`title` → `playing` → `gameover`) with `allow` guards and `elapsedMs`.
- `fizzjs/input`: `createInput(app.host)` — pure keyboard (`WASD`/arrows) and W3C gamepad input (zero 2D dependency).
- `fizzjs/input/2d`: `VirtualJoystick2D`, `DPad2D` — zero-DOM virtual touch controls.
- `fizzjs/storage`: `createStorage(app.host, { namespace })` — cross-host persistence (`localStorage` / `*StorageSync` / memory).
- `fizzjs/dnd`: `createDropZone`, `makeDraggable` — drag lift, zone hover, center snap, tween return.
- `fizzjs/physics`: `aabbOverlap`, `circleOverlap`, `circleRectOverlap`, `stepBody`, `predictTrajectory`, `checkStackBalance`, `resolveCircleCollision`, `createObjectPool`.
- `fizzjs/audio-synth`: `createAudioSynth`, `createMetronome`, `noteToFreq` — Web Audio procedural synth & BPM clock (not for Douyin Station).
- `fizzjs/i18n`: `createI18n`, `SUPPORTED_LOCALES` — Interpolation with seven preset locale codes & fallback chain.
- `fizzjs/host/web` & `fizzjs/host/headless`: standard browser host & deterministic headless test host (`tapNode`, `swipeNode`, `getNodeCenterScreen`).
- Official host extension `@tinyfizz/fizzjs-host-minigame`: `createMinigameHost` (`wx`/`tt`/`TTMinis.game`/`ks`/`my`) and `@tinyfizz/fizzjs-host-minigame/douyin-station` (`createDouyinStationHost`, `createStationBridgeHost`).
- Built-in `fizzjs/2d` & `fizzjs/juice`: `ProgressBar2D` (gradient fill), `Node2D.onSwipe`, `Node2D.blendMode` (`'source-over' | 'lighter'`), `buildLinearGradient`, `drawRoundedRectPath`, `drawBoxSurface` (`gloss` + gradient `fill`), `Scene2D({ clear: false, background: 'transparent' | { type: 'image', image } })`, global `createApp({ fontFamily, renderer })`, plus `juice.confetti`, `juice.countUp`, `juice.pulse`.
