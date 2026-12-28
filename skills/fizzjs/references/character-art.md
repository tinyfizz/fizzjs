# Prepare character art for Rig2D

For a finished character or visual showcase, default to preloaded transparent PNG layers rendered by `Sprite`. Use intentional vector art if requested. Keep primitive stand-ins in prototypes and tests. If final art is unavailable, identify the missing layers and label any temporary preview. Do not silently ship a placeholder.

## Plan before drawing

1. Confirm the art direction, rights to use and redistribute each asset, target design size, pixel density and expected camera zoom. Keep the layered source and attribution with the project. Budget compressed transfer size and decoded memory separately (roughly four bytes per pixel for RGBA8).
2. Draw a neutral pose on one master canvas. Define joints, front-to-back order and parent-local offsets in design units. Extend hidden portions past each rotating joint. Test the largest bend and both extremes of the idle motion.
3. Separate eyes, mouth and interchangeable accessories from the base. Paint the area underneath them. Use one neutral light, outline width and palette. Export consistent casing and unique names such as `smile.png` and `crown.png`. Keep localized UI strings out of artwork and filenames.
4. Keep all texture variants for a single sprite on identical transparent canvases. Do not trim each expression independently. For differently shaped accessories record each size, pivot and offset separately. Keep enough padding for outlines but avoid empty full-screen textures.

## Export and bind

The [red panda](../assets/character-slots/scene.mjs) uses straight-alpha, non-interlaced RGBA8 PNGs at 2×. This is the sample checker's input profile. A 104 × 68 px mouth occupies 52 × 34 design units. Its joint at (52, 34) px maps to `anchor: [0.5, 0.5]`. For a trimmed image subtract its crop origin from the master joint first, then divide by the exported width and height, including transparent margins. Carry manifest `pivotX` and `pivotY` into the sprite anchor. Never apply the export scale a second time to bone coordinates.

- Back to front, the example uses tail, body, head, eyes, mouth and a single visible hat. Use `zIndex` within each parent. Set decorative sprites to `interactive: false`.
- Await `app.assets.load(manifest)` before mounting. Use namespaced cache keys and synchronous lookups. Report missing filenames and mismatched dimensions. The sample resolves image URLs relative to the module. For restricted hosts, supply preloaded host images to `createCharacter(textures)` instead of relying on web URLs.
- Inspect at the smallest supported display size and highest intended zoom against light and dark backgrounds. Look for clipped outlines, color fringes, visible seams, shifting mouths and hats that drift during head rotation. Check the [slot workflow](character-slots.md) before handing off.

The sample's nine original red panda PNGs are distributed with FizzJS under Apache-2.0. Preserve the repository license when redistributing them.

## Sources and export

The original TinyFizz red panda artwork was drawn as vector paths for this example. The [editable head](../assets/character-slots/source/head.svg) and eight sibling SVG layers, plus their transparent PNG exports, are distributed under Apache-2.0. Each SVG has a design-unit viewBox and 2× output size. Export at the SVG's intrinsic dimensions, with no background or automatic trimming. Keep source, permissions and credits for replacements.

Update [character-art.json](../assets/character-slots/character-art.json), then run [sync-art.mjs](../assets/character-slots/sync-art.mjs) with Node. Commit the generated module alongside the manifest. For a restricted host pass a complete map keyed by part ID to `preloadTextures(app, urls)`, or pass preloaded images directly to `createCharacter`. The default loader uses literal module-relative URLs for bundlers. Verify final asset paths in the target build.

The scene reads joint offsets from `profile.joints` after regeneration. Keep the [acceptance settings](../assets/character-slots/character-check.json) aligned with the intended slot IDs, movement and draw order. Simultaneous loads with the same key and resolved URL share one request within an app. Use distinct IDs for different skins. Call `unload(key)` before replacing an already cached texture. A failed request can be retried. Destroying a single actor must leave textures available to its siblings.

For a whole image leave `frame` unset. For an atlas set `frame` with integer `x`, `y`, `w` and `h` in image pixels. Keep the rectangle within the decoded PNG and size it to the part dimensions times `scale`. Copy the declared frame whenever the expression changes. The [art schema](../assets/schemas/character-art.schema.json) describes the fields. The checker compares the actual draw arguments and decoded crop, including transparent margins.
