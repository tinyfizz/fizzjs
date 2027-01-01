# Layout and feedback

1. Pick `SafeBox2D({ mode: 'safe' })` for normal HUD bounds or `'centeredBand'` for a symmetric portrait feed with side obstructions. Place it on `scene.hud`. Put the board and character on `scene`.
2. Use `Stack2D` for rows, columns or overlays. Separate top and bottom controls with a transparent `Rect2D({ flex: 1, fill: null })`. Use `Grid2D` for equal action cells. Hidden children collapse with their gaps. Empty layout space lets input through. Add a blocking backdrop for modal UI.
3. Prefer `app.metrics`, `app.dp(pt)` and `app.layout.sizeClass` for touch targets and typography. Recompute explicit metric values after a resize, or omit supported sizes so the node follows metrics. Use `Text2D` with `wrap: true` and `maxLines` for paragraphs, `autoFit` with bounded width for single-line labels. Test CJK and long Latin strings.
4. Choose surfaces and contrast to fit the game. Keep the board readable. For a score change use a visible score update, optionally paired with a short `juice.pop` or `floatText`. Respect reduced-motion preferences. Reserve shake for impactful events.

Use `justify: 'stretch'` for overlay height and check wrapped text at the allocated width. Set `maxPoints` and `bubbleCount` at construction. You can change `SpeedLines2D.lineCount` later. Clear lingering particles with `juice.particles.clearEffects()` on reset.

Use `anchor: 'center'` for symmetric scaling. World effects use world coordinates. For a fixed effect use `createJuice(scene, { layer: 'hud' })` with design coordinates. Check the camera transform when a particle burst drifts away from the tap.
