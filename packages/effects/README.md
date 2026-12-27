# @tinyfizz/fizzjs-effects

Zero-DOM, contract-safe visual effects for **FizzJS**:

- **`createHitStop(app)`** — Auto-subscribes to `app.on('beforeTick', rawDtMs)` so hit-stop recovers cleanly even when `app.timeScale === 0`.
- **`Trail2D extends Node2D`** — Zero-GC fixed ring-buffer trail node with safe `'lighter'` blend mode (`scene.add(trail)`).
- **`ScreenFX2D extends Node2D`** — Full-viewport flash, tint, and radial vignette overlay (`scene.hud.add(fx)`).
- **`createOffscreenMask(host, w, h)`** — Safe offscreen `destination-in` / `source-in` masking without `ctx.clip()`.

## Install

```bash
npm install fizzjs @tinyfizz/fizzjs-effects
```

## License

Apache-2.0 © TinyFizz
