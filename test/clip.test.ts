import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeGif, LONGEST_TITLE, makeScene, wrapTitle } from '../demo/clip.ts';

/** Reads back what encodeGif writes: one global table, full frames. */
function decode(g: Uint8Array) {
  const w = g[6]! | (g[7]! << 8), frames: number[][] = [];
  let at = 13 + 768;
  for (;;) {
    if (g[at] === 0x3b) return { w, h: g[8]! | (g[9]! << 8), frames };
    if (g[at] === 0x21) { at += 2; while (g[at]) at += g[at]! + 1; at++; continue; }
    assert.equal(g[at], 0x2c);
    at += 11;
    const bytes: number[] = [];
    while (g[at]) { bytes.push(...g.subarray(at + 1, at + 1 + g[at]!)); at += g[at]! + 1; }
    at++;
    let table: number[][] = [], size = 9, bit = 0, last: number[] | undefined;
    const pixels: number[] = [], reset = () => { table = Array.from({ length: 258 }, (_, i) => [i]); size = 9; last = undefined; };
    for (;;) {
      let code = 0;
      for (let i = 0; i < size; i++, bit++) code |= ((bytes[bit >> 3]! >> (bit & 7)) & 1) << i;
      if (code === 256) { reset(); continue; }
      if (code === 257) break;
      const run: number[] = table[code] ?? [...last!, last![0]!];
      if (last && table.length < 4096) table.push([...last, run[0]!]);
      for (const p of run) pixels.push(p);
      last = run;
      if (table.length === 1 << size && size < 12) size++;
    }
    frames.push(pixels.flatMap((p) => [...g.subarray(13 + p * 3, 16 + p * 3)]));
  }
}

test('a title of the longest length keeps every letter within three lines', () => {
  const wide = (s: string) => [...s].reduce((n, c) => n + (c < '\x7f' ? 8 : 16), 0);
  for (const text of ['あ'.repeat(LONGEST_TITLE), 'a'.repeat(LONGEST_TITLE), `${'あ'.repeat(14)} ${'い'.repeat(15)} ${'う'.repeat(14)}`, 'My cat Momo washes her face every morning ok']) {
    const lines = wrapTitle(text, 250, wide);
    assert.ok(lines.length <= 3 && lines.every((l) => wide(l) <= 250), lines.join('|'));
    assert.equal(lines.join('').replaceAll(' ', ''), text.replaceAll(' ', ''));
  }
  assert.deepEqual(wrapTitle('My cat Momo washes her face every morning', 250, wide), ['My cat Momo washes her face', 'every morning']);
});

test('text laid over the GIF covers only where it has dots', () => {
  const scene = makeScene({ coat: 'black', motion: 'run' }), { width: w, height: h } = scene, over = { width: 2, height: 2, data: new Uint8ClampedArray(16) };
  over.data.set([1, 2, 3, 255], 4); // the top right quarter
  const read = decode(encodeGif(scene, over)).frames[0]!, at = (x: number, y: number) => read.slice((y * w + x) * 3, (y * w + x) * 3 + 3);
  assert.deepEqual(at(w - 1, 0), [1, 2, 3]);
  assert.deepEqual(at(0, 0), [245, 188, 178]);
  assert.deepEqual(at(w - 1, h - 1), [184, 80, 90]);
});

test('the GIF from the gallery shows every dot of every frame, within its edges', () => {
  for (const cat of [{ coat: 'calico', fur: 'long', motion: 'run' }, { coat: 'kiji', motion: 'hiss', width: 24 }] as const) {
    const scene = makeScene(cat), { box, scale: s, left, top } = scene, { w, h, frames } = decode(encodeGif(scene));
    assert.deepEqual([w, h, frames.length], [scene.width, scene.height, scene.frames.length]);
    assert.ok(left >= 0 && top >= 0 && left + box.w * s <= w && top + box.h * s <= h && h <= w);
    scene.frames.forEach((f, n) => {
      for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
        const i = (y * f.width + x) * 4;
        if (!f.data[i + 3]) continue;
        for (const near of [0, s - 1]) {
          const o = ((top + (y - box.y) * s + near) * w + left + (x - box.x) * s + near) * 3;
          assert.ok([0, 1, 2].every((c) => frames[n]![o + c] === f.data[i + c]), `frame ${n}, dot ${x},${y}`);
        }
      }
    });
  }
});
