import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeadlessHost } from 'fizzjs/host/headless';
import { createVectorSprite, bakeVectorDoc } from '../src/index.js';

const doc = (fill, size = 16) => ({ viewBox: [size, size], layers: [{ type: 'ellipse', cx: 8, cy: 8, rx: 4, ry: 4, fill }] });
function hostWithFaults() {
  const host = createHeadlessHost();
  const create = host.createOffscreenCanvas;
  const surfaces = [];
  const faults = new Set();
  host.createOffscreenCanvas = (width, height) => {
    const index = surfaces.length + 1;
    if (faults.has(`allocate:${index}`)) throw new Error(`allocate:${index}`);
    const canvas = create(width, height);
    surfaces.push(canvas);
    const ctx = canvas.getContext('2d');
    ctx.fill = () => { if (faults.has(`draw:${index}`)) throw new Error(`draw:${index}`); canvas.pixel = ctx.fillStyle; };
    ctx.drawImage = source => {
      canvas.pixel = source.pixel;
      if (faults.has(`copy-always:${index}`)) throw new Error(`copy-always:${index}`);
      if (faults.has(`copy:${index}`)) { faults.delete(`copy:${index}`); throw new Error(`copy:${index}`); }
    };
    for (const name of ['width', 'height']) {
      let value = canvas[name];
      Object.defineProperty(canvas, name, { get: () => value, set(next) {
        if (next === 0 && faults.has(`${name}:${index}`)) throw new Error(`${name}:${index}`);
        value = next;
      } });
    }
    return canvas;
  };
  return { host, surfaces, faults };
}

test('post-commit cleanup errors are reported independently and all surfaces are attempted', () => {
  const { host, surfaces, faults } = hostWithFaults();
  const reported = [];
  const handle = createVectorSprite(host, doc('#f00'), { onCleanupError: error => reported.push(error) });
  const texture = handle.sprite.texture;
  faults.add('width:2'); faults.add('height:3');
  const next = handle.rebake({ doc: doc('#00f') });
  assert.equal(texture, handle.sprite.texture);
  assert.equal(texture.pixel, '#00f');
  assert.equal(next, handle.baked);
  assert.equal(reported.length, 1);
  assert.equal(reported[0].committed, true);
  assert.equal(reported[0].errors.length, 2);
  assert.equal(surfaces[1].height, 0);
  assert.equal(surfaces[2].width, 0);
  faults.clear();
  handle.rebake();
  assert.equal(texture.pixel, '#00f');
  handle.dispose();
});

test('without a callback a cleanup exception explicitly marks the committed result', () => {
  const { host, faults } = hostWithFaults();
  const handle = createVectorSprite(host, doc('#f00'));
  faults.add('width:3');
  assert.throws(() => handle.rebake({ doc: doc('#00f') }), error => error.committed === true && error.errors.length === 1);
  assert.equal(handle.sprite.texture.pixel, '#00f');
  faults.clear();
  handle.rebake();
  assert.equal(handle.sprite.texture.pixel, '#00f');
  handle.dispose();
});

test('failed copy rolls back and cleanup failures retain the primary error', () => {
  const { host, faults } = hostWithFaults();
  const handle = createVectorSprite(host, doc('#f00'));
  const original = handle.baked;
  faults.add('copy:1'); faults.add('width:3'); faults.add('height:2');
  assert.throws(() => handle.rebake({ doc: doc('#00f') }), error => {
    assert.match(error.cause.cause.message, /copy:1/);
    assert.ok(error.errors.length >= 2);
    return true;
  });
  assert.equal(handle.sprite.texture.pixel, '#f00');
  assert.equal(handle.baked, original);
  faults.clear(); handle.rebake();
  assert.equal(handle.sprite.texture.pixel, '#f00');
  handle.dispose();
});

test('allocation and drawing failures preserve old result and retry input', () => {
  for (const fault of ['allocate:2', 'draw:2']) {
    const { host, faults } = hostWithFaults();
    const handle = createVectorSprite(host, doc('#f00'));
    const original = handle.baked;
    faults.add(fault);
    assert.throws(() => handle.rebake({ doc: doc('#00f') }));
    assert.equal(handle.baked, original);
    assert.equal(handle.sprite.texture.pixel, '#f00');
    faults.clear(); handle.rebake();
    assert.equal(handle.sprite.texture.pixel, '#f00');
    handle.dispose();
  }
});

test('resize commits before old surface cleanup and borrowed target remains borrowed', () => {
  const { host, faults } = hostWithFaults();
  const errors = [];
  const handle = createVectorSprite(host, doc('#f00'), { onCleanupError: error => errors.push(error) });
  const original = handle.baked;
  faults.add('width:1');
  handle.rebake({ doc: doc('#00f', 24) });
  assert.notEqual(handle.sprite.texture, original.canvas);
  assert.equal(handle.sprite.texture.pixel, '#00f');
  assert.equal(errors[0].committed, true);
  original.dispose();
  faults.clear(); handle.dispose(); handle.dispose();
  const count = hostWithFaults();
  const canvas = count.host.createOffscreenCanvas(32, 32);
  bakeVectorDoc(count.host, doc('#f00'), { targetCanvas: canvas }).dispose();
  assert.equal(canvas.width, 32);
});

test('reject invalid cleanup callback before allocation', () => {
  const { host, surfaces } = hostWithFaults();
  assert.throws(() => createVectorSprite(host, doc('#f00'), { onCleanupError: true }), /onCleanupError/);
  assert.equal(surfaces.length, 0);
});

test('callback failure reports that the operation already committed', () => {
  const { host, faults } = hostWithFaults();
  const handle = createVectorSprite(host, doc('#f00'), { onCleanupError() { throw new Error('observer failed'); } });
  faults.add('width:3');
  assert.throws(() => handle.rebake({ doc: doc('#00f') }), error => error.committed === true && error.cause.message === 'observer failed');
  assert.equal(handle.sprite.texture.pixel, '#00f');
  faults.clear(); handle.dispose();
});

test('destroyed handles reject rebake without allocation and borrowed views do not own surfaces', () => {
  const { host, surfaces } = hostWithFaults();
  const handle = createVectorSprite(host, doc('#f00'));
  const view = handle.baked;
  handle.rebake({ doc: doc('#00f') });
  view.dispose();
  assert.equal(handle.sprite.texture.pixel, '#00f');
  handle.dispose(); handle.dispose();
  const count = surfaces.length;
  assert.throws(() => handle.rebake(), /disposed/);
  assert.equal(surfaces.length, count);
});

test('copy and rollback failures remain separately visible', () => {
  const { host, faults } = hostWithFaults();
  const handle = createVectorSprite(host, doc('#f00'));
  faults.add('copy-always:1');
  assert.throws(() => handle.rebake({ doc: doc('#00f') }), error => {
    assert.match(error.message, /rollback failed/);
    assert.equal(error.errors.length, 2);
    assert.match(error.errors[0].message, /copy-always/);
    assert.match(error.errors[1].message, /copy-always/);
    return true;
  });
  faults.clear(); handle.dispose();
});

test('cleanup observers cannot invalidate the returning view or keep the handle locked', () => {
  for (const propagate of [false, true]) {
    const { host, faults, surfaces } = hostWithFaults();
    const handle = createVectorSprite(host, doc('#f00'), {
      onCleanupError(error) {
        assert.equal(error.committed, true);
        assert.throws(() => handle.dispose(), /in progress/);
        const resize = () => handle.rebake({ doc: doc('#0f0', 24) });
        if (propagate) resize();
        else assert.throws(resize, /in progress/);
      },
    });
    faults.add('width:3');
    const update = () => handle.rebake({ doc: doc('#00f') });
    if (propagate) {
      assert.throws(update, error => error.committed && /in progress/.test(error.cause.message));
    } else {
      assert.equal(update(), handle.baked);
    }
    assert.equal(surfaces.length, 3);
    assert.equal(handle.baked.canvas.width, 32);
    assert.equal(handle.sprite.texture.pixel, '#00f');
    faults.clear();
    assert.equal(handle.rebake({ doc: doc('#0f0', 24) }).canvas.width, 48);
    handle.dispose();
  }
});

function captureFailure(operation) {
  try {
    operation();
  } catch (cause) {
    return cause;
  }
  assert.fail('Expected an exception even when the thrown value is falsy');
}

const falsyCauses = [false, 0, -0, 0n, NaN, null, undefined, ''];

test('direct bake propagates falsy context failures even with a release failure', () => {
  for (const cause of falsyCauses) for (const cleanup of [false, true]) {
    const { host, surfaces, faults } = hostWithFaults();
    const create = host.createOffscreenCanvas;
    host.createOffscreenCanvas = (width, height) => {
      const canvas = create(width, height);
      canvas.getContext('2d').save = () => { throw cause; };
      return canvas;
    };
    if (cleanup) faults.add('width:1');
    const error = captureFailure(() => bakeVectorDoc(host, doc('#f00')));
    if (cleanup) {
      assert.equal(error.cause, cause);
      assert.equal(error.errors[0], cause);
      assert.match(error.errors[1].errors[0].message, /width:1/);
    } else {
      assert.equal(error, cause);
    }
    assert.equal(surfaces[0].height, 0);
  }
});

test('falsy backup failures preserve retry state and never report a committed cleanup', () => {
  for (const cause of falsyCauses) for (const cleanup of [false, true]) {
    const { host, surfaces, faults } = hostWithFaults();
    const reported = [];
    const handle = createVectorSprite(host, doc('#f00'), { onCleanupError: error => reported.push(error) });
    const original = handle.baked;
    const create = host.createOffscreenCanvas;
    host.createOffscreenCanvas = (width, height) => {
      if (surfaces.length === 2) throw cause;
      return create(width, height);
    };
    if (cleanup) faults.add('height:2');
    const error = captureFailure(() => handle.rebake({ doc: doc('#00f') }));
    if (cleanup) {
      assert.equal(error.cause, cause);
      assert.equal(error.errors[0], cause);
      assert.match(error.errors[1].errors[0].message, /height:2/);
      assert.notEqual(error.committed, true);
    } else {
      assert.equal(error, cause);
    }
    assert.deepEqual(reported, []);
    assert.equal(handle.baked, original);
    assert.equal(surfaces[1].width, 0);
    assert.equal(original.canvas.pixel, '#f00');
    host.createOffscreenCanvas = create;
    faults.clear();
    assert.equal(handle.rebake().canvas.pixel, '#f00');
    assert.equal(handle.rebake({ doc: doc('#00f') }).canvas.pixel, '#00f');
    handle.dispose();
  }
});
