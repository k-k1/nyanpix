import { crc32, deflateSync } from 'node:zlib';
import { resolveLook, resolveMotion, type CatOptions } from '../core/cat.ts';
import { renderFrame, type Frame, type RenderOptions } from '../core/render.ts';

/** Every frame of one cycle, for sprite sheets and exports. */
export function renderMotion(options: CatOptions & RenderOptions & { fps?: number } = {}): { frames: Frame[]; fps: number } {
  const motion = resolveMotion(options.motion), look = resolveLook(options);
  const count = Math.max(1, Math.round((motion.duration / 1000) * (options.fps ?? 12)));
  return {
    frames: Array.from({ length: count }, (_, i) => renderFrame(motion.pose(i / count), look, options)),
    fps: count / (motion.duration / 1000),
  };
}

const pixels32 = (f: Frame): Uint32Array => {
  const count = f.width * f.height;
  if (f.data.byteOffset % 4 === 0) return new Uint32Array(f.data.buffer, f.data.byteOffset, count);
  return new Uint32Array(f.data.slice(0, count * 4).buffer);
};

export function upscale(f: Frame, scale: number): Frame {
  if (!Number.isInteger(scale) || scale < 1) throw new Error('nyanpix: scale must be a positive integer');
  const width = f.width * scale, height = f.height * scale;
  const from = pixels32(f), to = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    to[y * width + x] = from[Math.floor(y / scale) * f.width + Math.floor(x / scale)]!;
  }
  return { width, height, data: new Uint8ClampedArray(to.buffer) };
}

/** Tile frames left to right, top to bottom. */
export function spriteSheet(frames: Frame[], columns = frames.length): Frame {
  if (!frames.length) throw new Error('nyanpix: spriteSheet needs at least one frame');
  if (!Number.isInteger(columns) || columns < 1) throw new Error('nyanpix: columns must be a positive integer');
  const { width: w, height: h } = frames[0]!;
  for (const f of frames) if (f.width !== w || f.height !== h) throw new Error('nyanpix: all frames must have the same size');
  const width = w * columns, height = h * Math.ceil(frames.length / columns);
  const out = new Uint32Array(width * height);
  frames.forEach((f, i) => {
    const px = pixels32(f), ox = (i % columns) * w, oy = Math.floor(i / columns) * h;
    for (let y = 0; y < h; y++) out.set(px.subarray(y * w, (y + 1) * w), (oy + y) * width + ox);
  });
  return { width, height, data: new Uint8ClampedArray(out.buffer) };
}

const u32 = (...n: number[]) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v, i * 4)); return b; };
const chunk = (type: string, body: Buffer) => {
  const tagged = Buffer.concat([Buffer.from(type, 'latin1'), body]);
  return Buffer.concat([u32(body.length), tagged, u32(crc32(tagged))]);
};
const packed = (f: Frame) => {
  const raw = Buffer.alloc(f.height * (f.width * 4 + 1));
  for (let y = 0; y < f.height; y++) raw.set(f.data.subarray(y * f.width * 4, (y + 1) * f.width * 4), y * (f.width * 4 + 1) + 1);
  return deflateSync(raw);
};

/** One frame gives a PNG; several give an animated PNG that loops forever. */
export function encodePng(input: Frame | Frame[], fps = 12): Buffer {
  const frames = Array.isArray(input) ? input : [input];
  if (!frames.length) throw new Error('nyanpix: encodePng needs at least one frame');
  if (!Number.isFinite(fps) || fps <= 0) throw new Error('nyanpix: fps must be a positive number');
  const { width, height } = frames[0]!;
  for (const f of frames) if (f.width !== width || f.height !== height) throw new Error('nyanpix: all frames must have the same size');
  const delayNum = Math.min(65535, Math.max(1, Math.round(1000 / fps)));
  const out = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Buffer.concat([u32(width, height), Buffer.from([8, 6, 0, 0, 0])]))];
  if (frames.length > 1) out.push(chunk('acTL', u32(frames.length, 0)));
  let seq = 0;
  frames.forEach((f, i) => {
    if (frames.length > 1) {
      const timing = Buffer.alloc(6);
      timing.writeUInt16BE(delayNum, 0); timing.writeUInt16BE(1000, 2);
      out.push(chunk('fcTL', Buffer.concat([u32(seq++, width, height, 0, 0), timing])));
    }
    out.push(i === 0 ? chunk('IDAT', packed(f)) : chunk('fdAT', Buffer.concat([u32(seq++), packed(f)])));
  });
  out.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(out);
}

/** Truecolor terminal text: one character cell holds two pixels. */
export function toAnsi(f: Frame): string {
  const at = (x: number, y: number) => {
    const i = (y * f.width + x) * 4;
    return y < f.height && f.data[i + 3] ? `${f.data[i]};${f.data[i + 1]};${f.data[i + 2]}` : null;
  };
  const lines: string[] = [];
  for (let y = 0; y < f.height; y += 2) {
    let line = '';
    for (let x = 0; x < f.width; x++) {
      const a = at(x, y), b = at(x, y + 1);
      if (a && b) line += `\x1b[38;2;${a};48;2;${b}m▀\x1b[0m`;
      else if (a) line += `\x1b[38;2;${a}m▀\x1b[0m`;
      else if (b) line += `\x1b[38;2;${b}m▄\x1b[0m`;
      else line += ' ';
    }
    lines.push(line);
  }
  return lines.join('\n');
}
