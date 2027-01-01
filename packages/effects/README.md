# @tinyfizz/fizzjs-effects

Zero-DOM, contract-safe visual effects for **FizzJS**:

- **`createHitStop(app)`** — Requires `baseTimeScale`, `setTimeScaleLimit` and `on`. Uses `beforeTick` and `tickEnd` to restore the rate cap even after a failed live step.
- **`Trail2D extends Node2D`** — Zero-GC fixed ring-buffer trail node with dual-pass glow and safe `'lighter'` blend mode (`scene.add(trail)`).
- **`ScreenFX2D extends Node2D`** — Full-viewport flash, tint, and radial vignette overlay (`scene.hud.add(fx)`).
- **`createOffscreenMask(host, w, h)`** — Safe offscreen `destination-in` / `source-in` masking without `ctx.clip()`.
- **`SpriteParticlePool extends Node2D`** — Zero-GC textured/glowing particle pool with deterministic `rng`, `timeScale` sync, `'lighter'` / `'source-over'` blend modes, positive/negative gravity, scale/alpha/rotation curves, fake-3D `flip3d` tumbling, soft-dot fallback, and `burst()`, `splash()`, `steam()`, `sparkle()` presets.
- **`Shockwave2D extends Node2D`** — Zero-GC expanding ring / water-ripple pool with 3-pass glow, easing (`linear` / `quadOut` / `cubicOut` / `expoOut`), width & alpha decay, and `'lighter'` blend support.
- **`LiquidSurface2D extends Node2D`** — Multi-layer cup liquid surface with cylindrical 3D `volumeShade`, meniscus rim depth, rising micro-bubbles, multi-frequency sine waves, smooth `setFill(ratio)`, damped `splash(impulse)` & `tilt(angle)` slosh physics, masked via `createOffscreenMask` (zero `ctx.clip()`).
- **`LightBurst2D extends Node2D`** — Counter-rotating dual-layer radial starburst glow with overexposed core (`pulse(strength)`).
- **`SpeedLines2D extends Node2D`** — Full-viewport comic impact speed lines overlay for `HitStop` / fever bursts (`trigger(durationMs, strength, color)`).

Use `clearParticles()`, `clearRings()`, `clearPulse()`, or `clearLines()` to reset the corresponding effect while keeping its children. The inherited `clear()` detaches children and returns the node.

## Install

Requires `fizzjs >=0.10.0 <0.11.0`.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-effects@0.4.0
```

## License

Apache-2.0 © TinyFizz
