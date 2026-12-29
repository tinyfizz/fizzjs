import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AssetLoader } from 'fizzjs/core';
import { checkCharacter } from '../skills/fizzjs/scripts/check-character.mjs';
import { createCharacter } from '../skills/fizzjs/assets/character-slots/scene.mjs';
import { validateArt, validateCheck } from '../skills/fizzjs/assets/character-slots/validators.mjs';
import { previewConfig, checkBaselines } from '../scripts/character-visual.mjs';

const dir = 'skills/fizzjs/assets/character-slots';
const read = (name) => fs.readFileSync(name, 'utf8');
const json = (name) => JSON.parse(read(name));
const art = json(dir + '/character-art.json');
const checks = json(dir + '/character-check.json');

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fizz-character-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.symlinkSync(path.resolve('node_modules'), path.join(root, 'node_modules'), 'junction');
  fs.cpSync(dir, path.join(root, 'hero'), { recursive: true });
  const file = (name) => path.join(root, 'hero', name);
  const original = read(file('scene.mjs'));
  return ({ scene = original, config = checks, artwork = art } = {}) => {
    fs.writeFileSync(file('scene.mjs'), scene);
    fs.writeFileSync(file('character-art.json'), JSON.stringify(artwork));
    fs.writeFileSync(file('character-check.json'), JSON.stringify(config));
    const sync = spawnSync(process.execPath, [file('sync-art.mjs')], { encoding: 'utf8' });
    assert.equal(sync.status, 0, sync.stderr);
    const run = spawnSync(process.execPath, ['skills/fizzjs/scripts/check-character.mjs',
      '--entry', file('scene.mjs'), '--json'], { encoding: 'utf8' });
    const report = JSON.parse(run.stdout);
    assert.equal(run.status, report.ok ? 0 : 1);
    return report;
  };
}

for (const point of ['createImage', 'src']) {
  for (const fail of [false, true]) {
    test('Synchronous ' + point + ' reentry shares ' + (fail ? 'failure' : 'success'), async () => {
      let image, inner;
      let calls = 0;
      const loader = new AssetLoader({ createImage() {
        calls++;
        if (point === 'createImage') inner = load();
        image = { set src(value) { if (point === 'src') inner = load(); } };
        return image;
      } });
      const load = () => loader.load({ hero: 'hero.png' });
      const outer = load();
      let settled = false;
      const done = Promise.allSettled([outer, inner]);
      inner.then(() => { settled = true; }, () => { settled = true; });
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(calls, 1);
      assert.equal(settled, false);
      if (fail) image.onerror('offline');
      else image.onload();
      const both = await done;
      assert.deepEqual(both.map((value) => value.status), Array(2).fill(fail ? 'rejected' : 'fulfilled'));
      assert.equal(loader.get('hero'), fail ? null : image);
      if (fail) assert.equal(both[0].reason, both[1].reason);
    });
  }
}

test('Schemas reject typos, invalid crops, empty tracks and unusable viewports', () => {
  assert.ok(validateArt(art) && validateCheck(checks));
  assert.ok(validateCheck({ ...checks, viewports: { mobile: checks.viewports.mobile } }));
  assert.equal(validateArt({ ...art, scale: -2 }), false);
  assert.equal(validateArt({ ...art, parts: { face: { ...art.parts.head, frame: { x: 1, y: 0, w: -1, h: 0 } } } }), false);
  for (const bad of [{ speed: 0 }, { motion: [] }, { period: 500 }, { viewports: {} },
    { viewports: { unknown: { width: 1, height: 1 } } }, { viewports: { mobile: { width: 1, height: 1 } } }]) {
    assert.equal(validateCheck({ ...checks, ...bad }), false);
  }
});

test('CLI reports schema path and expected constraint before importing the entry', (t) => {
  const run = project(t);
  const bad = run({ config: { ...checks, speed: 0 }, scene: "throw new Error('must not run');" });
  assert.equal(bad.issues[0].code, 'CHARACTER_SCHEMA');
  assert.equal(bad.issues[0].path, '/speed');
  assert.ok(bad.issues[0].hint);
});

test('Clock catches aliases, incorrect speed and direction, with valid reverse and double-speed controls', async (t) => {
  const run = project(t);
  const original = read(dir + '/scene.mjs');
  for (const duration of [500, 1000, 2200]) {
    const { issues: [issue] } = run({ scene: original.replace('durationMs: 2000', 'durationMs: ' + duration) });
    assert.equal(issue.code, 'CHARACTER_PERIOD_MISMATCH');
    assert.equal(issue.expectedMs, 2000);
    assert.equal(issue.actualMs, duration);
    assert.ok(issue.hint);
  }
  // Nominal duration and clock both match. Only the waveform reveals the repeated phrase.
  const doubled = original.replace('  if (!blink)', `  const frames = poses.clips.sway.keyframes;
  poses.clips.sway.keyframes = [
    frames[0], { ...frames[1], t: 0.25 }, { ...frames[0], t: 0.5 },
    { ...frames[1], t: 0.75 }, frames[2],
  ];
  if (!blink)`);
  const alias = run({ scene: doubled }).issues[0];
  assert.equal(alias.code, 'CHARACTER_PERIOD_MISMATCH');
  assert.equal(alias.actualMs, 1000);
  assert.ok(run({ config: { ...checks, speed: -1 } }).ok);
  assert.ok(run({ config: { ...checks, speed: 2, periodMs: 1000, blink: { ...checks.blink, minCycles: 1 } } }).ok);
  for (const speed of [-1, 2, 4]) {
    await assert.rejects(checkCharacter({ create(textures) {
      const actor = createCharacter(textures);
      const play = actor.poses.play.bind(actor.poses);
      actor.poses.play = (name, options) => play(name, { ...options, speed });
      return actor;
    } }), (error) => error.issues[0].code === 'CHARACTER_CLOCK' && error.issues[0].cycle === 1);
  }
});

test('Animated joint offsets are allowed only on declared tracks within bounds', (t) => {
  const run = project(t);
  const scene = read(dir + '/scene.mjs').replace('head: { rotation: 0.055', 'head: { y: -5, rotation: 0.055');
  const config = structuredClone(checks);
  config.motion.push({ bone: 'head', property: 'y', minRange: 4, bounds: [-6, 0] });
  assert.ok(run({ scene, config }).ok);
  for (const bad of [run({ scene }), run({ config, scene: scene.replace('y: -5,', 'y: -10,') })]) {
    const issue = bad.issues[0];
    assert.equal(issue.code, 'CHARACTER_TRANSFORM');
    assert.equal(issue.bone, 'head');
    assert.ok(issue.step > 0 && issue.property === 'y' && issue.actual < 0);
  }
  const tilted = run({ scene: scene.replace("joint('hat', 3)", "{ ...joint('hat', 3), rotation: 1.57 }"), config });
  assert.equal(tilted.issues[0].code, 'CHARACTER_REST_POSE');
  assert.equal(tilted.issues[0].bone, 'hat');
});

test('Atlas crops, raw draw arguments and full PNG mode are checked independently', async (t) => {
  const run = project(t);
  const artwork = structuredClone(art);
  artwork.parts.body = { ...artwork.parts.body, height: 150, frame: { x: 0, y: 2, w: 312, h: 300 } };
  assert.ok(run({ artwork }).ok);
  artwork.parts.body.frame.x = 1;
  assert.equal(run({ artwork }).issues[0].code, 'CHARACTER_IMAGE_SIZE');
  for (const [mode, code] of [['eyes', 'FRAME'], ['mouth', 'FRAME'], ['draw', 'DRAW_RECT']]) {
    await assert.rejects(checkCharacter({ create(textures) {
      const actor = createCharacter(textures);
      if (mode === 'draw') {
        actor.mouth._drawSelf = (ctx) => ctx.drawImage(actor.mouth.texture, 900, 900, 10, 10, 0, 0, 52, 34);
      } else {
        const set = actor.setExpression;
        actor.setExpression = (value) => {
          set(value);
          const sprite = mode === 'eyes' ? actor.rig.getBone('eyes').children[0] : actor.mouth;
          sprite.frame = { x: 1000, y: 1000, w: 20, h: 20 };
        };
      }
      return actor;
    } }), (error) => error.issues[0].code === 'CHARACTER_' + code);
  }
});

test('Natural blink cycles exclude the forced blink and closure must be visible', async (t) => {
  const run = project(t);
  const result = await checkCharacter();
  assert.equal(result.manualCycles, 1);
  assert.equal(result.cycles, result.naturalCycles + 1);
  for (const [key, value, code] of [['closedScaleY', 0.9999, 'BLINK'], ['blinkDurationMs', 15, 'BLINK_DURATION']]) {
    const scene = read(dir + '/scene.mjs').replace("features: ['blink'],",
      `features: ['blink'], controllers: { blink: { ${key}: ${value} } },`);
    const report = run({ scene });
    assert.equal(report.issues[0].code, 'CHARACTER_' + code);
    assert.equal(report.issues[0].bone, 'eyes');
  }
});

test('Visual baseline ties viewport configuration, PNG bytes and sampled signatures together', () => {
  const config = previewConfig(dir);
  const index = json('scripts/character-baseline.json');
  const png = (key) => fs.readFileSync('tests/fixtures/character/' + key + '.png');
  checkBaselines(config, index, png);
  assert.equal(config.keys.length, 32);
  assert.throws(() => checkBaselines(config, { ...index, fingerprint: 'stale' }, png), /configuration/);
  assert.throws(() => checkBaselines(config, index, () => png('mobile-motion-closed')), /inconsistent/);
  const key = config.keys[0];
  for (const field of ['signature', 'sha256', 'width']) {
    const data = structuredClone(index);
    data.frames[key][field] = 'stale';
    assert.throws(() => checkBaselines(config, data, png), /inconsistent/);
  }
  delete index.frames[key];
  assert.throws(() => checkBaselines(config, index, png), /inventory/);
});

test('schema-valid mixed-case, hyphenated and underscored slot IDs survive art generation', (t) => {
  const rename = (input) => JSON.parse(JSON.stringify(input).replaceAll('"cap"', '"Winter-cap_2"'));
  const artwork = rename(art);
  assert.ok(validateArt(artwork));
  const report = project(t)({ artwork, config: rename(checks) });
  assert.ok(report.ok, JSON.stringify(report.issues));
});
