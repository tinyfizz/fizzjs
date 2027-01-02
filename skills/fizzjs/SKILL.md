---
name: fizzjs
description: Build, port, debug or test FizzJS 2D games for web and minigame hosts. Use for scene layout, input, effects, Rig animation, layered PNGs, character manifests and deterministic gameplay checks.
---

# FizzJS game development

Identify the host, entry point, installed SDK and the change the player should see. Preserve existing project structure and build scripts. Use the installed public subpath declarations in `node_modules/fizzjs` to check APIs.

## Start with the SDK

1. For a new game, copy the [Tap scene](assets/tap-game/scene.mjs) and [test](assets/tap-game/verify.mjs) together into the project, or choose a [playable template](references/templates.md). Tap needs only `fizzjs` and Node.js for headless testing.
2. Keep host setup in the entry. Call `const game = createGameScene(app)` and `app.mount(game.scene)`. Make one interaction playable before adding effects.
3. Run `node verify.mjs` beside the copied scene. Adapt the input and expected state to the game. A successful tap dispatch alone cannot prove that the score changed.

## Keep gameplay portable

- Use one host and clock per app and one writer per input channel. Keep DOM, device APIs and frame scheduling outside scenes. Use `app.assets`, `scene.timers` and `scene.tweens`.
- Put world nodes on `scene` and fixed controls inside a `SafeBox2D` on `scene.hud`. Check HUD hit priority while moving the camera.
- Reserve `app.rng` for rules. Create a visual stream once with `app.rng.fork('visual')`. For manual replay use a positive fixed step and `app.advanceTicks(count)`.
- Cancel pending input on reset. Use `scene.trackMount()` for mount resources and `node.track()` for node resources. Use `app.replaceScene(next)` to discard a scene.

## Verify the edited game

Exercise real input and assert observable results after resize, reset and remount. Check teardown. Inspect pixels on target viewports and report untested devices. For failures record the seed, viewport and actions.

- [Verification](references/testing.md) covers the [acceptance harness](scripts/acceptance.mjs), [API checks](scripts/check-api.mjs) and [project Skill installation](scripts/install.mjs). Use the [template tests](scripts/check-games.mjs) as examples for your own assertions.

## Read as needed

- [Layout and feedback](references/layout.md) · [Host restrictions](references/platform.md) · [Gameplay modules and geometry](references/modules.md)
- [Select extensions per target](references/extensions.md) · [Module planner](scripts/select-modules.mjs) · [Third-party bridges](references/bridge-delivery.md)
- [Layered PNGs](references/character-art.md) · [Expression and accessory slots](references/character-slots.md) · [Vector art](references/vector-art.md)
- For orthogonal tile maps, dynamic tile mutation and platformer/top-down tile AABB collisions, use `TileMap2D`, `parseTileMap`, `loadTileMapSheets` and `resolveTileCollision` from `@tinyfizz/fizzjs-map`. For grid A*, NavMesh A* + Funnel smoothing or weighted graph search, use `@tinyfizz/fizzjs-navigation`.
- For [Rig animation](references/character-animation.md), use `createRigFromManifest` from `@tinyfizz/fizzjs-rig` to build a `Rig2D`. Sample `PosePlayer` before `SpringFollow`, `LookAt2D` and `BlinkController`.
- [Troubleshooting](references/troubleshooting.md) · [Performance](references/performance.md) · [API reference](https://fizzjs.tinyfizz.com/REFERENCE.md)
