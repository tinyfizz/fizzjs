# Swap expressions and accessories during playback

[Try the red panda](https://fizzjs.tinyfizz.com/character-slots/) · [Scene and texture map](../assets/character-slots/scene.mjs) · [Browser entry](../assets/character-slots/web.mjs) · [Art specification](character-art.md)

The example HTML uses a source checkout import map. To preview locally from the repository root, run `npm run build:site` followed by `python3 -m http.server 8000 --directory dist/site` and open `http://localhost:8000/character-slots/`.

Install `fizzjs` and `@tinyfizz/fizzjs-rig`. Copy the entire `assets/character-slots` directory. Edit the [manifest](../assets/character-slots/character-art.json) and run `node character-slots/sync-art.mjs` to regenerate the [static module](../assets/character-slots/art.mjs). Use a unique ID for each asset set to isolate the loader cache. In a module next to the copied file, with an existing `app` and `scene`, run this setup once. Adjust position for other designs.

```js
import { createCharacter, preloadTextures } from './scene.mjs';

const actor = createCharacter(await preloadTextures(app));
actor.rig.x = 186;
actor.rig.y = 252;
scene.add(actor.rig);
actor.poses.play('sway', { loop: true, blendMs: 0 });
actor.setExpression('laugh');
actor.setAccessory('crown');
```

The example uses a 400 × 420 design. Mount the scene once. It advances the pose automatically. Call only the two setters from UI handlers or validated action commands. These helpers belong to the example, not the `Rig2D` API.

| Slot | Mechanism | Accepted values | Fallback |
| --- | --- | --- | --- |
| Mouth | Keep a single sprite attached to `mouth`. Assign `mouth.texture` using a preloaded image with the same size, frame and anchor. | `smile`, `laugh`, `surprise` | `smile` |
| Hat | Attach both sprites to `hat` once. Set `cap.visible` and `crown.visible` from the same selected ID. | `none`, `cap`, `crown` | `none` |
| Eyes | Let `BlinkController` scale the separate `eyes` bone. | Blink timing or `actor.blink.triggerBlink()` | Open eyes |

Keep command IDs stable across languages. Check them against a fixed allowlist before indexing your assets. Avoid replacing the rig, replaying clips, allocating sprites, fetching images or adding listeners on each switch. For an atlas update `frame` along with the texture. For a wardrobe without a skeleton consider `Paperdoll2D` from `@tinyfizz/fizzjs-motion`.

## Verify

- In a checkout run `npm run check:character`. In an installed project run `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json`. For the detached Skill use `node .agents/skills/fizzjs/scripts/check-character.mjs --json`. A failure exits nonzero. These commands check the sample beside the script.
- For a trusted project copy use `node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json`. This imports and executes the file. Check `scope` is `project` and inspect `id`, `entry`, `resources` and `checks` before reporting success. A missing file must fail. The [checker](../scripts/check-character.mjs) runs the trusted entry through a [worker](../scripts/character-worker.mjs). Install the entire Skill. Project logs go to stderr, and `--json` produces a single stdout report. A timeout, early exit or exception fails the run. `FIZZ_CHARACTER_TIMEOUT_MS` defaults to 15000, with a maximum of 120000. Process isolation for reporting does not sandbox project code.
- The checker compares decoded pixels and 1,000 live swaps with an uninterrupted control, including placement, order, blink cycles, playback, loads and disposal. For the stock example run `npm run test:character-browser` in the repository with Chromium. It checks paused idle draws, resize, six locales, nine looks, seven motion frames and thirteen injected faults per viewport, each with a clean control. Review the images in `dist/regression/character-slots`. Only after intentional art changes and visual review, run `node scripts/character-browser.mjs --record` against a fresh site build and inspect the diff. Repeat the visual checks on the target device.
- To pause a web preview, use `app.stop()` and call `app.render()` after each change or resize. Resume with `app.start()`. Initial reduced-motion rendering also needs one explicit render.

## Define the expected behavior

The sample scene reads joint positions from `character-art.json` via the generated module. The [check configuration](../assets/character-slots/character-check.json) lives next to the project entry. It describes what to verify independently of the animation implementation. Keep both files and the local non-interlaced RGBA8 PNGs with the entry.

- Set `clip` and signed `speed`. Set `periodMs` to clip duration divided by absolute speed. `PosePlayer.clipTimeMs` is the signed playback clock in milliseconds, unwrapped across loops, or `null` outside clip playback. For each `motion` track specify `bone`, `property` and `minRange` in design units, radians or scale units. `minChanges` counts meaningful changes in 125 samples per period. The checker compares eight cycles, including closure. Use deterministic motion. Include a track that distinguishes the complete cycle. A separate 120-sample probe looks for early repeats across all declared tracks. `bounds` constrains offsets from rest. Declare translating joints explicitly. `restRotation` gives the expected rest angle of every bone in radians. `rotationTolerance` applies to static rotations.
- `blink` sets the eye bone, allowed natural cycles during eight periods, `minClosedMs`, `maxClosedMs` and `maxClosedRatio` relative to open eye height. The forced blink is counted separately. Allow for one sample of timing resolution. `jointTolerance` is in design units.
- `parents` records every bone and its expected parent, with `null` for the rig itself. `fixed` maps texture IDs to bone names. `slots` defines the expression and accessory bones, values, defaults and empty accessory ID. Mirror the IDs in the art manifest and regenerate. `order` lists texture IDs back to front with `$expression` and `$accessory` placeholders. The checker renders after each individual setter in both orders and tests repeats, seeded sequences and unknown keys.
- A compatible factory returns `rig`, `poses`, `blink`, `mouth`, `accessories`, both setters and `snapshot()`. The provided scene uses a fixed skeleton and the sample page has localized controls for its original IDs. Adapt the scene and UI for a different skeleton or controls. The headless CLI accepts project entries. The repository browser suite targets the bundled page and uses its `viewports.desktop` and `viewports.mobile`.
- For each visual mismatch inspect `expected.png`, `actual.png`, `diff.png` and `report.json` under `dist/regression/character-slots/failures/`. Intentional differences appear under `faults/`. Highlighted cells use a 40 × 42 grid. Run `npm run test:consumer-browser` to test a Vite production build under a nested base path. Test on real devices separately.

## Diagnose and update

Use the [art schema](../assets/schemas/character-art.schema.json) and [check schema](../assets/schemas/character-check.schema.json) when editing the two manifests.

The CLI applies the [offline validators](../assets/character-slots/validators.mjs) before loading your module. An entry may declare one desktop or mobile viewport. The studio requires both, its original button IDs and a wider desktop. It uses fixed time steps for swing extremes, intermediate poses, eye closure, reopening and accessory following. Raw PNGs, dimensions, checksums, samples and configuration must match. A changed baseline requires explicit review. Regenerate validators after schema edits with `node scripts/compile-character-schemas.mjs` from the SDK checkout.

Inspect `issues[]`. Schema errors include a file and JSON path. Runtime errors identify the step, cycle and action when available. For `CHARACTER_PERIOD_MISMATCH` compare `expectedMs` and `actualMs`. For `CHARACTER_CLOCK` check the sign of playback speed and duplicate updates. For `CHARACTER_TRANSFORM` compare `bone`, `property` and `actual` against the allowed range. For `CHARACTER_FRAME` inspect the current slot's source rectangle. Preserve the first failing case when you add a regression test.
