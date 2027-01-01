# Author a FizzJS character

Use `fizzjs@0.10.0` with `@tinyfizz/fizzjs-rig@0.3.0` for character checks. They read `PosePlayer.clipTimeMs`. When upgrading, keep only one spring per bone. Duplicate targets now throw an error.

Use `@tinyfizz/fizzjs-motion` for frame animation (`SpriteAnimator`), clothing slots (`Paperdoll2D`) and spring tweens. Use `@tinyfizz/fizzjs-rig` for articulated characters and pose blending. For hit stop, trails and screen flashes, use `@tinyfizz/fizzjs-effects`. Install only the packages you use.

For final characters and showcase scenes, start with [layered transparent PNG art](character-art.md) and preloaded `Sprite` nodes. Reserve primitive shapes for tests or explicitly requested geometric designs. See [expressions and accessories](character-slots.md) for the running Rig2D example and regression checks.

## Plan the layers

Start with a [working skeleton](../assets/character.json) and a [one-shot nod](../assets/nod.json). Agree on the exported image names and joints before generating clips. Use the same parent-local design coordinates for the art and skeleton. Positive Y points down. Rotation is in radians. Use `zIndex` for back limbs, body and foreground eyes. Set normalized anchors at each image's joint. A resolver must convert `pivotX` and `pivotY` to the visual node's anchor. The manifest does not load images automatically.

Keep the preset names `body`, `head`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg` and `tail` for affected limbs. Missing limbs receive no motion. For custom names pass `bones` to `createWalkClip`, `createRunClip`, `createJumpClip` or `createStrikeClip` and register with `poses.defineClip`. Use `eyes` for the blink target, or specify `controllers.blink.bone`. Supply a matching bone for every requested controller.

## Validate before binding

The [manifest schema](../assets/schemas/rig-manifest.schema.json) references the [clip schema](../assets/schemas/animation-clip.schema.json) using its relative filename. Register both in your editor. This JSON authoring profile accepts the built-in features and serializable controller settings. Pass live nodes, attachments and RNG instances in JavaScript. The validator checks named references within a manifest, duplicate bones, frame order and controller targets. Standalone clips have no skeleton to check against. Embed them under `clips` for that check. Verify image files and licenses separately.

From a checkout after `npm ci` run the following commands. In a consumer project install `ajv@8` as a dev dependency, prefix the SDK paths with `node_modules/fizzjs/` and supply your own file paths.

```bash
node skills/fizzjs/scripts/validate-rig.mjs manifest skills/fizzjs/assets/character.json
node skills/fizzjs/scripts/validate-rig.mjs clip skills/fizzjs/assets/nod.json
```

## Bind and animate

Parse JSON in the host layer. Pass the parsed manifest and clip, the mounted scene, the app and a synchronous `resolvePart(def, bone)` returning a `Sprite` built from an already loaded image for each `part` or `image`. If the art direction is vector-based, return the finished vector node instead.

```js
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

export function addCharacter(app, scene, manifest, clip, resolvePart) {
  const { rig, poses, gaze, blink } = createRigFromManifest(
    { ...manifest, clips: { ...manifest.clips, nod: clip } },
    resolvePart,
    { x: app.designWidth / 2, y: app.designHeight / 2, rng: app.rng.fork('character') },
  );
  scene.add(rig);
  poses.play('nod', { blendMs: 0 });
  return { rig, poses, gaze, blink };
}
```

The scene advances the rig once per update. Do not also tick it manually. `PosePlayer` samples before `SpringFollow`, `LookAt2D` and `BlinkController`. Use a shared coordinate space for gaze targets and origin. Trigger expressions with `poses.transitionTo('curious')` or `blink.triggerBlink()` when available.

Playback checks use `PosePlayer.clipTimeMs` from `@tinyfizz/fizzjs-rig@0.3.0`. Merge duplicate spring targets in older manifests. Check the boolean result of `play()` and `transitionTo()`. Non-finite durations leave the current playback intact.

Each bone may have one spring definition. The CLI and runtime reject duplicates. JSON clips require at least 16 ms. A non-looping clip holds the first pose before a delayed first keyframe and the last pose after the last keyframe. Add `--json` to the validator for file, path, keyword and error details.

Time `t` is a normalized fraction of `durationMs`, ordered strictly from earlier to later. For a one-shot action set `loop: false` and include 0 and 1. Omitted loop defaults to true for custom clips. Position and rotation are rest-pose offsets, scale is a multiplier. For a jump, start at rest, compress, rise with negative Y, land and settle. Use a loop for idle breathing. Check the first, peak and final poses, and verify that a finished one-shot stops. See the [complete Web example](https://fizzjs.tinyfizz.com/en/character-animation.html).

Use `speed: -1` to play a one-shot backward from the end. Zero and non-finite speeds return `false` without interrupting playback. The validator preserves spaces and escapes `/` and `~` in JSON Pointer paths. The empty string `""` points to the root document.

Track clip progress with `PosePlayer.clipTimeMs`. The clock advances by elapsed milliseconds times signed speed across loop boundaries. It is `null` during static transitions or after stopping. For an animated translation, keep the joint at its rest coordinates and specify a relative delta in each keyframe. See [motion validation](character-slots.md#verify).
