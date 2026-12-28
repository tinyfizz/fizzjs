# Repair a failed game

Reproduce with one [template ID](templates.md), the same seed and the smallest input sequence. Write an assertion for the symptom before editing. Repeat it after restart and run the [whole suite](testing.md) after the fix.

| Symptom | Inspect and fix | Regression check |
| --- | --- | --- |
| Module missing | Check the installed export map. Use `fizzjs/2d` and other public subpaths. Copy `stage.mjs`, `messages.mjs` and the character helper when required. Install motion for dress-up or rig for either character. | Run the failing ID from the consumer directory. |
| Empty first frame | Mount `game.scene`, start once, advance the headless host. Await image loading before checking sprite output. | Check draw operations and a visible state change after input. |
| Tap dispatch succeeds but score stays zero | Check the target center, disabled flag, hidden ancestors and covering HUD. Set decorative nodes to `interactive: false`. | Tap the center before and after a resize and assert exact score deltas. |
| HUD moves, overlaps or hits a cutout | Put controls under `scene.hud` in a `SafeBox2D`. Give the play area flex space. Pass visible sibling leaves to `checkHud`, excluding their containers. | Read the failing HUD index and screen bounds. Check with zoom, offset and avoid areas. |
| Board clips or drag lands in the wrong slot | Use `node.setScale(s)` for uniform scaling. Convert screen and design points once. Refit on resize and safe-area changes. | Drag unequal tiles and wait for return, then drag equal neighbors. |
| Reopening a game doubles income | Cancel the previous repeating timer before starting a new one. Use `scene.every` and track subscriptions with the scene. | Restart twice, advance one interval and assert one payment. |
| Old card flips in a new round | Cancel the pending reveal timer and active pointers before replacing the board. Clear only owned timers if other systems share the scene. | Restart during the 650 ms delay, select a new card and wait 700 ms. |
| Run speed varies or a jump never lands | Check milliseconds, gravity and bounds. Avoid stepping manually alongside a running loop. | Sample takeoff, gate clearance, landing and collision with fixed inputs. |
| Seeded replay diverges | Keep `app.rng` for rules. Inject `app.rng.fork('character')` into visual controllers once and isolate saves. Exclude timestamps and node identities from snapshots. | Compare the first different input and the preceding snapshot across fresh hosts. |
| Character stays still | Validate the [manifest and clip](character-animation.md), bone names and attachment pivots. Mount the rig and start its pose. Check the boolean from `setSequence` for generated cues. | Sample body position at rest, mid-jump and after completion. |
| Scene keeps growing | Inspect children, timers and tweens. Destroy replaced wardrobe parts, release drag handlers and use `app.replaceScene` for discarded scenes. | Compare counts after warmup and restart. Advance past old deadlines and check for stale changes. |
| Works on web only | Review the [host boundaries](platform.md). Route storage, input and images through the adapter and remove unsupported Canvas calls. | Run the contract checks and repeat the interaction in the target container. |

Report the game ID, seed, viewport, failing input, expected and observed values, and commands rerun. Keep any untested device behavior explicit.

## Character art and motion

| Symptom | Repair | Verify |
| --- | --- | --- |
| White fringe | Remove the matte and export straight alpha without a background. | Inspect edges over dark and light backgrounds. |
| Joint gap | Extend the hidden overlap and recompute the pivot after trimming. | Check both extremes of the sway. |
| Mouth jumps | Match canvas dimensions, anchor and padding across variants. | Round-trip all expressions while paused. |
| Hat drifts or covers the eyes | Attach once to the hat bone. Reset child offsets and fix sibling order. | Check the [slot recipe](character-slots.md) and compare the crown and cap separately. |
| Blink stops | Remove eye scale tracks that compete with the blink controller. Keep the controller alive during swaps. | Verify repeated cycles after hundreds of changes. |
| Missing texture or blank canvas | Check the reported filename, case, host path map, decoded dimensions and asset ID. Regenerate the module after renaming files. | Simulate a missing image and require failure before mounting. |
| Tests pass on the wrong character | Supply `--entry` and compare the reported ID and paths with the project. | Remove a file in a temporary copy and require a nonzero exit. |

If a clean visual control fails, compare canvas size and viewport with the matching baseline before investigating the injected fault. Never accept a fault that also fails on a clean scene. For a lost hat after a smile, call the expression setter alone and verify both the rendered hat and the saved state. For frozen sway, inspect each motion track and its declared period even if two rigs agree. For invalid PNG structure, re-export as non-interlaced RGBA8 and check the original file before regenerating references.
