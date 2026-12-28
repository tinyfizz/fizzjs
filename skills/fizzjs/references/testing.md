# Verify an interaction

Run `node skills/fizzjs/assets/tap-game/verify.mjs` from a checkout, or `node node_modules/fizzjs/skills/fizzjs/assets/tap-game/verify.mjs` from an installed project. Copy both [scene](../assets/tap-game/scene.mjs) and [test](../assets/tap-game/verify.mjs) when adapting the starter. Use `app.mount(game.scene)` after `const game = createGameScene(app)`.

- Seed the app and drive `host.advanceFrame(dtMs)` after `app.start()`. Use `app.step(dtMs)` for manual stepping. Run one loop at a time.
- After the first draw, use `tapNode(app, game.target)` or `swipeNode`. A true result only means dispatch succeeded. Assert score, board or state. Repeat after reset, resize and safe area changes.
- On a missed tap check visibility, `interactive`, parent transforms, HUD interception and `getNodeCenterScreen`. Call `app.cancelPointers(true)` before replacing a board mid-gesture.
- On clipped labels test a narrow phone, a tablet and long translations. If HUD buttons shake, move them to `scene.hud`.
- For retained state, switch scenes and check old callbacks, then call `app.destroy()`. Advance another frame and verify drawing stopped. A long run alone cannot establish absence of leaks.
- For animation, sample rest, peak and completion. Verify one-shot completion and check the actual target device for image pivots, clipping and frame pacing. Headless draw logs cannot prove visual quality.
