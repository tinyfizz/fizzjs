// Original red panda. Logical sizes are half the PNG pixel dimensions.
/** @typedef {import('fizzjs/core').ImageLike} ImageLike */
import { Sprite } from 'fizzjs/2d';
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';
import { parts, profile, assetUrls } from './art.mjs';
export { parts, profile };

/**
 * @param {import('fizzjs/core').FizzApp} app
 * @param {Record<string, string>} [urls]
 */
export async function preloadTextures(app, urls = assetUrls()) {
  const files = Object.keys(parts).map((key) => {
    const url = urls[key];
    if (!url) throw new Error('Missing asset URL: ' + key);
    return [profile.id + '.' + key, url];
  });
  await app.assets.load(Object.fromEntries(files));
  return Object.fromEntries(Object.keys(parts).map((key) => {
    const image = app.assets.get(profile.id + '.' + key);
    if (!image) throw new Error('Missing texture: ' + key);
    return [key, image];
  }));
}

/** @param {Record<string, ImageLike>} textures */
export function createCharacter(textures) {
  for (const [key, def] of Object.entries(parts)) {
    const image = textures[key];
    const frame = 'frame' in def ? /** @type {any} */ (def.frame) : null;
    if (!image || (frame ? frame.x + frame.w > image.width || frame.y + frame.h > image.height ||
        frame.w !== def.width * profile.scale || frame.h !== def.height * profile.scale :
        image.width !== def.width * profile.scale || image.height !== def.height * profile.scale)) {
      throw new Error(`Expected ${key} texture at ${def.width * profile.scale} × ${def.height * profile.scale} px`);
    }
  }

  function joint(name, zIndex) {
    const [x, y] = profile.joints[name];
    return { name, x, y, zIndex };
  }
  const { rig, poses, blink } = createRigFromManifest({
    skeleton: [{ name: 'body', children: [
      joint('tail', -1),
      { ...joint('head', 1), children: [
        joint('eyes', 1),
        joint('mouth', 2),
        joint('hat', 3),
      ] },
    ] }],
    features: ['blink'],
    clips: {
      sway: { durationMs: 2000, loop: true, keyframes: [
        { t: 0, bones: { body: { y: 0 }, head: { rotation: -0.055 }, tail: { rotation: -0.08 } } },
        { t: 0.5, bones: { body: { y: -6 }, head: { rotation: 0.055 }, tail: { rotation: 0.1 } } },
        { t: 1, bones: { body: { y: 0 }, head: { rotation: -0.055 }, tail: { rotation: -0.08 } } },
      ] },
    },
  });
  if (!blink) throw new Error('Missing eyes controller');

  /** @param {string} key */
  function attach(bone, key) {
    const { width, height, anchor } = parts[key];
    const sprite = new Sprite({ texture: textures[key], width, height, anchor, interactive: false });
    sprite.frame = parts[key].frame ?? null;
    rig.attach(bone, sprite);
    return sprite;
  }
  for (const key of /** @type {const} */ (['body', 'tail', 'head', 'eyes'])) attach(key, key);
  const mouth = attach('mouth', profile.defaults.expression);
  const accessories = Object.fromEntries(profile.slots.accessory
    .filter((key) => key !== 'none').map((key) => [key, attach('hat', key)]));
  const hats = Object.entries(accessories);
  let expression = profile.defaults.expression;
  let accessory = profile.defaults.accessory;

  // Equal footprints share one Sprite. The eyes controller owns only the eyes bone.
  function setExpression(name) {
    expression = profile.slots.expression.includes(name) ? name : profile.defaults.expression;
    mouth.texture = textures[expression];
    mouth.frame = parts[expression].frame ?? null;
  }

  // Each hat keeps its own dimensions and joint. At most one is visible.
  function setAccessory(name) {
    accessory = profile.slots.accessory.includes(name) ? name : profile.defaults.accessory;
    for (const [key, sprite] of hats) sprite.visible = accessory === key;
  }
  setAccessory(accessory);
  return {
    rig, poses, blink, mouth, accessories, setExpression, setAccessory,
    snapshot: () => ({ expression, accessory }),
  };
}
