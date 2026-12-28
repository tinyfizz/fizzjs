import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createCharacter, parts, preloadTextures } from '../skills/fizzjs/assets/character-slots/scene.mjs';
import { checkCharacter, inspectPng } from '../skills/fizzjs/scripts/check-character.mjs';

// Two pixels, white with alpha [255, 0], [255, 255] or [0, 0].
const mixed = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAADElEQVR4nGP4DwEMACLmBvoI+gInAAAAAElFTkSuQmCC', 'base64');
const opaque = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAC0lEQVR4nGP4DwUAI+UH+Yo0eLMAAAAASUVORK5CYII=', 'base64');
const empty = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAD0lEQVR4nGP4//8/AwgDAB3rBfuoa1AfAAAAAElFTkSuQmCC', 'base64');

test('Every shipped PNG has an editable layer at its original export size', () => {
  const dir = new URL('../skills/fizzjs/assets/character-slots/source/', import.meta.url);
  for (const [name, part] of Object.entries(parts)) {
    const svg = readFileSync(new URL(name + '.svg', dir), 'utf8');
    assert.ok(svg.includes(`width="${part.width * 2}" height="${part.height * 2}"`), name);
    assert.ok(svg.includes(`viewBox="0 0 ${part.width} ${part.height}"`), name);
  }
});

test('Character art checks real transparency and rejects damaged PNGs', () => {
  assert.deepEqual(inspectPng(mixed), { width: 2, height: 1 });
  assert.throws(() => inspectPng(opaque), /transparent/);
  assert.throws(() => inspectPng(empty), /visible/);
  assert.throws(() => inspectPng(Buffer.from('PNG')), /signature/);
  assert.throws(() => inspectPng(mixed.subarray(0, -12)), /IEND/);
  const corrupted = Buffer.from(mixed);
  corrupted[45] ^= 1;
  assert.throws(() => inspectPng(corrupted), /CRC/);
});

test('A failed preload or incorrect export size cannot become a silent placeholder', async () => {
  await assert.rejects(checkCharacter({ read: () => { throw new Error('Missing artwork'); } }), /Missing artwork/);
  await assert.rejects(checkCharacter({ read: () => mixed }), /size/);
  const textures = Object.fromEntries(Object.entries(parts).map(([key, p]) => [
    key, { width: 2 * p.width, height: 2 * p.height },
  ]));
  textures.laugh.width++;
  assert.throws(() => createCharacter(textures));
  delete textures.laugh;
  assert.throws(() => createCharacter(textures));
});

test('An accidentally duplicated mouth PNG fails even when the size matches', async () => {
  const read = (url) => readFileSync(url.pathname.endsWith('/laugh.png') ? new URL('smile.png', url) : url);
  await assert.rejects(checkCharacter({ read }), /Duplicate expression/);
});

for (const [name, fault, reason] of [
  ['mouth off stage', (a) => { a.rig.getBone('mouth').x = 900; }, /continuity|joint/],
  ['eyes off stage', (a) => { a.rig.getBone('eyes').y = 1000; }, /continuity|joint/],
  ['wrong occlusion', (a) => { a.rig.getBone('tail').zIndex = 3; }, /draw order/],
  ['hat drift', (a) => { a.rig.getBone('hat').rotation += 0.1; }, /continuity/],
  ['detached mouth', (a) => { a.mouth.x = 6; }, /attachment drift/],
  ['root offset', (a) => { a.rig.x = -100; }, /outside stage/],
  ['stage overflow', (a) => { a.rig.scaleX = 5; }, /outside stage/],
  ['invisible mouth', (a) => { a.mouth.alpha = 0; }, /opacity/],
  ['both hats visible', (a) => { a.accessories.cap.visible = a.accessories.crown.visible = true; }, /visibility/],
  ['restarted animation', (a) => a.poses.play('sway', { blendMs: 0 }), /continuity/],
  ['node growth', (a) => a.rig.add(new a.mouth.constructor()), /node/],
  ['interrupted blink', (a) => a.blink.dispose(), /Blink/],
  ['stale expression', (a) => { a.mouth.texture = null; }, /texture/],
]) {
  test('Character acceptance catches ' + name, async () => {
    const create = (textures) => {
      const actor = createCharacter(textures);
      const set = actor.setAccessory;
      actor.setAccessory = (value) => {
        set(value);
        fault(actor);
      };
      return actor;
    };
    await assert.rejects(checkCharacter({ create }), reason);
  });
}

test('Portable character CLI checks all assets and 1000 live switches', () => {
  const cli = 'skills/fizzjs/scripts/check-character.mjs';
  const result = spawnSync(process.execPath, [cli, '--json'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const report = JSON.parse(result.stdout);
  assert.equal(report.ok, true);
  assert.equal(report.scope, 'sample');
  assert.equal(report.id, 'panda');
  assert.ok(report.cycles >= 3);
  assert.ok(report.resources.eyes.endsWith('eyes.png'));
  assert.equal(report.assets, 9);
  assert.equal(report.switches, 1000);
  const invalid = spawnSync(process.execPath, [cli, '--json', '--bad'], { encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.equal(JSON.parse(invalid.stdout).ok, false);
});

for (const at of [21, 503, 999]) {
  for (const [fault, reason, change] of [
    ['blink disposal', /Blink/, (actor) => actor.blink.dispose()],
    ['tail reset', /continuity/, (actor) => { actor.rig.getBone('tail').rotation = 0; }],
  ]) {
    test(`Rejects ${fault} at switch ${at}`, async () => {
      await assert.rejects(checkCharacter({ create(textures) {
        const actor = createCharacter(textures);
        let count = 0;
        const set = actor.setAccessory;
        actor.setAccessory = (name) => {
          set(name);
          if (++count === at) change(actor);
        };
        return actor;
      } }), reason);
    });
  }
}

test('Identical pixels with different PNG metadata cannot pass as different expressions', async () => {
  // A valid tEXt chunk inserted before IEND.
  const text = Buffer.from('tEXtName\0Laugh');
  let crc = -1;
  for (const byte of text) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const chunk = Buffer.alloc(text.length + 8);
  chunk.writeUInt32BE(text.length - 4);
  text.copy(chunk, 4);
  chunk.writeUInt32BE(~crc >>> 0, text.length + 4);
  const read = (url) => {
    if (!url.pathname.endsWith('/laugh.png')) return readFileSync(url);
    const smile = readFileSync(new URL('smile.png', url));
    return Buffer.concat([smile.subarray(0, -12), chunk, smile.subarray(-12)]);
  };
  await assert.rejects(checkCharacter({ read }), /Duplicate expression/);
});

test('Explicit package paths work without URL construction or a network loader', async () => {
  const urls = Object.fromEntries(Object.keys(parts).map((key) => [key, 'pkg/' + key + '.png']));
  let manifest;
  const app = { assets: { load: (input) => { manifest = input; }, get: (key) => manifest[key] } };
  const textures = await preloadTextures(app, urls);
  assert.deepEqual(textures, urls);
  delete urls.body;
  await assert.rejects(preloadTextures(app, urls), /Missing asset URL: body/);
});

test('A missing project entry fails instead of silently testing the example', () => {
  for (const args of [['--entry'], ['--entry', 'nonexistent-character.mjs']]) {
    const result = spawnSync(process.execPath, ['skills/fizzjs/scripts/check-character.mjs', '--json', ...args],
      { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stdout).ok, false);
  }
});
