# @tinyfizz/fizzjs-rig

Zero-DOM, zero-WASM 2D skeletal rigging and Live2D-lite character animation for **FizzJS** — works seamlessly with both layered transparent PNG sprites and pure Canvas 2D vector nodes across Web, Douyin Station, and WeChat/Douyin Minigames.

- **`Bone2D` & `Rig2D`** — Declarative JSON bone hierarchy (`root -> body -> head / tail / legs / accessory`) with rest-pose tracking and O(1) bone lookup.
- **`SpringFollow`** — Secondary spring inertia & follow-through for wagging tails, bouncing head oranges, dangling gold chains, and ears.
- **`LookAt2D`** — Smooth gaze & head-tilt tracking toward a target point (e.g. a milk tea cup or pointer).
- **`BlinkController`** — Natural randomized eye-blink controller with deterministic `rng` support (works via `scaleY` squish or open/closed node toggle).
- **`PosePlayer`** — Smooth pose transition and looping multi-keyframe animation clip state machine with automatic cross-fade blending.
- **Biomechanical & Comedy Presets** — `createWalkClip`, `createRunClip`, `createJumpClip`, `createStrikeClip` with built-in physical coordination (opposite arm/leg phase, double-frequency torso bounce, 3-beat anticipation/action/follow-through) plus direct comedy knobs (`sameSideArms: true` for goofy 同手同脚 walks, `exaggeration`, `lean`, `direction`).

## Install

```bash
npm install fizzjs @tinyfizz/fizzjs-rig
```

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
