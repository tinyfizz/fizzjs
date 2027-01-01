import assert from 'node:assert/strict';
import { rolldown } from 'rolldown';

export async function checkCelRotation(browser) {
  const bundle = await rolldown({ input: 'packages/vector/src/index.js' });
  const page = await browser.newPage();
  try {
    const { output } = await bundle.generate({ format: 'iife', name: 'vector' });
    await page.addScriptTag({ content: output[0].code });
    const samples = await page.evaluate(async () => {
      const createOffscreenCanvas = (width, height) =>
        Object.assign(document.createElement('canvas'), { width, height });
      const rows = [];
      for (const scale of [1, 2]) {
        for (const turns of [0, 1, -1]) {
          const base = { type: 'ellipse', cx: 32, cy: 32, rx: 26, ry: 18, rotation: turns * Math.PI / 2 };
          const child = { type: 'ellipse', cx: 44, cy: 32, rx: 5, ry: 5, fill: '#00f' };
          const cel = vector.celShape({ base, fill: '#f00', children: [child] });
          const doc = { viewBox: [64, 64], layers: [cel] };
          const baked = vector.bakeVectorDoc({ createOffscreenCanvas }, doc, { scale });
          try {
            const image = new Image();
            image.src = 'data:image/svg+xml;charset=utf-8,' +
              encodeURIComponent(vector.compileVectorDocToSvg(doc, { scale }));
            await image.decode();
            const svg = createOffscreenCanvas(baked.width, baked.height);
            svg.getContext('2d').drawImage(image, 0, 0);
            // Child, both erroneous rotations, then two points that distinguish the base axes.
            const read = (canvas) => [[44, 32], [32, 44], [32, 20], [54, 32], [32, 54]].map(([x, y]) =>
              Array.from(canvas.getContext('2d').getImageData(x * scale, y * scale, 1, 1).data));
            rows.push({ scale, turns, canvas: read(baked.canvas), svg: read(svg) });
          } finally {
            baked.dispose();
          }
        }
      }
      return rows;
    });
    const red = [255, 0, 0, 255];
    const blue = [0, 0, 255, 255];
    const clear = [0, 0, 0, 0];
    for (const { scale, turns, canvas, svg } of samples) {
      const expected = [blue, red, red, turns ? clear : red, turns ? red : clear];
      assert.deepEqual(canvas, expected, `Canvas cel at ${scale}x, ${turns} quarter turns`);
      assert.deepEqual(svg, expected, `SVG cel at ${scale}x, ${turns} quarter turns`);
    }
    const coverage = await page.evaluate(async () => {
      const createOffscreenCanvas = (width, height) =>
        Object.assign(document.createElement('canvas'), { width, height });
      const shape = { type: 'ellipse', cx: 32, cy: 32, rx: 28, ry: 7, rotation: Math.PI / 2 };
      const tone = vector.screentoneRegion({ shape, spacing: 6, dotRadius: 2, angle: 0, color: '#000' });
      const arc = { type: 'path', d: 'M44 32 A1e-7 1e-7 0 0 1 60 32 Z', fill: '#000' };
      const doc = { viewBox: [64, 64], layers: [tone, arc] };
      const result = [];
      for (const scale of [1, 2]) {
        const baked = vector.bakeVectorDoc({ createOffscreenCanvas }, doc, { scale });
        try {
          const image = new Image();
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(vector.compileVectorDocToSvg(doc, { scale }));
          await image.decode();
          const svg = createOffscreenCanvas(baked.width, baked.height);
          svg.getContext('2d').drawImage(image, 0, 0);
          for (const canvas of [baked.canvas, svg]) {
            const ctx = canvas.getContext('2d');
            result.push([[32, 8], [32, 32], [32, 56], [20, 32], [52, 28], [52, 36]].map(([x, y]) =>
              ctx.getImageData(x * scale, y * scale, 1, 1).data[3]));
          }
        } finally {
          baked.dispose();
        }
      }
      return result;
    });
    for (const pixels of coverage) assert.deepEqual(pixels, [255, 255, 255, 0, 255, 0]);
    console.log('PASS rotated screentone and tiny-radius arc pixels on Canvas and SVG at 1x and 2x');
    console.log('PASS rotated cel base with stationary child, Canvas and SVG at 1x and 2x');
  } finally {
    await page.close();
    await bundle.close();
  }
}
