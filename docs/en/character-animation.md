# 2D character animation

> Use `fizzjs@0.10.0` with `@tinyfizz/fizzjs-rig@0.3.0` for character checks. They read `PosePlayer.clipTimeMs`. When upgrading, keep only one spring per bone. Duplicate targets now throw an error.

[Change the red panda’s expression and hat](https://fizzjs.tinyfizz.com/character-slots/?lang=en) · [Scene source](../../skills/fizzjs/assets/character-slots/scene.mjs) · [Art manifest](../../skills/fizzjs/assets/character-slots/character-art.json)

## Prepare layered artwork

For production characters and visual demos, preload transparent PNG layers and display them with `Sprite`. Reserve geometric placeholders for prototypes and tests. Use vector artwork when the design calls for it.

- Confirm usage rights. Keep a master canvas at the design size and name exports by variant within a slot, such as `smile.png`. At 2× resolution, draw a 104 × 68 px texture at 52 × 34 design units.
- Leave overlap at rotating joints. Record the pivot relative to each exported layer, including transparent padding. Map `pivotX` and `pivotY` to the normalized `anchor`. Check `zIndex` with the head tilted.
- Leave replaceable features off the base face. Export every mouth on the same canvas with the same pivot. Preload all variants before mounting and report missing files by name.

## Swap parts during playback

Import `preloadTextures` and `createCharacter` from the sample’s `scene.mjs`. Load the layers once with `const textures = await preloadTextures(app)`, then call `const actor = createCharacter(textures)`. Position `actor.rig`, call `scene.add(actor.rig)` once and start `actor.poses.play('sway')`. Use the two sample methods below while the panda moves.

- **Same size and pivot** — `actor.setExpression('laugh')` changes the existing mouth’s `Sprite.texture`. Choose `smile`, `laugh` or `surprise`. Unknown keys fall back to `smile`.
- **Different shapes** — `actor.setAccessory('crown')` switches `visible` on child sprites already attached to the rig. Only `cap` or `crown` can show at once. `none` and unknown keys hide both.

Keep `BlinkController` in charge of the eyes. Reuse nodes and textures so a swap leaves the playing clip and its timeline intact. Try all nine combinations during motion. Check `actor.snapshot()` and watch for jumps, clipped edges, duplicate hats or a growing node count.

Run `npm run check:character` in the repository or `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json` in an installed project. Test your own artwork on the target device too.

## Check your own character

Copy the entire `character-slots` folder. Edit the ID, filenames, size, anchors and joints in `character-art.json`. Run `node sync-art.mjs` there to rebuild `art.mjs` with static PNG references. The editable layers in `source/` use the Apache-2.0 license. For packaged hosts pass a complete path map to `preloadTextures(app, urls)` or supply decoded images to `createCharacter(textures)`.

Without `--entry` the checker only tests the bundled panda. For a trusted project using the same slots, bones and sway clip, run the following from the project root. Check `scope`, `id` and `resources` in the report. Adapt the checker for other skeletons.

```bash
node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
```

In the repository, `npm run test:character-browser` compares nine paused looks against a visual baseline and injects image and layer faults. Pausing stops the loop. Changes and resizes redraw on demand. Check light fringes against a dark background, overlap at joints, identical mouth pivots and hat order. Let only the blink controller scale the eyes.

### Acceptance configuration

[character-check.json](../../skills/fizzjs/assets/character-slots/character-check.json)

The scene uses the regenerated joint offsets. In `character-check.json` set the clip period (`periodMs`), minimum range per track (`minRange`), blink limits, joint tolerance, slot defaults and draw order. Match the slot IDs to the art manifest. Each setter is checked separately over eight animation cycles. Concurrent requests with the same key and URL share a load. Unload a cached key before changing its URL.

With `--json`, project logs go to stderr and stdout contains one report. The default timeout is 15 seconds. Each desktop and mobile fault must pass a clean control first. Under `dist/regression/character-slots/`, inspect `expected.png`, `actual.png`, `diff.png` and `report.json` in `failures/` for unexpected differences and `faults/` for injected examples. Run `npm run test:consumer-browser` for the packaged Vite build under a nested path.

### Schemas and diagnostics

[character-art.schema.json](https://fizzjs.tinyfizz.com/schemas/character-art.schema.json) · [character-check.schema.json](https://fizzjs.tinyfizz.com/schemas/character-check.schema.json)

Use the two schemas below for editor hints. The CLI validates the files offline. For a full PNG omit `frame`. For an atlas use `x`, `y`, `w` and `h` in source pixels. Update the frame when changing textures. Check initial button selection and accessible labels against the configured defaults.

Set `periodMs` to the clip duration divided by the absolute value of `speed`. `PosePlayer.clipTimeMs` is the signed clock in milliseconds across loops. It returns `null` outside clip playback. For `CHARACTER_PERIOD_MISMATCH` compare `expectedMs` with `actualMs` in `issues[]`. Look up the affected bone, step and `hint` before editing.

`restRotation` records angles in radians. Declare translation tracks and set `bounds` relative to rest. `maxClosedRatio` limits closed eye height relative to open height. Set `minClosedMs` and `maxClosedMs`. Only natural blinks count towards the frequency range. The CLI accepts one mobile or desktop viewport. The studio needs both. Each viewport has nine static looks and seven timed frames covering sway, blinking and hat movement. Baseline checks compare the PNGs, sampled colors, dimensions and configuration.

## Test the rig without images

Tap the character to make it jump and watch it blink on its own.

Paste this into a fresh Vite entry file. Three circles form the character, so there are no assets to download.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

```js
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createWebHost } from 'fizzjs/host/web';
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);
const app = createApp({ host: createWebHost({ canvas }), seed: 42 });
const scene = new Scene2D({ background: '#14172b' });

const { rig, poses } = createRigFromManifest({
  x: 360,
  y: 780,
  skeleton: [
    { name: 'body', children: [{ name: 'eyes', y: -18, zIndex: 1 }] },
  ],
  features: ['jump', 'blink'],
}, null, { rng: app.rng.fork('character') });

const body = new Circle2D({ radius: 96, anchor: 'center', fill: '#34d399' });
rig.attach('body', body);
for (const x of [-32, 32]) {
  rig.attach('eyes', new Circle2D({
    x, radius: 11, anchor: 'center', fill: '#14172b', interactive: false,
  }));
}
body.onTap(() => poses.play('jump', { blendMs: 60 }));
scene.add(rig);
app.mount(scene);
app.start();
```

## How the bones move

The `eyes` bone inherits the jump from `body`. Blinking changes only the vertical scale of the eyes.

The scene updates `Rig2D` automatically. Calling `rig.tick()` again advances playback twice. Add `SpringFollow` to a tail, `LookAt2D` to the head or `BlinkController` to the eyes.

## From shapes to sprites

Preload the PNG layers and have `resolvePart(def, bone)` return a `Sprite` for each `part` or `image`. Compare HD and vector art in the [demo](../demo/).

For interchangeable outfits or frame animation, use `Paperdoll2D` or `SpriteAnimator` from `@tinyfizz/fizzjs-motion`. Add trails and hit stops with `@tinyfizz/fizzjs-effects`.

The 35 KiB gzip limit covers `core + 2d + juice + host/web`. Measure optional packages and artwork separately.

## Validate JSON assets

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

In a game project with FizzJS installed, add Ajv as a development dependency. Replace the filenames below. Embed clips under `clips` to check bone references.

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```

Use one spring per bone. JSON clips require at least 16 ms. One-shot clips hold the first pose before a delayed first keyframe and hold the last pose after the final keyframe. Append `--json` for structured errors.

Use `speed: -1` to play a one-shot backward from the end. Zero and non-finite speeds return `false` without interrupting playback. The validator preserves spaces and escapes `/` and `~` in JSON Pointer paths. The empty string `""` points to the root document.
