# @tinyfizz/fizzjs-motion

Zero-DOM spring physics, tactile squash-and-stretch, procedural micro-animations, sprite-sheet frame playback, and layered `Paperdoll2D` dress-up slots for **FizzJS**.

- **`SpringManager` / `createSpringManager()` / `SpringHandle`** — Unconditionally stable closed-form analytical damped harmonic oscillator for smooth numeric property transitions (`to(target, props, options)`, `springTo`, `killOf`, `clear`, `update(dtMs)`, `dispose`). Handles return `.onComplete(fn)`, `.cancel()`, and `.active`.
- **`squashStretch(node, springs, options?)`** — Applies an immediate scale impulse (`scaleX`, `scaleY`) and springs back to rest scale (`restScaleX`, `restScaleY`).
- **`createMicroMotion(target, options?)`** — Procedural idle motion controller supporting `'breathe' | 'bob' | 'wobble' | 'tailWag' | 'blink'` modes (`update(dtMs)`, `reset()`, `dispose()`, `.phase`, `.active`).
- **`SpriteAnimator`** — Frame-sequence clip player with loop, FPS, and completion callbacks (`play(name, options?)`, `stop()`, `update(dtMs)`, `dispose()`, `.currentClip`, `.currentFrame`, `.frameIndex`, `.isPlaying`).
- **`Paperdoll2D extends Node2D`** — Layered cosmetic/reskin slot container with ordered `zIndex` rendering (`setSlot(name, node, { destroyPrevious? })`, `getSlot(name)`, `clearSlot(name, options?)`). Rejects destroyed nodes safely and transfers slots cleanly between instances.

## Install

Requires `fizzjs >=0.10.0 <0.11.0`.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-motion@0.3.0
```

## Quick Example

```js
import {
  createSpringManager,
  squashStretch,
  createMicroMotion,
  SpriteAnimator,
  Paperdoll2D,
} from '@tinyfizz/fizzjs-motion';

const springs = scene.track(createSpringManager());
const breathe = scene.track(createMicroMotion(character, { mode: 'bob', amplitude: 4 }));
const animator = scene.track(new SpriteAnimator({
  walk: { frames: ['walk_0', 'walk_1', 'walk_2'], fps: 10, loop: true },
}));
animator.play('walk');

const doll = new Paperdoll2D({ slots: ['body', 'outfit', 'hat'] });
doll.setSlot('body', bodySprite);
doll.setSlot('hat', hatSprite);
scene.add(doll);

// Trigger spring squash-and-stretch on tap:
character.onTap(() => squashStretch(character, springs, { scaleX: 1.2, scaleY: 0.82 }));

// Drive updates inside scene.onUpdate(dtMs):
springs.update(dtMs);
breathe.update(dtMs);
const frameKey = animator.update(dtMs);
```

## License

Apache-2.0 © TinyFizz
