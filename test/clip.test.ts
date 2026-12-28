import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipFrames, encodeGif, LONGEST_TITLE, wrapTitle } from '../demo/clip.ts';

/** Reads back what encodeGif writes: one global table, full frames. */
function decode(g: Uint8Array) {
  const w = g[6]! | (g[7]! << 8), frames: number[][] = [];
  let at = 13 + 768;
  for (;;) {
    if (g[at] === 0x3b) return { w, frames };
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

test('text laid over the GIF covers the cat only where it has dots', () => {
  const frames = clipFrames({ coat: 'black', motion: 'run' }), side = frames[0]!.width, over = { width: 2, height: 2, data: new Uint8ClampedArray(16) };
  over.data.set([1, 2, 3, 255], 4); // the top right quarter
  const read = decode(encodeGif(frames, 1, over)).frames[0]!, at = (x: number, y: number) => read.slice((y * side + x) * 3, (y * side + x) * 3 + 3);
  assert.deepEqual(at(side - 1, 0), [1, 2, 3]);
  assert.deepEqual(at(0, 0), [...frames[0]!.data.subarray(0, 3)]);
  assert.deepEqual(at(side - 1, side - 1), [...frames[0]!.data.subarray(-4, -1)]);
});

test('the GIF from the gallery holds exactly the frames that were drawn', () => {
  const frames = clipFrames({ coat: 'calico', fur: 'long', motion: 'run' }), scale = 2, { w, frames: read } = decode(encodeGif(frames, scale));
  assert.equal(w, frames[0]!.width * scale);
  assert.equal(read.length, frames.length);
  frames.forEach((f, n) => {
    const want: number[] = [];
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = ((y >> 1) * f.width + (x >> 1)) * 4; want.push(f.data[i]!, f.data[i + 1]!, f.data[i + 2]!); }
    assert.ok(Buffer.from(read[n]!).equals(Buffer.from(want)), `frame ${n}`);
  });
});
