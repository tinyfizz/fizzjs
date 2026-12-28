import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';
import { disc, box, ink, colors } from './stage.mjs';

// Shared vector parts keep the character usable without image loading.
export function buddy(app, world) {
  const actor = createRigFromManifest({
    y: -44,
    skeleton: [{
      name: 'body',
      children: [
        { name: 'tail', x: 72, y: 48, zIndex: -1 },
        { name: 'head', y: -90, zIndex: 1, children: [{ name: 'eyes', zIndex: 1 }] },
      ],
    }],
    features: ['blink', 'jump', 'springTail', 'lookAt'],
    controllers: { lookAt: { bone: 'head', originX: 0, originY: -134 } },
  }, null, { rng: app.rng.fork('character') });
  const { rig } = actor;
  const body = disc(0, 22, 106, colors[1]);
  body.add(disc(0, 46, 62, '#fff9e7'));
  const face = disc(0, 0, 116, colors[1]);
  face.add(disc(-68, -84, 42, colors[1]), disc(68, -84, 42, colors[1]),
    disc(-64, 21, 17, colors[0]), disc(64, 21, 17, colors[0]), box(0, 25, 28, 11, ink, 5));
  rig.attach('tail', box(40, -18, 118, 42, '#29a397', 20));
  rig.attach('body', body);
  rig.attach('head', face);
  for (const x of [-42, 42]) rig.attach('eyes', disc(x, -8, 13, ink));
  const shadow = disc(0, 80, 120, '#cee5dd');
  shadow.scaleY = 0.25;
  world.add(shadow, rig);
  if (!actor.blink || !actor.gaze) throw new Error('Missing buddy controllers');
  return { ...actor, blink: actor.blink, gaze: actor.gaze, face };
}
