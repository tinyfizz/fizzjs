// Run with Node from a checkout, packed SDK or detached project Skill.
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { createApp } from 'fizzjs/core';
import { Scene2D, Sprite } from 'fizzjs/2d';
import { validateArt, validateCheck } from '../assets/character-slots/validators.mjs';
import { createHeadlessHost } from 'fizzjs/host/headless';

function crc32(bytes) {
  let value = -1;
  for (const byte of bytes) {
    value ^= byte;
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return ~value >>> 0;
}

function paeth(left, up, corner) {
  const a = Math.abs(up - corner);
  const b = Math.abs(left - corner);
  const c = Math.abs(left + up - 2 * corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

// This fixture uses non-interlaced 8-bit RGBA. Reconstruct RGBA independently of chunk metadata or compression.
// A file with an alpha channel can still be completely opaque or completely blank.
export function decodePng(bytes) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Invalid PNG signature');
  const chunks = [];
  let offset = 8;
  let ended = false;
  let palette = false;
  let previous = '';
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const end = offset + 8 + length;
    assert.ok(end + 4 <= bytes.length, 'Truncated PNG chunk');
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    assert.equal(crc32(bytes.subarray(offset + 4, end)), bytes.readUInt32BE(end), type + ' CRC mismatch');
    if (offset === 8) assert.ok(type === 'IHDR' && length === 13, 'Missing PNG header');
    assert.match(bytes.toString('latin1', offset + 4, offset + 8), /^[A-Za-z]{2}[A-Z][A-Za-z]$/, 'Invalid chunk name');
    if (type === 'IHDR') assert.equal(offset, 8, 'Duplicate IHDR');
    else if (type === 'PLTE') {
      assert.ok(!palette && !chunks.length && length > 0 && length <= 768 && length % 3 === 0, 'Invalid PLTE');
      palette = true;
    } else if (type === 'IDAT') {
      assert.ok(!chunks.length || previous === 'IDAT', 'Nonconsecutive IDAT');
      chunks.push(bytes.subarray(offset + 8, end));
    } else if (type !== 'IEND') {
      assert.ok(/^[a-z]/.test(type) && type !== 'tRNS', 'Unsupported PNG chunk ' + type);
    }
    previous = type;
    offset = end + 4;
    if (type === 'IEND') {
      ended = !length && offset === bytes.length;
      break;
    }
  }
  assert.ok(ended && chunks.length, 'Missing PNG data or IEND');
  assert.equal(bytes.subarray(24, 29).toString('hex'), '0806000000', 'Expected non-interlaced RGBA8 PNG');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const size = (width * 4 + 1) * height;
  assert.ok(width && height && size <= 32 * 1024 * 1024, 'Invalid or oversized character layer');
  const compressed = Buffer.concat(chunks);
  const decoded = /** @type {any} */ (inflateSync(compressed, { maxOutputLength: size, info: true }));
  assert.equal(decoded.engine.bytesWritten, compressed.length, 'Trailing compressed data');
  const data = decoded.buffer;
  assert.equal(data.length, size, 'Invalid PNG scanline length');
  let clear = false;
  let visible = false;
  const pixels = Buffer.alloc(width * height * 4);
  const stride = width * 4;
  for (let row = 0; row < height; row++) {
    const start = row * (stride + 1);
    const filter = data[start];
    assert.ok(filter <= 4, 'Unknown PNG filter');
    for (let x = 0; x < stride; x++) {
      const i = row * stride + x;
      const left = x >= 4 ? pixels[i - 4] : 0;
      const up = row ? pixels[i - stride] : 0;
      const corner = row && x >= 4 ? pixels[i - stride - 4] : 0;
      let prediction = 0;
      if (filter === 1) prediction = left;
      if (filter === 2) prediction = up;
      if (filter === 3) prediction = (left + up) >> 1;
      if (filter === 4) prediction = paeth(left, up, corner);
      pixels[i] = data[start + 1 + x] + prediction;
      if (x % 4 === 3) {
        if (pixels[i]) visible = true;
        else clear = true;
      }
    }
  }
  // Hidden RGB is irrelevant for visual comparison, but needed during unfiltering.
  for (let i = 3; i < pixels.length; i += 4) {
    if (!pixels[i]) pixels.fill(0, i - 3, i);
  }
  assert.ok(clear && visible, 'A layer needs transparent and visible pixels');
  return { width, height, pixels };
}

export function inspectPng(bytes) {
  const { width, height } = decodePng(bytes);
  return { width, height };
}

function nodes(root) {
  return [root, ...root.children.flatMap(nodes)];
}

const unknown = ['missing', 'constructor', '__proto__', 'toString'];

export function createCharacterHost(read = readFileSync, stage = { width: 400, height: 420 }) {
  const files = new WeakMap();
  const host = createHeadlessHost({ width: stage.width, height: stage.height });
  let loads = 0;
  host.createImage = () => ({
    width: 0, height: 0, onload: null, onerror: null,
    set src(value) {
      loads++;
      try {
        const url = new URL(value);
        const { width, height, pixels } = decodePng(read(url));
        Object.assign(this, { width, height });
        files.set(this, { pixels, path: fileURLToPath(url) });
      } catch (error) {
        this.onerror?.(error);
        return;
      }
      this.onload?.();
    },
  });
  return { host, files, get loads() { return loads; } };
}

const sample = new URL('../assets/character-slots/scene.mjs', import.meta.url);

function fail(code, message, hint, detail = {}) {
  const issue = { code: 'CHARACTER_' + code, message, hint, ...detail };
  throw Object.assign(new Error(message), { issues: [issue] });
}

function schema(validate, data, file) {
  if (validate(data)) return;
  const issues = validate.errors.map(({ instancePath, keyword, params, message }) => ({
    code: 'CHARACTER_SCHEMA', file, path: instancePath, keyword, expected: params,
    message: file + instancePath + ' ' + message, hint: 'Correct this field using the matching JSON Schema.',
  }));
  throw Object.assign(new Error(issues[0].message), { issues });
}

function validateConfig(config, profile, parts) {
  const { slots, blink, motion, fixed, order } = config;
  assert.ok(blink.maxCycles >= blink.minCycles && blink.minClosedMs <= blink.maxClosedMs, 'Invalid blink limits');
  assert.ok(Object.hasOwn(config.parents, blink.bone), 'Unknown blink bone');
  assert.deepEqual(Object.keys(config.restRotation).sort(), Object.keys(config.parents).sort(), 'Missing rest rotation');
  const tracks = new Set();
  for (const { bone, property, bounds, minRange } of motion) {
    const key = bone + '.' + property;
    assert.ok(Object.hasOwn(config.parents, bone) && !tracks.has(key), 'Invalid motion track ' + key);
    tracks.add(key);
    if (bounds) assert.ok(bounds[1] - bounds[0] >= minRange, 'Invalid motion bounds ' + key);
  }
  if (config.viewports.desktop && config.viewports.mobile) {
    assert.ok(config.viewports.desktop.width > config.viewports.mobile.width, 'Desktop must be wider than mobile');
  }
  const keys = Object.keys(fixed);
  for (const name of ['expression', 'accessory']) {
    const slot = slots[name];
    assert.deepEqual(slot.values, profile.slots[name], name + ' slot mismatch');
    assert.equal(slot.default, profile.defaults[name]);
    assert.ok(slot.values.includes(slot.default) && new Set(slot.values).size === slot.values.length);
    keys.push(...slot.values.filter((key) => key !== slot.empty));
  }
  assert.ok(slots.accessory.values.includes(slots.accessory.empty));
  assert.deepEqual(keys.sort(), Object.keys(parts).sort(), 'Unmapped artwork');
  assert.deepEqual([...order].sort(), [...Object.keys(fixed), '$expression', '$accessory'].sort());
}

function checkPlacement(actor, bindings, profile, config, expected) {
  const { rig } = actor;
  const { parts } = profile;
  const tolerance = config.jointTolerance;
  for (const [name, parent] of Object.entries(config.parents)) {
    const bone = rig.getBone(name);
    assert.ok(bone && bone.parent === (parent === null ? rig : rig.getBone(parent)), name + ' invalid hierarchy');
    assert.ok(bone.visible && bone.alpha === 1, name + ' inherited opacity');
    const [x, y] = profile.joints[name] ?? [0, 0];
    for (const [key, base, rest] of [
      ['x', x, bone.restX], ['y', y, bone.restY], ['rotation', config.restRotation[name], bone.restRotation],
      ['scaleX', 1, bone.restScaleX], ['scaleY', 1, bone.restScaleY],
    ]) {
      const limit = key === 'rotation' ? config.rotationTolerance : key.startsWith('scale') ? 0 : tolerance;
      if (Math.abs(rest - base) > limit) {
        fail('REST_POSE', name + ' joint moved at rest', 'Check the rest transform and regenerate art.mjs.',
          { bone: name, property: key, expected: base, actual: rest });
      }
      if (key === 'scaleY' && name === config.blink.bone && actor.blink.isBlinking) continue;
      const track = config.motion.find((m) => m.bone === name && m.property === key);
      const delta = bone[key] - base;
      const bounds = track?.bounds ?? (track ? null : [0, 0]);
      if (!Number.isFinite(delta) || (bounds && (delta < bounds[0] - limit || delta > bounds[1] + limit))) {
        fail('TRANSFORM', name + ' joint moved outside expected range', 'Check motion bounds and rest pose.',
          { bone: name, property: key, expected: bounds, actual: delta });
      }
    }
  }
  assert.ok(rig.x === profile.stage.x && rig.y === profile.stage.y && rig.scaleX === 1 &&
    rig.scaleY === 1 && rig.rotation === 0 && rig.alpha === 1 && rig.visible, 'Root moved outside stage or transformed');
  for (const [key, sprite, bone] of bindings) {
    const part = parts[sprite === actor.mouth ? expected.expression : key];
    assert.ok(sprite instanceof Sprite && sprite.parent === rig.getBone(bone), key + ' parent mismatch');
    const frame = part.frame ?? null;
    const liveFrame = sprite.frame;
    if (frame ? !liveFrame || ['x', 'y', 'w', 'h'].some((k) => frame[k] !== liveFrame[k]) : liveFrame != null) {
      fail('FRAME', key + ' incorrect source frame', 'Clear frame for a full PNG or use the declared atlas rectangle.',
        { bone, part: key, expected: frame, actual: sprite.frame ?? null });
    }
    assert.ok(sprite.width === part.width && sprite.height === part.height &&
      sprite.anchor[0] === part.anchor[0] && sprite.anchor[1] === part.anchor[1], key + ' size or anchor mismatch');
    assert.ok(sprite.scaleX === 1 && sprite.scaleY === 1 && sprite.alpha === 1, key + ' unexpected sprite scale or opacity');
    assert.ok(sprite.x === 0 && sprite.y === 0 && sprite.rotation === 0, key + ' attachment drift');
    for (const u of [0, 1]) {
      for (const v of [0, 1]) {
        const { x, y } = sprite.localToGlobal((u - sprite.anchor[0]) * sprite.width,
          (v - sprite.anchor[1]) * sprite.height);
        assert.ok(x >= 0 && x <= profile.stage.width && y >= 0 && y <= profile.stage.height, key + ' outside stage');
      }
    }
  }
}

function checkState(actor, expected, textures, config) {
  const snapshot = actor.snapshot();
  if (snapshot.expression !== expected.expression || snapshot.accessory !== expected.accessory) {
    fail('SLOT', 'Slot state changed', 'Only update the selected slot.', { expected, actual: snapshot });
  }
  assert.ok(actor.mouth.texture === textures[expected.expression], 'Incorrect mouth texture');
  for (const key of config.slots.accessory.values) {
    if (key !== config.slots.accessory.empty) {
      assert.equal(actor.accessories[key].visible, expected.accessory === key, key + ' visibility mismatch');
    }
  }
}

function checkDrawing(host, app, expected, config, textures, manifest) {
  host.ctx.ops.length = 0;
  app.render();
  const draws = host.ctx.ops.filter(({ op }) => op === 'drawImage').map(({ args }) => args);
  const layers = config.order.map((key) => key.startsWith('$') ? expected[key.slice(1)] : key)
    .filter((key) => key !== config.slots.accessory.empty);
  if (draws.length !== layers.length || layers.some((key, i) => draws[i][0] !== textures[key])) {
    fail('ORDER', 'Unexpected rendered layers or draw order', 'Check visibility and sibling zIndex.',
      { expected: layers, actual: draws.map(([img]) => Object.keys(textures).find((key) => textures[key] === img)) });
  }
  for (const [i, key] of layers.entries()) {
    const { frame, width, height, anchor } = manifest.parts[key];
    const rect = [-width * anchor[0], -height * anchor[1], width, height];
    if (frame) rect.unshift(frame.x, frame.y, frame.w, frame.h);
    const actual = draws[i].slice(1);
    if (rect.length !== actual.length || rect.some((v, j) => v !== actual[j])) {
      fail('DRAW_RECT', key + ' drawImage rectangle mismatch', 'Check source crop, destination size and anchor.',
        { part: key, expected: rect, actual });
    }
  }
}

function comparePose(rig, reference, bones) {
  for (const name of bones) {
    const a = rig.getBone(name);
    const b = reference.getBone(name);
    for (const key of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'alpha', 'visible']) {
      if (a[key] !== b[key]) {
        fail('CONTINUITY', 'Playback continuity lost: ' + name + '.' + key,
          'Keep slot changes independent of pose transforms and blink timing.',
          { bone: name, property: key, expected: b[key], actual: a[key] });
      }
    }
  }
}

// Sample a whole cycle independently of the reference rig. Both implementations
// can share a broken clip, so equality alone cannot prove that anything moves.
function measureMotion(config) {
  const traces = config.motion.map((track) => ({ ...track, values: [] }));
  return (rig, i) => {
    for (const { bone, property, minRange, values } of traces) {
      const value = rig.getBone(bone)[property];
      assert.ok(Number.isFinite(value), bone + ' invalid motion');
      const index = i % 125;
      if (i < 125) {
        values.push(value);
        if (i === 124) {
          const changes = values.filter((v, j) => Math.abs(v - values[(j + 1) % 125]) > 1e-7).length;
          const range = Math.max(...values) - Math.min(...values);
          if (range < minRange || changes < config.minChanges) {
            fail('MOTION', bone + ' frozen or insufficient motion', 'Inspect keyframe deltas and track amplitude.',
              { bone, property, expected: { minRange, minChanges: config.minChanges }, actual: { range, changes } });
          }
        }
      } else {
        assert.ok(Math.abs(values[index] - value) < 1e-5, bone + ' cycle mismatch');
      }
    }
  };
}

// Probe the measured waveform separately. The 125-step switching trace does
// not land on half-period boundaries. 120 samples cover the common divisors.
function checkFundamentalPeriod(control, config) {
  const samples = 120;
  const tracks = config.motion.map(({ bone, property }) => ({
    node: control.rig.getBone(bone), property, values: [],
  }));
  for (let i = 0; i < samples; i++) {
    control.rig.tick(config.periodMs / samples);
    for (const track of tracks) track.values.push(track.node[track.property]);
  }
  for (const repeats of [8, 6, 5, 4, 3, 2]) {
    const length = samples / repeats;
    if (tracks.every(({ values }) => values.every((v, i) => Math.abs(v - values[i % length]) < 1e-6))) {
      fail('PERIOD_MISMATCH', 'Motion repeats before the declared cycle ends',
        'Check for duplicated keyframe sequences or add the missing distinguishing motion track.',
        { clip: config.clip, expectedMs: config.periodMs, actualMs: config.periodMs / repeats });
    }
  }
}

function region(image, file, part, scale, key) {
  const w = part.width * scale;
  const h = part.height * scale;
  const frame = part.frame ?? { x: 0, y: 0, w: image.width, h: image.height };
  if (frame.w !== w || frame.h !== h || frame.x + w > image.width || frame.y + h > image.height) {
    fail('IMAGE_SIZE', key + ' export size or atlas bounds mismatch', 'Check the decoded PNG and frame dimensions.',
      { part: key, expected: { w, h }, actual: { frame, width: image.width, height: image.height } });
  }
  if (!part.frame) return file.pixels;
  const result = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++) {
    const offset = ((frame.y + row) * image.width + frame.x) * 4;
    file.pixels.copy(result, row * w * 4, offset, offset + w * 4);
  }
  if (!result.some((v, i) => i % 4 === 3 && v > 0)) {
    fail('FRAME', key + ' empty atlas region', 'Choose a visible rectangle.', { part: key, actual: frame });
  }
  return result;
}

export async function checkCharacter(options = {}) {
  const context = { step: 0, cycle: 0 };
  try {
    return await runCharacter(options, context);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const issues = 'issues' in error && Array.isArray(error.issues) ? error.issues : [{
      code: 'CHARACTER_' + (context.step ? 'ASSERTION' : 'SETUP'), message: error.message,
      expected: 'expected' in error ? error.expected : undefined, actual: 'actual' in error ? error.actual : undefined,
      hint: context.step ? 'Reproduce the reported action and compare it with the control.' :
        'Check the manifest, source paths, configuration and installed dependencies.',
    }];
    throw Object.assign(error, { issues: issues.map((issue) => ({ ...context, ...issue })) });
  }
}

async function runCharacter(options, context) {
  const entry = options.entry ? pathToFileURL(realpathSync(options.entry)) : sample;
  const json = (name) => JSON.parse(readFileSync(new URL(name, entry), 'utf8'));
  const config = json('character-check.json');
  const manifest = json('character-art.json');
  schema(validateArt, manifest, 'character-art.json');
  schema(validateCheck, config, 'character-check.json');
  context.id = manifest.id;
  const { createCharacter, parts, preloadTextures, profile } = await import(entry.href);
  assert.ok(profile?.id && parts && createCharacter && preloadTextures, 'Invalid character entry: ' + entry.href);
  assert.deepEqual({ ...profile, parts }, manifest, 'Outdated character-art.json or art.mjs');
  validateConfig(config, profile, parts);
  const { stage, id } = profile;
  const { slots, fixed } = config;
  const faces = slots.expression.values;
  const hats = slots.accessory.values;
  const resources = {};
  const scope = entry.href === sample.href ? 'sample' : 'project';
  const { create = createCharacter, read = readFileSync } = options;
  const fixture = createCharacterHost(read, stage);
  const { host, files } = fixture;
  const app = createApp({ host, designWidth: stage.width, designHeight: stage.height, seed: 1 });
  let control;
  try {
    const textures = await preloadTextures(app);
    const assets = Object.keys(parts).length;
    const regions = new Map();
    for (const [key, part] of Object.entries(manifest.parts)) {
      const image = textures[key];
      const path = files.get(image)?.path;
      assert.equal(path, fileURLToPath(new URL(part.file, entry)), key + ' unexpected resource');
      resources[key] = path;
      assert.equal(image, app.assets.get(id + '.' + key), 'Missing preload for ' + key);
      assert.ok(image);
      regions.set(key, region(image, files.get(image), part, manifest.scale, key));
      assert.ok(part.anchor.every((n) => n >= 0 && n <= 1), key + ' invalid pivot');
      if (faces.includes(key)) {
        const { width, height, anchor } = manifest.parts[faces[0]];
        assert.deepEqual([part.width, part.height, part.anchor], [width, height, anchor], key + ' mouth alignment');
      }
    }
    for (const [i, name] of faces.entries()) {
      const pixels = regions.get(name);
      for (const other of faces.slice(0, i)) {
        assert.ok(!pixels.equals(regions.get(other)), 'Duplicate expression PNGs: ' + name + ', ' + other);
      }
    }
    const actor = create(textures);
    const { rig, poses, blink, accessories, mouth } = actor;
    const scene = new Scene2D();
    rig.x = stage.x;
    rig.y = stage.y;
    scene.add(rig);
    app.mount(scene);
    const initial = nodes(rig);
    const sprites = initial.filter((n) => n instanceof Sprite);
    const bindings = Object.entries(fixed).map(([key, bone]) =>
      [key, sprites.find((sprite) => sprite.texture === textures[key]), bone]);
    bindings.push([slots.expression.default, mouth, slots.expression.bone]);
    for (const [key, sprite] of Object.entries(accessories)) bindings.push([key, sprite, slots.accessory.bone]);
    assert.equal(sprites.length, bindings.length, 'Unexpected sprite count');
    const expected = { ...manifest.defaults };
    const inspect = () => {
      checkState(actor, expected, textures, config);
      checkPlacement(actor, bindings, manifest, config, expected);
      checkDrawing(host, app, expected, config, textures, manifest);
    };
    inspect();
    control = createCharacter(textures);
    const bones = Object.keys(config.parents);
    assert.deepEqual([...rig.boneNames].sort(), [...bones].sort(), 'Unmapped bones');
    const duration = poses.clips[config.clip]?.durationMs;
    const actualMs = duration / Math.abs(config.speed);
    if (Math.abs(actualMs - config.periodMs) > 1e-6 || !Number.isFinite(actualMs)) {
      fail('PERIOD_MISMATCH', 'Animation cycle mismatch', 'Check clip duration and playback speed.',
        { clip: config.clip, expectedMs: config.periodMs, actualMs, duration, speed: config.speed });
    }
    for (const player of [poses, control.poses]) {
      assert.ok(player.play(config.clip, { blendMs: 0, loop: true, speed: config.speed }));
    }
    const eyes = rig.getBone(config.blink.bone);
    const open = eyes.scaleY;
    control.blink.triggerBlink();
    blink.triggerBlink();
    let cycles = 0;
    let naturalCycles = 0;
    let closed = true;
    let closedMs = 0;
    if (eyes.scaleY / open > config.blink.maxClosedRatio) {
      fail('BLINK', 'Blink closure outside limits', 'Reduce closedScaleY.',
        { bone: config.blink.bone, expected: config.blink.maxClosedRatio, actual: eyes.scaleY / open });
    }
    const switches = 1000;
    const dt = config.periodMs / 125;
    const measure = measureMotion(config);
    let seed = 17;
    const random = (limit) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * limit);
    };
    const invalidNames = unknown.map((name) => {
      while (faces.includes(name) || hats.includes(name)) name += '!';
      return name;
    });
    const combos = faces.length * hats.length;
    assert.ok(combos * 2 + unknown.length < switches, 'Too many combinations for this run');
    for (let i = 0; i < switches; i++) {
      context.step = i + 1;
      context.cycle = Math.floor(i / 125) + 1;
      const invalid = i >= switches - unknown.length;
      const choice = (values, index) => invalid ? invalidNames[i % invalidNames.length] :
        values[i < combos * 2 ? index : random(values.length)];
      const face = choice(faces, i % faces.length);
      const hat = choice(hats, Math.floor(i / faces.length) % hats.length);
      const change = (slot, value, set) => {
        context.action = { slot, value };
        set(value);
        expected[slot] = invalid ? slots[slot].default : value;
        assert.ok(blink.active && blink.eyeNode === eyes, 'Blink controller lost');
        comparePose(rig, control.rig, bones);
        inspect();
      };
      const faceFirst = i < combos * 2 ? i < combos : random(2);
      if (faceFirst) change('expression', face, actor.setExpression);
      change('accessory', hat, actor.setAccessory);
      if (!faceFirst) change('expression', face, actor.setExpression);
      if (i % 125 === 62) {
        app.pause();
        app.step(dt);
        comparePose(rig, control.rig, bones);
        inspect();
        app.resume();
      }
      host.ctx.ops.length = 0;
      app.step(dt);
      control.rig.tick(dt);
      const expectedTime = (i + 1) * dt * config.speed;
      if (!Number.isFinite(poses.clipTimeMs) || Math.abs(poses.clipTimeMs - expectedTime) > 1e-5) {
        fail('CLOCK', 'Playback continuity lost: clip clock', 'Check speed, direction, restarts and extra tick calls.',
          { clip: config.clip, expected: expectedTime, actual: poses.clipTimeMs });
      }
      const current = nodes(rig);
      assert.ok(current.length === initial.length && current.every((node, j) => node === initial[j]), 'Changed node tree');
      assert.ok(poses.isPlaying && poses.currentName === config.clip, 'Playback interrupted');
      comparePose(rig, control.rig, bones);
      inspect();
      measure(rig, i);
      assert.equal(blink.isBlinking, control.blink.isBlinking, 'Blink timing changed');
      if (blink.isBlinking) {
        closedMs += dt;
        const ratio = eyes.scaleY / open;
        if (ratio < 0 || ratio > config.blink.maxClosedRatio || closedMs > config.blink.maxClosedMs) {
          fail('BLINK', 'Blink closure outside limits', 'Check closedScaleY and blinkDurationMs.',
            { bone: config.blink.bone, expected: config.blink, actual: { ratio, closedMs } });
        }
      } else {
        if (closed) {
          if (closedMs < config.blink.minClosedMs) {
            fail('BLINK_DURATION', 'Blink too short', 'Increase the blink duration or refine sampling.',
              { bone: config.blink.bone, expected: config.blink.minClosedMs, actual: closedMs });
          }
          if (cycles > 0) naturalCycles++;
          cycles++;
        }
        closedMs = 0;
        assert.equal(eyes.scaleY, open, 'Eyes failed to reopen');
      }
      closed = blink.isBlinking;
    }
    if (naturalCycles < config.blink.minCycles || naturalCycles > config.blink.maxCycles) {
      fail('BLINK_COUNT', 'Unexpected blink frequency', 'Check natural intervals over eight periods, excluding the forced blink.',
        { bone: config.blink.bone, expected: [config.blink.minCycles, config.blink.maxCycles], actual: naturalCycles });
    }
    context.action = { kind: 'period-probe' };
    checkFundamentalPeriod(control, config);
    assert.equal(fixture.loads, assets, 'Repeated image load');
    app.destroy();
    assert.ok(initial.every((node) => node.destroyed) && !blink.active && !poses.active, 'Incomplete disposal');
    return { ok: true, scope, id, entry: fileURLToPath(entry), resources,
      checks: ['pixels', 'placement', 'order', 'playback', 'motion', 'blink', 'slots', 'disposal'],
      assets, switches, cycles, naturalCycles, manualCycles: cycles - naturalCycles, nodes: initial.length, issues: [] };
  } finally {
    control?.rig.destroy();
    app.destroy();
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { spawnSync } = await import('node:child_process');
  const json = process.argv.includes('--json');
  const args = process.argv.slice(2).filter((arg) => arg !== '--json');
  const entry = args[0] === '--entry' ? args[1] : undefined;
  try {
    if (args.length && (!entry || args.length !== 2)) throw new Error('Usage: check-character.mjs [--entry scene.mjs] [--json]');
    // Only the parent writes the CLI protocol. Trusted project code may log,
    // call process.exit(), throw, or hold the event loop open indefinitely.
    const timeout = Number(process.env.FIZZ_CHARACTER_TIMEOUT_MS || 15000);
    assert.ok(Number.isInteger(timeout) && timeout > 0 && timeout <= 120000, 'Invalid timeout');
    const run = spawnSync(process.execPath, [fileURLToPath(new URL('character-worker.mjs', import.meta.url)), entry || ''], {
      stdio: ['ignore', 2, 2, 'pipe'], encoding: 'utf8', timeout, killSignal: 'SIGKILL',
    });
    if (run.error) throw run.error;
    if (run.status !== 0 || !run.output[3]) throw new Error('Character worker exited without a result: ' + (run.signal || run.status));
    const result = JSON.parse(run.output[3]);
    if (!result.ok) process.exitCode = 1;
    console.log(json ? JSON.stringify(result) : result.ok ?
      `PASS [${result.scope}] ${result.id} ${result.entry} — ${result.assets} PNGs, ${result.switches} switches, ${result.nodes} stable nodes` :
      result.issues[0].message);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = error instanceof Error && 'code' in error ? error.code : 'character';
    const issues = [{ code, message, hint: code === 'ETIMEDOUT' ?
      'Check for blocked imports, live timers or unresolved asset loads.' : 'Check the entry argument and worker exit status.' }];
    console.log(json ? JSON.stringify({ ok: false, entry: entry || (args.length ? null : fileURLToPath(sample)), issues }) : message);
    process.exitCode = 1;
  }
}
