import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { COATS, AutoCat, CatPlayer, decodeCat, encodeCat, parseCat, randomCat, rollCat, FURS, HEIGHT, MOTIONS, SIT, WIDTH, defineCoat, defineMotion, drawCat, renderFrame, resolveLook, type CatView, type CoatId, type FurId, type Frame, type MotionId, type Pose } from '../src/index.ts';
import { paint } from '../src/core/coat.ts';
import { encodePng, renderMotion, spriteSheet, toAnsi, upscale } from '../src/node/index.ts';

const motions = [...MOTIONS.keys()] as MotionId[], coats = [...COATS.keys()] as CoatId[], furs = Object.keys(FURS) as FurId[];
const alpha = (f: Frame, x: number, y: number) => f.data[(y * f.width + x) * 4 + 3];

for (const motion of motions) test(`${motion}: stays inside the canvas at every fur length`, () => {
  const bodies = [{}, { tail: 'kinked' }, { tail: 'bob', ears: 'folded' }, { age: 'kitten', tail: 'kinked' }, { age: 'kitten', tail: 'short' }] as const;
  for (const body of bodies) for (const fur of furs) for (let i = 0; i < 24; i++) {
    const f = drawCat({ motion, fur, p: i / 24, effects: false, ...body });
    const clipped: string[] = [];
    for (let x = 0; x < WIDTH; x++) for (const y of [0, HEIGHT - 1]) if (alpha(f, x, y)) clipped.push(`${x},${y}`);
    for (let y = 0; y < HEIGHT; y++) for (const x of [0, WIDTH - 1]) if (alpha(f, x, y)) clipped.push(`${x},${y}`);
    assert.deepEqual(clipped, [], `${JSON.stringify(body)} ${fur} p=${i}/24`);
  }
});

test('every motion loops without a jump and yields finite numbers', () => {
  for (const [id, m] of MOTIONS) {
    const a = m.pose(0), b = m.pose(0.99999);
    for (const key of Object.keys(a) as (keyof Pose)[]) {
      const x = a[key], y = b[key];
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      assert.ok(Number.isFinite(x), `${id}.${key}`);
      assert.ok(Math.abs(x - y) < 0.05, `${id}.${key}: ${y} -> ${x}`);
    }
  }
});

test('motions really move, and coats really differ', () => {
  for (const motion of motions) {
    const { frames } = renderMotion({ motion, effects: false });
    assert.ok(new Set(frames.map((f) => Buffer.from(f.data).toString('base64'))).size > 3, motion);
  }
  assert.equal(new Set(coats.map((coat) => Buffer.from(drawCat({ coat }).data).toString('base64'))).size, coats.length);
});

test('frames are deterministic; seed changes patches but not a solid coat', () => {
  assert.deepEqual(drawCat({ coat: 'calico', seed: 5 }), drawCat({ coat: 'calico', seed: 5 }));
  assert.notDeepEqual(drawCat({ coat: 'calico', seed: 5 }).data, drawCat({ coat: 'calico', seed: 6 }).data);
  assert.deepEqual(drawCat({ coat: 'black', seed: 5 }), drawCat({ coat: 'black', seed: 6 }));
});

test('flip mirrors the cat', () => {
  const a = drawCat({ effects: false }), b = drawCat({ effects: false, flip: true });
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) assert.equal(alpha(a, x, y), alpha(b, WIDTH - 1 - x, y));
});

test('player blends from the pose on screen, even when interrupted mid-blend', () => {
  const p = new CatPlayer('sit');
  p.sample(0);
  for (const [t, m] of [[1000, 'walk'], [1100, 'hiss'], [1150, 'sleep']] as const) {
    const before = p.sample(t);
    p.play(m, t);
    const after = p.sample(t);
    assert.ok(Math.abs(before.hipY - after.hipY) < 1e-9 && Math.abs(before.headX - after.headX) < 1e-9, m);
  }
});

test('a one-shot ends once and moves on to `next`', () => {
  let ended = 0;
  const p = new CatPlayer('sit');
  p.play('hiss', 0, { loop: false, onEnd: () => ended++ });
  p.sample(2100); assert.equal(ended, 0);
  p.sample(2300); p.sample(2400);
  assert.equal(ended, 1); assert.equal(p.motion.id, 'threaten');
});

test('onEnd may start another motion', () => {
  const p = new CatPlayer('sit');
  p.play('yawn', 0, { loop: false, onEnd: () => p.play('run', 4000) });
  p.sample(4000);
  assert.equal(p.motion.id, 'run');
});

test('custom coats and motions plug in without registration', () => {
  const coat = defineCoat({ id: 'sock', label: { ja: '', en: '' }, palette: { base: '#888', sock: '#00ff00' }, eyes: '#fff', layers: [(s) => (s.part === 'leg' && s.u > 0.7 ? 'sock' : undefined)] });
  const motion = defineMotion({ id: 'nod', label: { ja: '', en: '' }, duration: 500, pose: (p) => ({ ...SIT, headY: SIT.headY + Math.sin(p * 6.283) }) });
  const f = drawCat({ coat, motion });
  let green = 0;
  for (let i = 0; i < f.data.length; i += 4) if (f.data[i] === 0 && f.data[i + 1] === 255) green++;
  assert.ok(green > 5);
});

test('bad names fail loudly and list what exists', () => {
  assert.throws(() => drawCat({ coat: 'dog' as CoatId }), /unknown coat "dog".*calico/);
  assert.throws(() => drawCat({ motion: 'bark' as MotionId }), /unknown motion/);
});

test('a code reproduces the cat exactly', () => {
  const settings = { coat: 'buchi', fur: 'long', motion: 'hiss', auto: true, seed: 48879, tail: 'kinked', ears: 'folded', age: 'kitten', flip: true, effects: false, speed: 1.25, width: 48, eyes: '#12ab9f', outline: '#010203' } as const;
  assert.deepEqual(decodeCat(encodeCat(settings)), settings);
  assert.deepEqual(drawCat({ ...decodeCat(encodeCat(settings)), p: 0.4 }), drawCat({ ...settings, p: 0.4 }));
  assert.equal(decodeCat(encodeCat({ outline: null })).outline, null);
  for (const coat of coats) for (const motion of motions) for (const fur of furs) {
    const d = decodeCat(encodeCat({ coat, motion, fur }));
    assert.deepEqual([d.coat, d.motion, d.fur], [coat, motion, fur]);
  }
});

test('odd eyes and the sakura ear stay on the same side of the cat when flipped', () => {
  const eyes = { left: '#0000ff', right: '#ff0000' };
  for (const width of [72, 48, 32]) for (const flip of [false, true]) {
    const f = drawCat({ coat: 'white', eyes, flip, width, effects: false }), xs = { blue: [] as number[], red: [] as number[] };
    for (let i = 0; i < f.data.length; i += 4) {
      const [r, , b] = f.data.subarray(i, i + 3) as unknown as number[];
      if (b! > 180 && r! < 20) xs.blue.push((i / 4) % f.width);
      if (r! > 180 && b! < 20) xs.red.push((i / 4) % f.width);
    }
    assert.ok(xs.blue.length && xs.red.length, `both eyes visible at ${width}`);
    // the cat looks at us, so its left eye is on our right
    assert.ok(Math.min(...xs.blue) > Math.max(...xs.red), `width ${width} flip ${flip}`);
  }
  const plain = drawCat({}), left = drawCat({ sakuraEar: 'left' }), right = drawCat({ sakuraEar: 'right' });
  assert.notDeepEqual(left.data, plain.data);
  const count = (f: Frame) => f.data.filter((v, i) => i % 4 === 3 && v).length;
  for (const motion of ['sit', 'stand', 'hiss'] as const) for (const side of ['left', 'right'] as const) {
    assert.ok(count(drawCat({ motion, sakuraEar: side, effects: false })) < count(drawCat({ motion, effects: false })), `cutting the ear must shrink it: ${motion} ${side}`);
  } assert.notDeepEqual(left.data, right.data);
  for (const c of [{ eyes }, { eyes, outline: '#123456', sakuraEar: 'left' }, { sakuraEar: 'right' }] as const) {
    const d = decodeCat(encodeCat(c));
    assert.deepEqual({ ...c, ...d }, d);
    assert.deepEqual(drawCat({ ...d, coat: 'white' }), drawCat({ ...c, coat: 'white' }));
  }
});

test('codes saved by earlier releases keep their meaning', () => {
  const adult = { auto: false, tail: 'long', ears: 'upright', age: 'adult' };
  // never edit these strings: if this fails, someone reordered an append-only table
  assert.deepEqual(decodeCat('10d009000100204825'), { coat: 'calico', fur: 'short', motion: 'yanno-step', seed: 1, speed: 1, width: 72, flip: false, effects: true, ...adult });
  assert.deepEqual(decodeCat('11120dffff090818ff8800cc'), { coat: 'buchi', fur: 'long', motion: 'sleep', seed: 65535, speed: 0.25, width: 24, flip: true, effects: true, eyes: '#ff8800', ...adult });
  assert.deepEqual(decodeCat('20f10512342a40204825'), { coat: 'tortie', fur: 'medium', motion: 'groom', seed: 4660, tail: 'bob', ears: 'folded', age: 'kitten', sakuraEar: 'left', auto: false, speed: 1, width: 72, flip: false, effects: true });
});

test('all-f parts of a code are random, and only those', () => {
  const parts = { coat: 'random', fur: 'random', motion: 'random', seed: 'random', tail: 'random', ears: 'random', age: 'random', eyes: 'random', sakuraEar: 'random' } as const;
  for (const key of Object.keys(parts) as (keyof typeof parts)[]) {
    const code = encodeCat({ coat: 'calico', seed: 7, [key]: 'random' }), parsed = parseCat(code);
    assert.equal(parsed[key], 'random', key);
    assert.equal(Object.values(parsed).filter((v) => v === 'random').length, 1, key);
    const seen = new Set(Array.from({ length: 80 }, () => JSON.stringify(decodeCat(code)[key])));
    assert.ok(seen.size > 1 && !seen.has('"random"'), `${key} varies`);
    if (key !== 'coat') assert.equal(decodeCat(code).coat, 'calico');
    if (key !== 'seed') assert.equal(decodeCat(code).seed, 7);
  }
  const all = 'f'.repeat(20), cats = Array.from({ length: 300 }, () => decodeCat(all));
  assert.equal(new Set(cats.map((c) => c.coat)).size, coats.length);
  assert.equal(new Set(cats.map((c) => c.motion)).size, motions.length);
  assert.deepEqual([...new Set(cats.map((c) => c.flip))].sort(), [false, true]);
  // each one can be drawn, and saved as a fixed code that brings the same cat back
  for (const c of cats.slice(0, 40)) assert.deepEqual(drawCat(decodeCat(encodeCat(c))), drawCat(c));
  // hand-edited: calico, everything else random, check skipped
  assert.equal(decodeCat('20dfffffffffffffffff').coat, 'calico');
});

test('changing one part does not re-roll the others', () => {
  const fixed = () => { let i = 0; return () => (i++ * 0.37) % 1; };
  const a = rollCat({ coat: 'random', seed: 'random', eyes: 'random' }, fixed()), b = rollCat({ coat: 'random', seed: 'random', eyes: 'random', motion: 'run' }, fixed());
  assert.deepEqual({ ...a, motion: 'run' }, b);
});

test('every single-digit typo in a code is caught', () => {
  const code = encodeCat({ coat: 'calico', seed: 1234 });
  for (let i = 0; i < code.length; i++) for (const c of '0123456789abcdef') {
    if (c !== code[i]) assert.throws(() => decodeCat(code.slice(0, i) + c + code.slice(i + 1)), /bad cat code/);
  }
  assert.throws(() => decodeCat(code.slice(1)));
  assert.throws(() => encodeCat({ seed: 70000 }), /seed/);
  assert.throws(() => encodeCat({ coat: { ...COATS.get('kiji')! } }), /built-in/);
});

test('each body type changes the drawing, and a kitten is smaller', () => {
  const plain = drawCat({ motion: 'stand' });
  for (const o of [{ tail: 'short' }, { tail: 'bob' }, { tail: 'kinked' }, { ears: 'folded' }, { age: 'kitten' }] as const) assert.notDeepEqual(drawCat({ motion: 'stand', ...o }).data, plain.data, JSON.stringify(o));
  const area = (f: Frame) => f.data.filter((v, i) => i % 4 === 3 && v).length;
  assert.ok(area(drawCat({ motion: 'stand', age: 'kitten' })) < area(plain) * 0.75);
});

test('an auto cat visits every motion, smoothly, in frame, and repeatably', () => {
  const run = (seed: number, ms: number) => {
    const player = new CatPlayer('sit'), auto = new AutoCat(player, seed), log: string[] = [];
    let last = player.sample(0);
    for (let t = 0; t < ms; t += 20) {
      const changed = auto.update(t);
      if (changed) log.push(changed.id);
      const pose = player.sample(t);
      // 20 ms steps: nothing in the torso may teleport
      for (const k of ['hipX', 'hipY', 'chestX', 'chestY', 'headX', 'headY'] as const) assert.ok(Math.abs(pose[k] - last[k]) < 1.6, `${k} jumped ${last[k]} -> ${pose[k]} around ${log.at(-1)} at ${t}`);
      last = pose;
    }
    return log;
  };
  const log = run(3, 1_800_000);
  assert.deepEqual([...new Set(log)].sort(), [...motions].sort());
  assert.deepEqual(run(3, 60_000), log.slice(0, run(3, 60_000).length));
  const visited = ['sit', ...log];
  for (let i = 4; i < visited.length; i++) assert.equal(new Set(visited.slice(i - 4, i + 1)).size, 5, `repeat within ${visited.slice(i - 4, i + 1)}`);
  assert.notDeepEqual(run(4, 120_000).slice(0, 8), log.slice(0, 8));
});

test('transitions between any two motions stay inside the canvas', () => {
  const look = resolveLook({ fur: 'long' });
  for (const a of motions) for (const b of motions) {
    const p = new CatPlayer(a);
    p.play(b, 500);
    for (const t of [650, 750, 850, 950, 1100]) {
      const f = renderFrame(p.sample(t), look, { effects: false });
      for (let y = 0; y < HEIGHT; y++) assert.ok(!alpha(f, 0, y) && !alpha(f, WIDTH - 1, y), `${a} -> ${b} at ${t}`);
      for (let x = 0; x < WIDTH; x++) assert.ok(!alpha(f, x, 0) && !alpha(f, x, HEIGHT - 1), `${a} -> ${b} at ${t}`);
    }
  }
});

test('random cats are always valid and encodable', () => {
  for (let i = 0; i < 200; i++) { const c = randomCat(); const d = decodeCat(encodeCat(c)); assert.deepEqual({ ...d, ...c }, d); }
});

test('small widths draw a whole cat with a face, and out-of-range widths are refused', () => {
  for (const width of [24, 32, 36, 48, 60]) for (const motion of motions) {
    const f = drawCat({ width, motion, effects: false });
    assert.deepEqual([f.width, f.data.length], [width, width * f.height * 4]);
    assert.ok(f.data.some((v) => v));
  }
  assert.throws(() => drawCat({ width: 20 }), /24 to 72/);
  assert.throws(() => drawCat({ width: 40.5 }), /24 to 72/);
});

test('PNG pixels survive the round trip', () => {
  const f = drawCat({ coat: 'calico' }), png = encodePng(f);
  const at = png.indexOf('IDAT'), raw = inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)));
  const row = f.width * 4;
  for (let y = 0; y < f.height; y++) assert.deepEqual(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)), Buffer.from(f.data.subarray(y * row, (y + 1) * row)));
});

test('sheet, upscale and ANSI sizes', () => {
  const f = drawCat();
  const s = spriteSheet([f, f, f], 2);
  assert.deepEqual([s.width, s.height], [WIDTH * 2, HEIGHT * 2]);
  assert.equal(upscale(f, 3).width, WIDTH * 3);
  assert.equal(toAnsi(f).split('\n').length, HEIGHT / 2);
});

test('every motion is finite at p=1 and one-shot yanno-step transitions cleanly', () => {
  for (const [id, m] of MOTIONS) {
    const a = m.pose(0), b = m.pose(1);
    for (const key of Object.keys(a) as (keyof Pose)[]) {
      const x = a[key], y = b[key];
      if (typeof x !== 'number' || typeof y !== 'number') continue;
      assert.ok(Number.isFinite(y), `${id}.${key} at p=1`);
      assert.ok(Math.abs(x - y) < 0.05, `${id}.${key}: p=1 ${y} != p=0 ${x}`);
    }
  }
  const p = new CatPlayer('sit');
  p.play('yanno-step', 0, { loop: false });
  const atEnd = p.sample(1900);
  assert.ok(Number.isFinite(atEnd.x), 'yanno-step end pose.x must be finite');
  const mid = p.sample(2050);
  const f = renderFrame(mid, resolveLook({}), { effects: false });
  let opaque = 0;
  for (let i = 3; i < f.data.length; i += 4) if (f.data[i]) opaque++;
  assert.ok(opaque > 100 && opaque < WIDTH * HEIGHT * 0.5, `expected normal cat pixel count, got ${opaque}`);
});

test('parseCat rejects invalid flag combinations and v1 wildcards; all-f round-trips through encodeCat', () => {
  // ODD_EYES (0x20) without EYES (0x08)
  assert.throws(() => parseCat('206000000100202048123456ff'), /invalid flags/);
  // OUTLINE (0x10) + NO_OUTLINE (0x04)
  assert.throws(() => parseCat('206000000100142048123456ff'), /invalid flags/);
  // Version 1 must not interpret flags=ff or both sakura bits as wildcards
  assert.throws(() => parseCat('10d0090001ff2048ff'), /bad cat code/);
  assert.throws(() => parseCat('10d0090001c02048ff'), /invalid flags/);
  // All-f code round-trips via parseCat -> encodeCat -> parseCat
  const parsed = parseCat('f'.repeat(20));
  const reencoded = encodeCat(parsed);
  assert.deepEqual(parseCat(reencoded), parsed);
  // Flip random alone still fails loudly
  assert.throws(() => encodeCat({ flip: 'random' }), /flags are ff/);
  // Non-string coat fails with nyanpix error, not TypeError
  assert.throws(() => encodeCat({ coat: 123 as unknown as CoatId }), /nyanpix: only built-in/);
});

test('AutoCat schedules from switch time without per-frame drift and handles unknown custom next', () => {
  const player = new CatPlayer('sit'), auto = new AutoCat(player, 1);
  let prevSwitch: { t: number; duration: number } | undefined;
  let checked = 0;
  for (let t = 0; t <= 40_000; t += 83) {
    const ch = auto.update(t);
    if (ch) {
      if (prevSwitch) {
        const elapsed = t - prevSwitch.t;
        const remainder = elapsed % prevSwitch.duration;
        // elapsed should exceed an exact multiple by strictly less than one frame step (83ms)
        assert.ok(remainder < 83, `drifted by ${remainder}ms (step 83ms)`);
        checked++;
      }
      prevSwitch = { t, duration: ch.duration };
    }
  }
  assert.ok(checked >= 3);

  const custom = defineMotion({ id: 'custom-test', label: { ja: '', en: '' }, duration: 500, next: 'missing-id', pose: () => SIT });
  const p2 = new CatPlayer(custom), a2 = new AutoCat(p2, 2);
  a2.update(0);
  const next = a2.update(600);
  assert.ok(next && MOTIONS.has(next.id), 'should fall back to a valid built-in motion');
});

test('describe omits empty custom labels cleanly', async () => {
  const { describe } = await import('../src/dom/mount.ts');
  const coat = defineCoat({ id: 'plain', label: { ja: '', en: '' }, palette: { base: '#888' }, eyes: '#fff', layers: [] });
  const motion = defineMotion({ id: 'still', label: { ja: '', en: '' }, duration: 500, pose: () => SIT });
  assert.equal(describe({ coat, motion }).label, 'Cat');
  assert.equal(describe({ coat, motion: 'sit' }).label, 'Cat: Sit');
  assert.equal(describe({ coat: 'calico', motion }).label, 'Calico cat');
});

test('mountCat keeps rAF advancing across frequent update() calls and clamps negative delta', async () => {
  const { mountCat } = await import('../src/dom/mount.ts');
  const origRaf = globalThis.requestAnimationFrame, origCaf = globalThis.cancelAnimationFrame;
  const origImageData = globalThis.ImageData, origPerf = globalThis.performance;
  let nextId = 1, now = 1000, draws = 0;
  const scheduled = new Map<number, (t: number) => void>();
  globalThis.requestAnimationFrame = ((cb: (t: number) => void) => { const id = nextId++; scheduled.set(id, cb); return id; }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = ((id: number) => { scheduled.delete(id); }) as typeof cancelAnimationFrame;
  globalThis.ImageData = class { data: Uint8ClampedArray; width: number; height: number; constructor(d: Uint8ClampedArray, w: number, h: number) { this.data = d; this.width = w; this.height = h; } } as unknown as typeof ImageData;
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ putImageData: () => { draws++; } }),
  } as unknown as HTMLCanvasElement;
  try {
    const mounted = mountCat(canvas, { coat: 'kiji', motion: 'walk', fps: 12 });
    const initialDraws = draws;
    // Simulate parent re-rendering every 16ms while rAF runs at 60Hz
    for (let i = 0; i < 10; i++) {
      now += 16;
      mounted.update({ coat: 'kiji', motion: 'walk', fps: 12 });
      const entries = [...scheduled.entries()];
      scheduled.clear();
      // Pass a slightly earlier timestamp on first frame to test negative delta clamp
      for (const [, cb] of entries) cb(i === 0 ? now - 5 : now);
    }
    assert.ok(draws > initialDraws + 10, `expected animation frames in addition to updates, got ${draws - initialDraws}`);
    mounted.destroy();
    assert.equal(scheduled.size, 0);
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCaf;
    globalThis.ImageData = origImageData;
    void origPerf;
  }
});

test('upscale and spriteSheet honor byteOffset, and encodePng/spriteSheet validate inputs', () => {
  const f = drawCat({ width: 24, effects: false });
  const padded = new ArrayBuffer(f.data.byteLength + 16);
  const view = new Uint8ClampedArray(padded, 8, f.data.byteLength);
  view.set(f.data);
  const sub: Frame = { width: f.width, height: f.height, data: view };
  assert.deepEqual(upscale(sub, 2).data, upscale(f, 2).data);
  assert.deepEqual(spriteSheet([sub, sub], 2).data, spriteSheet([f, f], 2).data);

  assert.throws(() => encodePng([]), /at least one frame/);
  assert.throws(() => encodePng(f, 0), /fps/);
  assert.throws(() => encodePng([f, drawCat({ width: 32 })]), /same size/);
  assert.throws(() => spriteSheet([]), /at least one frame/);
  assert.throws(() => spriteSheet([f], 0), /columns/);
  assert.throws(() => spriteSheet([f, drawCat({ width: 32 })]), /same size/);
});

test('renderFrame edge bounds and keyframes duplicate timestamps do not produce NaN', async () => {
  const { keyframes } = await import('../src/index.ts');
  const kPose = keyframes(SIT, [{ at: 0, pose: { x: 1 } }, { at: 0, pose: { x: 2 } }, { at: 1, pose: { x: 3 } }], -0.1);
  assert.ok(Number.isFinite(kPose.x));
  // Head pushed to left edge should not throw or wrap scanlines
  const edge = renderFrame({ ...SIT, x: -40 }, resolveLook({ coat: 'kiji' }), { effects: false });
  assert.equal(edge.data.length, WIDTH * HEIGHT * 4);
});

test('NyanPixElement handles whitespace-only eyes, invalid numeric attrs, and empty aria-label', async () => {
  const { NyanPixElement } = await import('../src/element.ts');
  const attrs = new Map<string, string>();
  const canvasAttrs = new Map<string, string>();
  const canvas = {
    width: 0, height: 0, style: { cssText: '' },
    getContext: () => null,
    setAttribute: (k: string, v: string) => canvasAttrs.set(k, v),
    removeAttribute: (k: string) => canvasAttrs.delete(k),
  };
  const origDoc = globalThis.document, origRaf = globalThis.requestAnimationFrame, origCaf = globalThis.cancelAnimationFrame;
  globalThis.document = { createElement: (tag: string) => (tag === 'canvas' ? canvas : { textContent: '' }) } as unknown as Document;
  globalThis.requestAnimationFrame = (() => 1) as unknown as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = (() => {}) as unknown as typeof cancelAnimationFrame;
  try {
    const el = new NyanPixElement() as unknown as {
      attachShadow: () => { append: () => void };
      getAttribute: (n: string) => string | null;
      hasAttribute: (n: string) => boolean;
      connectedCallback: () => void;
      disconnectedCallback: () => void;
      dispatchEvent: (e: Event) => void;
    };
    const events: string[] = [];
    el.dispatchEvent = (e) => events.push(e.type);
    el.attachShadow = () => ({ append: () => {} });
    el.getAttribute = (n: string) => attrs.get(n) ?? null;
    el.hasAttribute = (n: string) => attrs.has(n);
    attrs.set('coat', 'kiji');
    attrs.set('eyes', '   ');
    attrs.set('speed', 'abc');
    attrs.set('scale', 'abc');
    attrs.set('aria-label', '');
    el.connectedCallback();
    assert.deepEqual(events, ['error']); // this canvas has no context
    assert.ok(!canvas.style.cssText.includes('NaN'), `style had NaN: ${canvas.style.cssText}`);
    assert.equal(canvasAttrs.get('aria-hidden'), 'true');
    assert.equal(canvasAttrs.get('role'), undefined);
    el.disconnectedCallback();
  } finally {
    globalThis.document = origDoc;
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCaf;
  }
});

test('the spoken name says "cat" once', async () => {
  const { describe } = await import('../src/dom/mount.ts');
  assert.equal(describe({ coat: 'buchi', motion: 'knead' }).label, 'Cow cat: Make biscuits');
  assert.equal(describe({ coat: 'calico', motion: 'sit' }).label, 'Calico cat: Sit');
  assert.equal(describe({ code: 'f'.repeat(20) }).label, 'Cat');
});

test('white coats keep a white belly, and some cats wear socks that do not match', () => {
  const at = (coat: string, part: 'body' | 'leg', u: number, v: number, index: number, seed: number) => {
    const c = COATS.get(coat)!;
    return ['white', ...(coat === 'buchi' ? ['base'] : [])].includes(paint(c, { part, u, v, index, seed }));
  };
  for (const coat of ['buchi', 'tuxedo', 'kiji-white', 'saba-white', 'red-white', 'blue-white', 'cream-white', 'calico', 'dilute-calico'])
    for (let seed = 1; seed <= 60; seed++) for (let u = 0; u <= 1; u += 0.1) assert.ok(at(coat, 'body', u, 0.6, 0, seed), `${coat} seed ${seed} u ${u}`);
  // how far down each leg the colour reaches, 0..10
  const reach = (seed: number) => [0, 1, 2, 3].map((leg) => Array.from({ length: 11 }, (_, i) => i).filter((i) => !at('tuxedo', 'leg', i / 10, 0, leg, seed)).length);
  const cats = Array.from({ length: 60 }, (_, i) => reach(i + 1));
  const mismatched = cats.filter((c) => Math.max(...c) - Math.min(...c) >= 3).length;
  assert.ok(mismatched > 10 && mismatched < 50, `${mismatched} of 60 cats have odd socks`);
});

test('a roaming cat covers the strip, stays inside, turns without a jump and keeps its feet planted', async () => {
  const { Roamer } = await import('../src/index.ts');
  const span = 300, player = new CatPlayer('sit'), auto = new AutoCat(player, 5, { span, exclude: ['hiss', 'threaten'] }), roamer = new Roamer(player, span, { seed: 5 });
  const step = 20, seen = new Set<string>();
  let last = roamer.sample(0), low = span, high = 0, moving = 0, turns = 0;
  for (let t = step; t < 900_000; t += step) {
    auto.update(t);
    const at = roamer.sample(t), id = player.motion.id;
    seen.add(id);
    assert.ok(at.x >= 0 && at.x <= span, `x ${at.x}`);
    assert.ok(Math.abs(at.x - last.x) < 4, `moved ${at.x - last.x} in ${step} ms during ${id}`);
    // where the cat's middle is on the strip, whichever way it faces
    const chest = (p: typeof at) => p.x + (p.flip ? WIDTH - p.pose.chestX - p.pose.x : p.pose.chestX + p.pose.x);
    assert.ok(Math.abs(chest(at) - chest(last)) < 5, `chest jumped ${chest(at) - chest(last)} during ${id} at ${t}`);
    if (at.flip !== last.flip) { turns++; assert.ok(Math.abs(at.pose.chestX - WIDTH / 2) < 1.5, 'mirrored while seen from the side'); }
    if (at.x !== last.x) moving++;
    low = Math.min(low, at.x); high = Math.max(high, at.x); last = at;
  }
  assert.ok(low < 10 && high > span - 10, `covered ${low}..${high}`);
  assert.ok(turns > 20, `${turns} turns`);
  assert.ok(moving / (900_000 / step) > 0.2, `moving ${moving / (900_000 / step)} of the time`);
  assert.ok(!seen.has('hiss') && !seen.has('threaten') && seen.size === MOTIONS.size - 2);

  // walking in the open: a foot on the ground stays put on the strip
  const walker = new CatPlayer('walk'), out = new Roamer(walker, 10_000, { seed: 1 });
  let before: number | undefined, worst = 0;
  for (let t = 0; t < 9000; t += 10) {
    const { pose, x, flip } = out.sample(t);
    if (Math.abs(pose.chestX - 41) > 0.01) { before = undefined; continue; } // turning
    const foot = pose.fnY === 0 ? (flip ? x + WIDTH - pose.fnX : x + pose.fnX) : undefined;
    if (foot !== undefined && before !== undefined) worst = Math.max(worst, Math.abs(foot - before));
    before = foot;
  }
  assert.ok(worst < 0.05, `foot slid ${worst} per 10 ms`);
});

test('excluded motions are never chosen, however few are left', () => {
  const play = (allowed: string[], ms = 120_000) => {
    const exclude = [...MOTIONS.keys()].filter((id) => !allowed.includes(id)), player = new CatPlayer(allowed[0] as MotionId), auto = new AutoCat(player, 1, { exclude }), log = new Set<string>();
    for (let t = 0; t < ms; t += 50) { auto.update(t); log.add(player.motion.id); }
    return [...log].sort();
  };
  assert.deepEqual(play(['sleep']), ['sleep']);
  assert.deepEqual(play(['groom', 'sit']), ['groom', 'sit']);
  assert.deepEqual(play(['sit', 'walk', 'hunt']), ['hunt', 'sit', 'walk']);
  // the motion on screen is excluded: it leaves at once
  const player = new CatPlayer('sleep'), auto = new AutoCat(player, 1, { exclude: ['sleep'] });
  assert.notEqual(auto.update(0)?.id ?? 'sleep', 'sleep');
  assert.throws(() => new AutoCat(player, 1, { exclude: ['slep'] }), /slep.*Known/);
  assert.throws(() => new AutoCat(player, 1, { exclude: [...MOTIONS.keys()] }), /nothing left/);
});

test('roam sets the width of the canvas, and turns auto on even for a code', async () => {
  const { describe, withCode } = await import('../src/dom/mount.ts');
  assert.deepEqual([describe({ roam: 600, scale: 2 }).width, describe({ roam: 600 }).width, describe({ roam: 100 }).width, describe({ roam: 480, width: 36, scale: 4 }).width], [300, 150, 72, 120]);
  const code = encodeCat({ coat: 'calico', motion: 'walk' });
  assert.equal(withCode<CatView>({ code, roam: 600 }).auto, true);
  assert.equal(withCode<CatView>({ code, roam: 600, auto: false }).auto, false);
  assert.equal(withCode<CatView>({ code }).auto, false);
});

test('an auto cat does something else each time it is mounted, unless autoSeed fixes the order', async () => {
  const { mountCat } = await import('../src/dom/mount.ts');
  const kept = { raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame, image: globalThis.ImageData, now: performance.now };
  let next: ((t: number) => void) | undefined, now = 0;
  globalThis.requestAnimationFrame = ((cb: (t: number) => void) => { next = cb; return 1; }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = (() => { next = undefined; }) as typeof cancelAnimationFrame;
  globalThis.ImageData = class { } as unknown as typeof ImageData;
  performance.now = () => now;
  const watch = (view: CatView) => {
    const log: string[] = [], canvas = { width: 0, height: 0, getContext: () => ({ putImageData() {}, clearRect() {} }) } as unknown as HTMLCanvasElement;
    const all = { coat: 'white', width: 24, auto: true, fps: 5, speed: 5, ...view, onMotionChange: (id: string) => log.push(id) } as CatView, cat = mountCat(canvas, all);
    for (let i = 0; i < 400; i++) {
      if (i === 200) cat.update({ ...all, seed: 9 }); // new markings do not start the cat over
      now += 200; next?.(now);
    }
    cat.destroy();
    return log.join();
  };
  try {
    for (const more of [{}, { roam: 600 }]) {
      assert.equal(new Set(Array.from({ length: 4 }, () => watch(more))).size, 4);
      assert.equal(watch({ ...more, autoSeed: 7 }), watch({ ...more, autoSeed: 7, seed: 5, coat: 'calico' }));
    }
  } finally {
    globalThis.requestAnimationFrame = kept.raf; globalThis.cancelAnimationFrame = kept.caf; globalThis.ImageData = kept.image; performance.now = kept.now;
  }
});

test('mountCat reports a dead canvas, sits still for reduced motion, resumes when that is lifted, and stays dead once destroyed', async () => {
  const { mountCat } = await import('../src/dom/mount.ts');
  const names = ['requestAnimationFrame', 'cancelAnimationFrame', 'ImageData', 'matchMedia', 'IntersectionObserver'] as const, g = globalThis as Record<string, unknown>;
  const kept = names.map((n) => g[n]);
  let pending = 0, see: ((e: { isIntersecting: boolean }[]) => void) | undefined;
  const listeners = new Set<() => void>(), preference = { matches: true, addEventListener: (_: string, f: () => void) => listeners.add(f), removeEventListener: (_: string, f: () => void) => listeners.delete(f) };
  g.requestAnimationFrame = () => ++pending; g.cancelAnimationFrame = () => { pending = 0; }; g.ImageData = class {}; g.matchMedia = () => preference;
  g.IntersectionObserver = class { constructor(f: typeof see) { see = f; } observe() {} disconnect() {} };
  const canvas = (ctx: unknown) => ({ width: 0, height: 0, getContext: () => ctx }) as unknown as HTMLCanvasElement, ctx = { putImageData() {}, clearRect() {} };
  try {
    const cat = mountCat(canvas(ctx), { roam: 600, code: encodeCat({ coat: 'calico', motion: 'run' }) });
    see!([{ isIntersecting: true }]);
    assert.equal(decodeCat(cat.code()).motion, 'sit');
    assert.equal(pending, 0);
    preference.matches = false; listeners.forEach((f) => f());
    assert.equal(decodeCat(cat.code()).motion, 'walk');
    assert.equal(pending, 1);
    cat.destroy();
    assert.equal(listeners.size, 0);
    see!([{ isIntersecting: true }]); // a late notice
    assert.equal(pending, 0);
    const errors: string[] = [], dead = mountCat(canvas(null), { onError: (e) => errors.push(e.message) });
    see!([{ isIntersecting: true }]); dead.update({ onError: (e) => errors.push(e.message) });
    assert.equal(errors.length, 1);
    assert.equal(pending, 0);
  } finally { names.forEach((n, i) => { g[n] = kept[i]; }); }
});
