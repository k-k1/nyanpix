// The cat as a file to post: a square GIF (X and most chats) or an MP4 (Instagram takes no GIF).
import { drawCat, resolveMotion, type CatOptions, type Frame, type RenderOptions } from '../src/index.ts';

const WALL = [245, 188, 178, 255], FLOOR = [184, 80, 90, 255];
/** GIF counts time in 1/100 s, so 8 is the closest to the 12 steps per second of the page */
const STEP = 8;
export type ClipCat = CatOptions & RenderOptions & { speed?: number };

/** One whole cycle of the motion, standing in the pink room. */
export function clipFrames(cat: ClipCat): Frame[] {
  const count = Math.max(2, Math.round(resolveMotion(cat.motion).duration / (cat.speed || 1) / (STEP * 10)));
  return Array.from({ length: count }, (_, i) => {
    const f = drawCat({ ...cat, p: i / count }), side = Math.round(f.width * 1.25);
    const left = Math.floor((side - f.width) / 2), top = Math.round((side - f.height) * 0.7), floor = top + Math.round(f.height * 0.72);
    const data = new Uint8ClampedArray(side * side * 4);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const cx = x - left, cy = y - top, at = (cy * f.width + cx) * 4;
      const inside = cx >= 0 && cx < f.width && cy >= 0 && cy < f.height && f.data[at + 3]! > 0;
      data.set(inside ? f.data.subarray(at, at + 4) : y < floor ? WALL : FLOOR, (y * side + x) * 4);
    }
    return { width: side, height: side, data };
  });
}

/** LZW as GIF wants it: codes grow from 9 to 12 bits, then the table starts over. */
function lzw(pixels: Uint8Array): number[] {
  const CLEAR = 256, END = 257, out: number[] = [];
  let table = new Map<number, number>(), next = 258, size = 9, bits = 0, held = 0;
  const put = (code: number) => {
    bits |= code << held; held += size;
    while (held >= 8) { out.push(bits & 255); bits >>>= 8; held -= 8; }
  };
  put(CLEAR);
  let prefix = pixels[0]!;
  for (let i = 1; i < pixels.length; i++) {
    const key = prefix * 256 + pixels[i]!, known = table.get(key);
    if (known !== undefined) { prefix = known; continue; }
    put(prefix);
    if (next === 4096) { put(CLEAR); table = new Map(); next = 258; size = 9; }
    else { if (next === 1 << size) size++; table.set(key, next++); }
    prefix = pixels[i]!;
  }
  put(prefix); put(END);
  if (held) out.push(bits & 255);
  return out;
}

/** A GIF that loops forever. `scale` is the pixels per dot. */
export function encodeGif(frames: Frame[], scale: number): Uint8Array<ArrayBuffer> {
  const { width, height } = frames[0]!, w = width * scale, h = height * scale;
  // cats are flat colours and fit in 256; if one ever does not, drop low bits until it does
  let palette = new Map<number, number>(), mask = 255;
  const colour = (d: Uint8ClampedArray, i: number) => ((d[i]! & mask) << 16) | ((d[i + 1]! & mask) << 8) | (d[i + 2]! & mask);
  for (;; mask = (mask << 1) & 255) {
    palette = new Map();
    for (const { data } of frames) for (let i = 0; i < data.length; i += 4) { const c = colour(data, i); if (!palette.has(c)) palette.set(c, palette.size); }
    if (palette.size <= 256) break;
  }
  const u16 = (n: number) => [n & 255, n >> 8], table = new Uint8Array(768);
  for (const [c, i] of palette) table.set([c >> 16, (c >> 8) & 255, c & 255], i * 3);
  const parts: Uint8Array[] = [Uint8Array.from([...new TextEncoder().encode('GIF89a'), ...u16(w), ...u16(h), 0xf7, 0, 0]), table,
    Uint8Array.from([0x21, 0xff, 11, ...new TextEncoder().encode('NETSCAPE2.0'), 3, 1, 0, 0, 0])];
  for (const { data } of frames) {
    const pixels = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pixels[y * w + x] = palette.get(colour(data, (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4))!;
    parts.push(Uint8Array.from([0x21, 0xf9, 4, 4, ...u16(STEP), 0, 0, 0x2c, 0, 0, 0, 0, ...u16(w), ...u16(h), 0, 8]));
    const body = lzw(pixels);
    for (let i = 0; i < body.length; i += 255) { const block = body.slice(i, i + 255); parts.push(Uint8Array.from([block.length, ...block])); }
    parts.push(Uint8Array.of(0));
  }
  parts.push(Uint8Array.of(0x3b));
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

const VIDEO = 1080, SHORTEST = 4; // seconds; Instagram wants at least 3
/** Loaded only when asked for. Throws where the browser has no H.264 encoder. */
export async function encodeMp4(frames: Frame[]): Promise<ArrayBuffer> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } = await import('mediabunny');
  if (!(await canEncodeVideo('avc', { width: VIDEO, height: VIDEO }))) throw new Error('no H.264 encoder');
  const canvas = document.createElement('canvas'), small = document.createElement('canvas');
  canvas.width = canvas.height = VIDEO;
  const ctx = canvas.getContext('2d')!, side = frames[0]!.width;
  small.width = small.height = side;
  ctx.imageSmoothingEnabled = false;
  const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(source);
  await output.start();
  const step = STEP / 100, loops = Math.ceil(SHORTEST / (frames.length * step));
  for (let i = 0; i < frames.length * loops; i++) {
    const f = frames[i % frames.length]!;
    small.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(f.data), side, side), 0, 0);
    ctx.drawImage(small, 0, 0, VIDEO, VIDEO);
    await source.add(i * step, step);
  }
  await output.finalize();
  return target.buffer!;
}
