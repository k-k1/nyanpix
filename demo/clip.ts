// The cat as a file to post: a GIF (X and most chats) or a square MP4 (Instagram takes no GIF).
import { drawCat, resolveMotion, type CatOptions, type Frame, type RenderOptions } from '../src/index.ts';

type Rgba = readonly number[];
const WALL: Rgba = [245, 188, 178, 255], FLOOR: Rgba = [184, 80, 90, 255];
/** GIF counts time in 1/100 s, so 8 is the closest to the 12 steps per second of the page */
const STEP = 8;
/** Width of a clip, and its greatest height; the video is drawn at twice this. */
const SIZE = 540, EDGE = 24;
export type ClipCat = CatOptions & RenderOptions & { speed?: number };
/** Words in `dot`-sized dots. Only `lines` go at the top; the tag at the bottom is always the same. */
export interface Words { lines: readonly string[]; dot: number }
/** The cat in the pink room: which part of its frames shows, how large, and where. All in pixels but `box`, which is in the cat's dots. */
export interface Scene { frames: Frame[]; box: { x: number; y: number; w: number; h: number }; scale: number; left: number; top: number; floor: number; width: number; height: number }

/** One whole cycle of the motion, as large as it fits: the room is cut to where the cat really goes. */
export function makeScene(cat: ClipCat, words?: Words, square = false): Scene {
  const count = Math.max(2, Math.round(resolveMotion(cat.motion).duration / (cat.speed || 1) / (STEP * 10)));
  const frames = Array.from({ length: count }, (_, i) => drawCat({ ...cat, p: i / count })), { width, height } = frames[0]!;
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (const { data } of frames) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const above = words ? (MARGIN + words.lines.length * LINE) * words.dot : EDGE, below = words ? TAG * words.dot : EDGE;
  const scale = Math.max(1, Math.floor(Math.min((SIZE - EDGE * 2) / box.w, (SIZE - above - below) / box.h)));
  const spare = square ? SIZE - above - below - box.h * scale : 0, top = above + Math.round(spare / 2);
  return { frames, box, scale, top, left: Math.floor((SIZE - box.w * scale) / 2), floor: top + Math.round((height * 0.72 - y0) * scale), width: SIZE, height: square ? SIZE : above + box.h * scale + below };
}

/** Dots from the edge to the words, from one line to the next, and from the top of the tag to the bottom edge. */
const MARGIN = 8, LINE = 19, TAG = 24, LINES = 3;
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

const FONT = '16px DotGothic16', HASHTAG = '#nyanpix';
const brush = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.font = `${FONT}, monospace`; ctx.textBaseline = 'top';
  return { ctx, wide: (text: string) => Math.floor(ctx.measureText(text).width) };
};

/** Large dots if all the words fit in them: sites shrink pictures, and small dots lose strokes. Smaller ones if not. */
export async function fitWords(title: string | readonly string[]): Promise<Words> {
  await document.fonts.load(FONT, [title].flat().join('') + HASHTAG).catch(() => []); // without it the fallback font still reads
  const { wide } = brush(document.createElement('canvas'));
  const large = SIZE / 3 - MARGIN * 2, small = SIZE / 2 - MARGIN * 2;
  if (typeof title !== 'string') return { lines: title, dot: title.every((line) => wide(line) <= large) ? 3 : 2 };
  const lines = wrapTitle(title, large, wide);
  return lines.join('').replaceAll(' ', '') === title.replaceAll(' ', '') ? { lines, dot: 3 } : { lines: wrapTitle(title, small, wide), dot: 2 };
}

/** The words as hard-edged dots, one pixel each, to stretch over the scene. */
export function drawWords({ lines, dot }: Words, scene: Scene): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), INK = [51, 26, 44], WHITE = [255, 255, 255];
  canvas.width = Math.ceil(scene.width / dot); canvas.height = Math.ceil(scene.height / dot);
  const { ctx, wide } = brush(canvas);
  // one letter at a time; the font sets some strokes on half dots, and the quarter keeps those from filling two
  const write = (text: string, x: number, y: number) => { for (const c of letters(text)) { ctx.fillText(c, Math.round(x) + 0.25, y); x += ctx.measureText(c).width; } };
  const left = Math.max(0, Math.min(MARGIN, ...lines.map((line) => Math.floor((canvas.width - wide(line)) / 2)))); // the longest names need the margin
  ctx.fillStyle = `rgb(${INK})`;
  lines.forEach((line, i) => write(line, left, MARGIN + i * LINE));
  ctx.fillStyle = `rgb(${WHITE})`;
  write(HASHTAG, canvas.width - MARGIN - wide(HASHTAG), canvas.height - TAG + 3);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height), d = image.data;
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

/** A GIF that loops forever. `over` is stretched over every frame. */
export function encodeGif(scene: Scene, over?: Frame): Uint8Array<ArrayBuffer> {
  const { frames, box, scale, left, top, floor, width: w, height: h } = scene, across = frames[0]!.width;
  // cats are flat colours and fit in 256; if one ever does not, drop low bits until it does
  let palette = new Map<number, number>(), mask = 255;
  const colour = (d: ArrayLike<number>, i: number) => ((d[i]! & mask) << 16) | ((d[i + 1]! & mask) << 8) | (d[i + 2]! & mask);
  for (;; mask = (mask << 1) & 255) {
    palette = new Map([[colour(WALL, 0), 0], [colour(FLOOR, 0), 1]]);
    for (const { data } of over ? [...frames, over] : frames) for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { const c = colour(data, i); if (!palette.has(c)) palette.set(c, palette.size); }
    if (palette.size <= 256) break;
  }
  const u16 = (n: number) => [n & 255, n >> 8], table = new Uint8Array(768);
  for (const [c, i] of palette) table.set([c >> 16, (c >> 8) & 255, c & 255], i * 3);
  const parts: Uint8Array[] = [Uint8Array.from([...new TextEncoder().encode('GIF89a'), ...u16(w), ...u16(h), 0xf7, 0, 0]), table,
    Uint8Array.from([0x21, 0xff, 11, ...new TextEncoder().encode('NETSCAPE2.0'), 3, 1, 0, 0, 0])];
  // what never moves: the room, and the words where there are any
  const room = new Uint8Array(w * h).fill(1, floor * w), written = new Uint8Array(w * h);
  if (over) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (Math.floor((y * over.height) / h) * over.width + Math.floor((x * over.width) / w)) * 4;
    if (over.data[i + 3]) { room[y * w + x] = palette.get(colour(over.data, i))!; written[y * w + x] = 1; }
  }
  for (const { data } of frames) {
    const pixels = room.slice();
    for (let y = 0; y < box.h * scale; y++) for (let x = 0; x < box.w * scale; x++) {
      const i = ((box.y + Math.floor(y / scale)) * across + box.x + Math.floor(x / scale)) * 4, at = (top + y) * w + left + x;
      if (data[i + 3] && !written[at]) pixels[at] = palette.get(colour(data, i))!;
    }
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

const VIDEO = SIZE * 2, SHORTEST = 4; // seconds; Instagram wants at least 3
/** Takes a square scene. Loaded only when asked for. Throws where the browser has no H.264 encoder. */
export async function encodeMp4({ frames, box, scale, left, top, floor }: Scene, over?: HTMLCanvasElement): Promise<ArrayBuffer> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } = await import('mediabunny');
  if (!(await canEncodeVideo('avc', { width: VIDEO, height: VIDEO }))) throw new Error('no H.264 encoder');
  const canvas = document.createElement('canvas'), small = document.createElement('canvas');
  canvas.width = canvas.height = VIDEO;
  const ctx = canvas.getContext('2d')!, { width, height } = frames[0]!;
  small.width = width; small.height = height;
  ctx.scale(VIDEO / SIZE, VIDEO / SIZE);
  ctx.imageSmoothingEnabled = false;
  const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(source);
  await output.start();
  const step = STEP / 100, loops = Math.ceil(SHORTEST / (frames.length * step));
  for (let i = 0; i < frames.length * loops; i++) {
    small.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(frames[i % frames.length]!.data), width, height), 0, 0);
    ctx.fillStyle = `rgb(${WALL.slice(0, 3)})`; ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = `rgb(${FLOOR.slice(0, 3)})`; ctx.fillRect(0, floor, SIZE, SIZE - floor);
    ctx.drawImage(small, box.x, box.y, box.w, box.h, left, top, box.w * scale, box.h * scale);
    if (over) ctx.drawImage(over, 0, 0, SIZE, SIZE);
    await source.add(i * step, step);
  }
  await output.finalize();
  return target.buffer!;
}
