// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { Node2D } from 'fizzjs/2d';

export function createStagePad({ feature, navigate, aim, jump, particles, shockwave, trail }) {
  const pad = new Node2D({
    x: 360, y: 540, width: 700, height: 620, anchor: 'center', interactive: true, zIndex: 10,
  });
  pad.onSwipe(({ direction }) => {
    const id = feature();
    if (id === 'rig' || id === 'particles' || id === 'shocktrail') return;
    if (direction === 'left') navigate(1);
    else if (direction === 'right') navigate(-1);
  }, 48);
  pad.onPointerDown(({ designX, designY }) => {
    const id = feature();
    if (id === 'rig') aim(designX, designY);
    else if (id === 'particles') particles(designX, designY);
    else if (id === 'shocktrail') shockwave(designX, designY);
  });
  // Wait for release so tracking a drag never interrupts the current animation.
  pad.onTap(() => {
    if (feature() === 'rig') jump();
  });
  pad.onDrag(({ designX, designY }) => {
    const id = feature();
    if (id === 'rig') return aim(designX, designY);
    trail(designX, designY);
    if (id === 'particles') particles(designX, designY, true);
  });
  return pad;
}
