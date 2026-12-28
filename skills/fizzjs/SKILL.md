---
name: fizzjs
description: Build, port, debug or test FizzJS 2D games for web and minigame hosts. Use for FizzJS scene layout, input, effects, Rig character animation, JSON manifests and deterministic gameplay verification.
---

# FizzJS game development

Identify the target host, existing entry point, installed package versions and the interaction the player should see. Preserve the project's structure. For a new game, start from the smallest playable loop and verify it before adding effects.

## Choose the relevant resource

- New game — adapt [scene.mjs](assets/tap-game/scene.mjs) and [verify.mjs](assets/tap-game/verify.mjs) together. The factory returns an object. Mount its `scene` and keep the other handles for tests.
- Layout, safe areas, localized text or visual feedback — [Layout and feedback](references/layout.md).
- Platform integration, lifecycle, Canvas restrictions or third-party SDKs — [Host boundaries](references/platform.md).
- Boards, drag and drop, input, physics, storage, audio or UI — [Module selection](references/modules.md).
- Skeletal characters — [Rig authoring](references/character-animation.md). Use `@tinyfizz/fizzjs-rig` for a `Rig2D` with `Bone2D` attachments or `createRigFromManifest`. The scene samples `PosePlayer` before `SpringFollow`, `LookAt2D` and `BlinkController`.
- Gameplay tests and failure diagnosis — [Verification](references/testing.md).

Look up unfamiliar calls in the [quick reference](../../REFERENCE.md), then check the installed subpath's declarations. Use the package export map for paths such as `fizzjs/input/2d`. Avoid guessing option names. The [AI index](../../llms.txt) links to longer guides.

## Runtime invariants

- Import only required public subpaths. Keep DOM, device APIs and frame scheduling in the host or browser entry point. Use `app.assets`, `app.rng`, `scene.timers` and `scene.tweens` in scenes.
- Put gameplay on `scene` and fixed overlays on `scene.hud`. Start HUD layout with `SafeBox2D`. Verify hit priority and coordinates while the camera moves.
- Prefer `app.replaceScene(next)` when discarding a scene. Use `scene.trackMount()` for mount lifetime and `node.track()` or `node.onDestroy()` for node lifetime.
- Exercise the requested interaction using real input and assert an observable state change. Check reset and teardown. For visual changes, inspect the rendered game on the target viewport. Report any unverified host behavior.
