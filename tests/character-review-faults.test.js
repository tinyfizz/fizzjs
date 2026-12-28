import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AssetLoader, createApp } from 'fizzjs/core';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { checkCharacter, inspectPng } from '../skills/fizzjs/scripts/check-character.mjs';
import { createCharacter, parts, preloadTextures } from '../skills/fizzjs/assets/character-slots/scene.mjs';

const source = 'skills/fizzjs/assets/character-slots';
const cli = 'skills/fizzjs/scripts/check-character.mjs';
function copy(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-review-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.symlinkSync(path.resolve('node_modules'), path.join(dir, 'node_modules'), 'junction');
  fs.cpSync(source, path.join(dir, 'hero'), { recursive: true });
  return (name) => path.join(dir, 'hero', name);
}

test('Concurrent preload shares all nine textures and isolates instances', async () => {
  const host = createHeadlessHost();
  const images = [];
  host.createImage = () => {
    const image = {};
    images.push(image);
    return image;
  };
  const app = createApp({ host, designWidth: 400, designHeight: 420 });
  const loads = Promise.all([preloadTextures(app), preloadTextures(app)]);
  assert.equal(images.length, 9);
  for (const img of images.reverse()) {
    const { width, height } = Object.values(parts).find((p) => img.src.endsWith(p.file));
    Object.assign(img, { width: width * 2, height: height * 2 });
    img.onload();
  }
  const [a, b] = await loads;
  for (const key of Object.keys(a)) assert.equal(a[key], b[key]);
  const left = createCharacter(a);
  const right = createCharacter(b);
  left.setAccessory('cap');
  left.rig.destroy();
  right.setExpression('laugh');
  assert.equal(right.mouth.texture, b.laugh);
  assert.equal(right.snapshot().accessory, 'none');
  right.rig.destroy();
  app.destroy();
});

function deferred() {
  const host = createHeadlessHost();
  const images = [];
  host.createImage = () => {
    const image = {};
    images.push(image);
    return image;
  };
  return { host, images };
}

test('Concurrent errors are shared, a retry succeeds, and a cached load does no work', async () => {
  const { host, images } = deferred();
  const loader = new AssetLoader(host);
  const load = () => loader.load({ a: 'a.png' });
  const first = [load(), load()];
  assert.equal(images.length, 1);
  images[0].onerror('offline');
  for (const result of await Promise.allSettled(first)) {
    assert.equal(result.status, 'rejected');
    assert.match(result.reason.message, /offline/);
  }
  const retry = load();
  images[1].onload();
  await retry;
  await load();
  assert.equal(images.length, 2);
  assert.equal(loader.get('a'), images[1]);
});

for (const action of ['clear', 'unload', 'replace', 'destroy']) {
  test('Late shared requests cannot reinsert stale artwork after ' + action, async () => {
    const { host, images } = deferred();
    const app = createApp({ host, designWidth: 400, designHeight: 420 });
    const loader = app.assets;
    const old = Promise.all([loader.load({ a: 'old' }), loader.load({ a: 'old' })]);
    if (action === 'destroy') app.destroy();
    if (action === 'clear') loader.clear();
    if (action === 'unload') loader.unload('a');
    const url = action === 'replace' ? 'new' : 'old';
    const fresh = action !== 'destroy' && loader.load({ a: url });
    images[0].onload();
    await old;
    assert.equal(loader.get('a'), null);
    if (fresh) {
      const shared = loader.load({ a: url });
      assert.equal(images.length, 2);
      images[1].onload();
      await Promise.all([fresh, shared]);
      assert.equal(loader.get('a'), images[1]);
    }
    app.destroy();
  });
}

test('Each setter preserves the other slot, including repeats and invalid commands', async () => {
  const result = await checkCharacter();
  assert.ok(result.ok && result.cycles >= 3);
  for (const slot of ['setAccessory', 'setExpression']) {
    await assert.rejects(checkCharacter({ create(textures) {
      const actor = createCharacter(textures);
      const set = actor[slot];
      actor[slot] = (name) => {
        set(name);
        if (slot === 'setAccessory') actor.setExpression('smile');
        else actor.setAccessory('none');
      };
      return actor;
    } }), /Slot state/);
  }
});

for (const [name, change] of [
  ['bone scale', (a) => { a.rig.getBone('eyes').scaleX = 0.01; }],
  ['eye width', (a) => { a.rig.getBone('eyes').children[0].width = 0.01; }],
  ['eye anchor', (a) => { a.rig.getBone('eyes').children[0].anchor = [0, 0]; }],
  ['root scale', (a) => { a.rig.scaleX = 0.01; }],
  ['mouth anchor', (a) => { a.mouth.anchor = [0, 0]; }],
  ['hidden accessory size', (a) => { a.accessories.cap.width = 1; }],
  ['inherited opacity', (a) => { a.rig.getBone('head').alpha = 0.001; }],
]) {
  test('Geometry stays valid after single actions: ' + name, async () => {
    await assert.rejects(checkCharacter({ create(textures) {
      const actor = createCharacter(textures);
      const set = actor.setExpression;
      actor.setExpression = (key) => { set(key); change(actor); };
      return actor;
    } }), /anchor|transformed|continuity/);
  });
}

test('Custom offsets and slot names work, stale configuration and frozen shared clips fail', async (t) => {
  const file = copy(t);
  const entry = file('scene.mjs');
  const original = fs.readFileSync(entry, 'utf8');
  const art = JSON.parse(fs.readFileSync(file('character-art.json')));
  art.joints.mouth[1] = 47;
  art.parts.grin = art.parts.laugh;
  delete art.parts.laugh;
  art.slots.expression[1] = 'grin';
  fs.writeFileSync(file('character-art.json'), JSON.stringify(art));
  await assert.rejects(checkCharacter({ entry }), /Outdated/);
  const sync = spawnSync(process.execPath, [file('sync-art.mjs')]);
  assert.equal(sync.status, 0);
  const config = JSON.parse(fs.readFileSync(file('character-check.json')));
  config.slots.expression.values[1] = 'grin';
  fs.writeFileSync(file('character-check.json'), JSON.stringify(config));
  function run(code) {
    fs.writeFileSync(entry, code);
    const result = spawnSync(process.execPath, [cli, '--entry', entry, '--json'], { encoding: 'utf8' });
    const report = JSON.parse(result.stdout);
    assert.equal(result.status, report.ok ? 0 : 1);
    return report;
  }
  assert.equal(run(original).scope, 'project');
  const frozen = original.replaceAll('body: { y: 0 }', 'body: { y: -1 }')
    .replace('body: { y: -6 }', 'body: { y: -1 }').replace('rotation: 0.055', 'rotation: -0.055')
    .replace('rotation: 0.1', 'rotation: -0.08');
  assert.match(run(frozen).issues[0].message, /frozen/);
  assert.match(run(original.replace('rotation: 0.055', 'rotation: -0.055')).issues[0].message, /head frozen/);
  assert.match(run(original.replace('durationMs: 2000', 'durationMs: 2200')).issues[0].message, /cycle mismatch/);
});

test('Project stdout, thrown errors, early exits and timeouts produce exactly one JSON report', (t) => {
  const file = copy(t);
  const entry = file('scene.mjs');
  const code = fs.readFileSync(entry, 'utf8');
  for (const [prefix, ok, expected] of [
    ["console.log('project log'); process.stdout.write('progress');", true, null],
    ["throw new Error('project error');", false, /project error/],
    ['process.exit(0);', false, /without a result/],
    ['while (true) {}', false, /ETIMEDOUT/],
  ]) {
    fs.writeFileSync(entry, prefix + '\n' + code);
    const result = spawnSync(process.execPath, [cli, '--entry', entry, '--json'], {
      encoding: 'utf8', timeout: 10000,
      env: { ...process.env, FIZZ_CHARACTER_TIMEOUT_MS: prefix.startsWith('while') ? '500' : '8000' },
    });
    const report = JSON.parse(result.stdout);
    assert.equal(result.status, ok ? 0 : 1);
    assert.equal(report.ok, ok);
    if (ok) assert.match(result.stderr, /project log/);
    else assert.match(JSON.stringify(report.issues), expected);
  }
});

function pngChunk(type, payload = Buffer.alloc(0)) {
  const data = Buffer.concat([Buffer.from(type), payload]);
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const chunk = Buffer.alloc(data.length + 8);
  chunk.writeUInt32BE(payload.length);
  data.copy(chunk, 4);
  chunk.writeUInt32BE(~crc >>> 0, data.length + 4);
  return chunk;
}

test('PNG structure rejects invalid critical chunks and trailing streams with valid CRCs', () => {
  const png = fs.readFileSync(path.join(source, 'eyes.png'));
  const header = png.subarray(0, 33);
  const end = png.subarray(-12);
  const chunks = [];
  for (let i = 33; i < png.length - 12;) {
    const length = png.readUInt32BE(i);
    if (png.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(png.subarray(i + 8, i + 8 + length));
    i += length + 12;
  }
  const stream = Buffer.concat(chunks);
  const a = pngChunk('IDAT', stream.subarray(0, 8));
  const b = pngChunk('IDAT', stream.subarray(8));
  const palette = pngChunk('PLTE', Buffer.alloc(3));
  const make = (...body) => Buffer.concat([header, ...body, end]);
  assert.deepEqual(inspectPng(make(palette, a, b)), inspectPng(png));
  for (const [input, reason] of [
    [make(header.subarray(8), a, b), /IHDR/],
    [make(pngChunk('FAKE'), a, b), /Unsupported/],
    [make(a, b, palette), /PLTE/],
    [make(a, pngChunk('tEXt', Buffer.from('Name\0Eyes')), b), /Nonconsecutive/],
    [make(a, b, a, b), /Trailing/],
    [make(a, b, end), /IEND/],
  ]) assert.throws(() => inspectPng(input), reason);
});
