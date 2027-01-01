# @tinyfizz/fizzjs-rig

Use `fizzjs@0.10.0` with `@tinyfizz/fizzjs-rig@0.3.0` for character checks. They read `PosePlayer.clipTimeMs`. When upgrading, keep only one spring per bone. Duplicate targets now throw an error.

An optional zero-DOM, zero-WASM 2D skeletal animation runtime for **FizzJS**. Attach layered PNG sprites or Canvas 2D nodes to bones, then drive them with poses, clips and procedural controllers. Define the skeleton in JavaScript or a FizzJS manifest. Visual timeline editing requires a separate tool.

[Build a blinking character that jumps on tap](https://fizzjs.tinyfizz.com/en/character-animation.html) · [2D 角色动画](https://fizzjs.tinyfizz.com/zh-CN/character-animation.html)

- **`Bone2D` & `Rig2D`** — Declarative JSON bone hierarchy (`root -> body -> head / tail / legs / accessory`) with rest-pose tracking and O(1) bone lookup.
- **`SpringFollow`** — Secondary spring inertia & follow-through for wagging tails, bouncing head oranges, dangling gold chains, and ears.
- **`LookAt2D`** — Smooth gaze & head-tilt tracking toward a target point (e.g. a milk tea cup or pointer).
- **`BlinkController`** — Natural randomized eye-blink controller with deterministic `rng` support (works via `scaleY` squish or open/closed node toggle).
- **`PosePlayer`** — Smooth pose transition and looping multi-keyframe animation clip state machine with automatic cross-fade blending.
- **`createRigFromManifest(manifest, resolvePart?, options?)`** — Builds `{ rig, poses, gaze, blink, springs, features, manifest }` directly from a declarative rig manifest object.
- **Biomechanical & Comedy Presets** — `createWalkClip`, `createRunClip`, `createJumpClip`, `createStrikeClip` with built-in physical coordination (opposite arm/leg phase, double-frequency torso bounce, 3-beat anticipation/action/follow-through) plus direct comedy knobs (`sameSideArms: true` for same-side arm and leg motion, `exaggeration`, `lean`, `direction`).

## Install

Requires `fizzjs >=0.10.0 <0.11.0`.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

## Validate JSON assets

Use the [manifest schema](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) and [clip schema](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json). From a game project with `fizzjs` installed, add `ajv@8` as a dev dependency and run `node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json`. For a standalone clip use `clip action.json`. Check referenced bones by validating the clip inside the manifest. See the [authoring guide](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md).

Declare a single spring per bone. Duplicate bindings fail before artwork resolution. JSON clips require at least 16 ms. One-shot clips hold the nearest endpoint outside the keyed interval. Use `player.play('jump', { loop: false, speed: -1 })` to play backwards from the end and complete once at time zero. Speed defaults to 1. Zero and non-finite speeds return `false` without interrupting playback. Add `--json` to the validator to read structured diagnostics.

`PosePlayer.clipTimeMs` gives the unwrapped clip clock in milliseconds. Looping clips start at zero and advance by signed speed times elapsed time. A reverse one-shot starts at its duration. Outside clip playback the getter returns `null`.

## Quick Example

```js
import { Rig2D, SpringFollow, LookAt2D, BlinkController, PosePlayer } from '@tinyfizz/fizzjs-rig';

const rig = new Rig2D({
  x: 360,
  y: 640,
  bones: [
    {
      name: 'body',
      children: [
        { name: 'tail', x: 56, y: -32 },
        { name: 'head', y: -110, children: [{ name: 'orange', y: -64 }] },
      ],
    },
  ],
});

const orangeSpring = rig.use(new SpringFollow(rig.getBone('orange'), { stiffness: 240, damping: 16 }));
const gaze = rig.use(new LookAt2D(rig.getBone('head'), { maxRotation: 0.12, originX: 360, originY: 530 }));
const poses = rig.use(new PosePlayer(rig, {
  poses: {
    idle: { body: { y: 0 }, tail: { rotation: 0 } },
    smug: { head: { rotation: -0.08 }, tail: { rotation: 0.25 } },
  },
}));

scene.add(rig);
gaze.setTarget(480, 500);
orangeSpring.impulse({ y: -320 });
poses.transitionTo('smug', { durationMs: 180 });
```

## License

Apache-2.0 © TinyFizz
