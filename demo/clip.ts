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

/** Text dots across a clip; the same for every cat size, so a small cat keeps a readable title. */
const TEXT = 270;
/** Three lines fit between the top edge and the cat's own frame, 15 full-width letters each. */
const MARGIN = 10, LINES = 3;
export const LONGEST_TITLE = 45;
const letters = (text: string) => Array.from(new Intl.Segmenter().segment(text), (s) => s.segment);

/** Breaks at spaces where it can, inside a word where it must. */
export function wrapTitle(text: string, room: number, wide: (text: string) => number): string[] {
  const wrap = (atSpaces: boolean) => {
    const lines: string[] = [];
    let line = '';
    for (const c of letters(text)) {
      if (wide(line + c) <= room) { line += c; continue; }
      const space = atSpaces && c !== ' ' ? line.lastIndexOf(' ') : -1;
      lines.push((space > 0 ? line.slice(0, space) : line).trim());
      line = (space > 0 ? line.slice(space + 1) : '') + (c === ' ' ? '' : c);
    }
    return [...lines, line.trim()].filter(Boolean);
  };
  const neat = wrap(true);
  return (neat.length > LINES ? wrap(false) : neat).slice(0, LINES);
}

/** Title on the wall and the tag on the floor, as hard-edged dots. The cat's own frame never reaches either. */
export async function drawCaption(title: string | readonly string[]): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })!, tag = '#nyanpix';
  canvas.width = canvas.height = TEXT;
  const font = '16px DotGothic16', INK = [51, 26, 44], WHITE = [255, 255, 255];
  await document.fonts.load(font, [title].flat().join('') + tag).catch(() => []); // without it the fallback font still reads
  ctx.font = `${font}, monospace`; ctx.textBaseline = 'top';
  const wide = (text: string) => Math.floor(ctx.measureText(text).width);
  // one letter at a time; the font sets some strokes on half dots, and the quarter keeps those from filling two
  const write = (text: string, x: number, y: number) => { for (const c of letters(text)) { ctx.fillText(c, Math.round(x) + 0.25, y); x += ctx.measureText(c).width; } };
  const lines = typeof title === 'string' ? wrapTitle(title, TEXT - MARGIN * 2, wide) : title;
  const left = Math.max(0, Math.min(MARGIN, ...lines.map((line) => Math.floor((TEXT - wide(line)) / 2)))); // the longest names need the margin
  ctx.fillStyle = `rgb(${INK})`;
  lines.forEach((line, i) => write(line, left, MARGIN + i * 20));
  ctx.fillStyle = `rgb(${WHITE})`;
  write(tag, TEXT - MARGIN - wide(tag), TEXT - 23);
  const image = ctx.getImageData(0, 0, TEXT, TEXT), d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const ink = i < d.length / 2 ? INK : WHITE;
    if (d[i + 3]! < 128) d.fill(0, i, i + 4);
    // only emoji have colours of their own: few enough of them to leave the cat its share of the GIF's 256
    else d.set([...(ink.every((v, c) => Math.abs(v - d[i + c]!) < 12) ? ink : ink.map((_, c) => (d[i + c]! & 0xc0) + 0x20)), 255], i);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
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

/** A GIF that loops forever. `scale` is the pixels per dot; `over` is stretched over every frame. */
export function encodeGif(frames: Frame[], scale: number, over?: Frame): Uint8Array<ArrayBuffer> {
  const { width, height } = frames[0]!, w = width * scale, h = height * scale;
  // cats are flat colours and fit in 256; if one ever does not, drop low bits until it does
  let palette = new Map<number, number>(), mask = 255;
  const colour = (d: Uint8ClampedArray, i: number) => ((d[i]! & mask) << 16) | ((d[i + 1]! & mask) << 8) | (d[i + 2]! & mask);
  for (;; mask = (mask << 1) & 255) {
    palette = new Map();
    for (const { data } of over ? [...frames, over] : frames) for (let i = 0; i < data.length; i += 4) { const c = colour(data, i); if (!palette.has(c)) palette.set(c, palette.size); }
    if (palette.size <= 256) break;
  }
  const u16 = (n: number) => [n & 255, n >> 8], table = new Uint8Array(768);
  for (const [c, i] of palette) table.set([c >> 16, (c >> 8) & 255, c & 255], i * 3);
  const parts: Uint8Array[] = [Uint8Array.from([...new TextEncoder().encode('GIF89a'), ...u16(w), ...u16(h), 0xf7, 0, 0]), table,
    Uint8Array.from([0x21, 0xff, 11, ...new TextEncoder().encode('NETSCAPE2.0'), 3, 1, 0, 0, 0])];
  const top = new Int16Array(w * h).fill(-1); // palette index of the text, where there is any
  if (over) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (Math.floor((y * over.height) / h) * over.width + Math.floor((x * over.width) / w)) * 4;
    if (over.data[i + 3]) top[y * w + x] = palette.get(colour(over.data, i))!;
  }
  for (const { data } of frames) {
    const pixels = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pixels[y * w + x] = top[y * w + x]! >= 0 ? top[y * w + x]! : palette.get(colour(data, (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4))!;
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
export async function encodeMp4(frames: Frame[], over?: HTMLCanvasElement): Promise<ArrayBuffer> {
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
    if (over) ctx.drawImage(over, 0, 0, VIDEO, VIDEO);
    await source.add(i * step, step);
  }
  await output.finalize();
  return target.buffer!;
}
