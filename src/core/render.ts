import { PROPORTIONS, fitPose, type Body } from './body.ts';
import { hairRoot, lock, paint, type Coat, type Surface } from './coat.ts';
import { hex, mixRgb, ramp, type Ramp, type RGB } from './color.ts';
import { EYES, GLYPHS } from './glyphs.ts';
import { HEIGHT, WIDTH, type Pose } from './pose.ts';
import { buildParts, headLocal, type Fur } from './shape.ts';

/** Left and right are the cat's own, so they stay on the right side of the cat when it is flipped. */
export type EyeColors = string | { left: string; right: string };

/** Common natural eye colours, for pickers. */
export const EYE_COLORS = {
  blue: '#4aa3e0', aqua: '#58c4b8', green: '#7fb845', yellow: '#efc736', amber: '#d98a26', copper: '#b45a24',
} as const;

export interface Look {
  coat: Coat;
  fur: Fur;
  /** individuality: same coat, different patches */
  seed: number;
  eyes?: EyeColors;
  /** does not show on folded ears */
  sakuraEar?: 'left' | 'right';
  body: Body;
  /** hex colour, or null for no outline */
  outline?: string | null;
}
export interface Frame { width: number; height: number; /** RGBA */ data: Uint8ClampedArray<ArrayBuffer> }
export interface RenderOptions {
  flip?: boolean;
  effects?: boolean;
  /** frame width in pixels, 24..72 (default 72); the cat is redrawn at that size, not scaled down */
  width?: number;
}
export const MIN_WIDTH = 24;
export function frameSize(width: number = WIDTH): { width: number; height: number } {
  if (!Number.isInteger(width) || width < MIN_WIDTH || width > WIDTH) throw new Error(`nyanpix: width must be a whole number from ${MIN_WIDTH} to ${WIDTH}, got ${width}`);
  return { width, height: Math.round((width * HEIGHT) / WIDTH) };
}

const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
const ramps = new Map<string, Ramp>();
function rampOf(color: string): Ramp {
  let r = ramps.get(color);
  if (!r) ramps.set(color, (r = ramp(color)));
  return r;
}

/** Pose + look -> pixels. Pure: the same input always gives the same frame. */
export function renderFrame(motionPose: Pose, look: Look, options: RenderOptions = {}): Frame {
  const { width: W, height: H } = frameSize(options.width);
  const k = WIDTH / W; // canvas units per output pixel
  const data = new Uint8ClampedArray(W * H * 4);
  const put = (x: number, y: number, c: RGB) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
  };
  const { coat } = look, pose = fitPose(motionPose, look.body);
  const parts = buildParts(pose, look.fur, look.sakuraEar ? sideOf(look.sakuraEar, options.flip) : 0, look.body);
  const owner = new Int8Array(W * H).fill(-1); // index into parts, higher = nearer
  const along = new Float32Array(W * H);
  const tones: (Ramp | undefined)[] = new Array(W * H);

  // 1. fill: topmost part -> body coordinates -> coat -> three-tone shading
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = (x + 0.5) * k, py = (y + 0.5) * k;
    for (let z = parts.length - 1; z >= 0; z--) {
      const part = parts[z]!, box = part.box;
      if (!(px >= box[0] && py >= box[1] && px <= box[2] && py <= box[3])) continue;
      const hit = part.hit(px, py);
      if (!hit) continue;
      const i = y * W + x;
      const s: Surface = { part: part.part, u: hit.u, v: hit.v, index: part.index, seed: look.seed };
      const key = paint(coat, hairRoot(s, look.fur.length));
      const color = coat.palette[key];
      if (color === undefined) throw new Error(`nyanpix: coat "${coat.id}" has no palette color "${key}"`);
      const r = rampOf(color);
      owner[i] = z; along[i] = hit.u; tones[i] = r;
      let c = r.base;
      if (part.group === 'far') c = r.shade;
      else if (part.part === 'head') c = hit.v < -0.62 ? r.light : hit.v > 0.8 ? r.shade : r.base;
      else if (part.part === 'body') c = hit.v < -0.62 ? r.light : hit.v > 0.62 ? r.shade : r.base;
      else if (part.part === 'leg' && hit.u > 0.5 && ((pose.pawOver && part.index === 0) || (pose.kickOver && part.index === 2))) c = r.light;
      else if (part.part === 'tail') c = hit.v > 0.45 ? r.shade : r.base;
      const shine = part.group === 'far' ? 0 : lock(s, look.fur.length);
      if (shine) c = shine > 0 && c !== r.light ? r.light : r.shade;
      if (hit.inner) c = mixRgb(r.base, [240, 140, 150], 0.6);
      put(x, y, c);
      break;
    }
  }

  // 2. inner lines: where a nearer part overlaps a farther one
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, mine = owner[i]!;
    if (mine < 0) continue;
    const me = parts[mine]!;
    for (let n = 0; n < 4; n++) {
      const dx = DX[n]!, dy = DY[n]!, nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx, theirs = owner[j]!;
      if (theirs <= mine) continue;
      const g = parts[theirs]!.group;
      if (g === me.group) continue;
      const line = (g === 'head' && me.group !== 'ear')
        || (g === 'ear')
        || (g === 'tail' && me.group !== 'far')
        || (g === 'near' && (me.group === 'far' || me.group === 'head' || along[j]! > (pose.kickOver ? 0.12 : 0.45)))
        || (g === 'haunch' && me.group === 'body' && (dx < 0 || dy > 0) && along[i]! > 0.3)
        || (g === 'body' && me.group === 'tail');
      if (line) { put(x, y, tones[i]!.line); break; }
    }
  }

  // 3. outline, tinted by the fur it surrounds
  if (look.outline !== null) {
    const custom = look.outline ?? coat.outline, fixed = custom === undefined ? undefined : hex(custom);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (owner[y * W + x]! >= 0) continue;
      for (let n = 0; n < 4; n++) {
        const nx = x + DX[n]!, ny = y + DY[n]!;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || owner[ny * W + nx]! < 0) continue;
        put(x, y, fixed ?? tones[ny * W + nx]!.outline);
        break;
      }
    }
  }

  const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  drawFace(pose, look, k, !!options.flip, put, (x, y) => (inBounds(x, y) ? tones[y * W + x] : undefined), (x, y) => inBounds(x, y) && parts[owner[y * W + x] ?? -1]?.group === 'head');
  if (options.flip) mirror(data, W, H);
  if (options.effects !== false) drawEffects(pose, put, !!options.flip, W, k);
  return { width: W, height: H, data };
}

/** Which side of the head (-1 or 1, before mirroring) holds the cat's own left or right. */
const sideOf = (own: 'left' | 'right', flip = false) => ((own === 'left') !== flip ? 1 : -1);

type Put = (x: number, y: number, c: RGB) => void;

function drawFace(pose: Pose, look: Look, k: number, flip: boolean, put: Put, tone: (x: number, y: number) => Ramp | undefined, onHead: (x: number, y: number) => boolean) {
  const frame = headLocal(pose, PROPORTIONS[look.body.age].head);
  const eyes = look.eyes ?? look.coat.eyes;
  const both = typeof eyes === 'string' ? { left: eyes, right: eyes } : eyes;
  const left = hex(both.left), right = hex(both.right);
  const iris = (side: number) => (side === sideOf('left', flip) ? left : right);
  const nose = hex(look.coat.nose ?? '#e58a92');
  const draw: Put = (x, y, c) => { if (onHead(x, y)) put(x, y, c); };
  const lineAt = (x: number, y: number): RGB => {
    const t = tone(x, y);
    return t ? (t.base[0] + t.base[1] + t.base[2] < 200 ? mixRgb(t.base, [225, 215, 235], 0.62) : mixRgb(t.base, [40, 20, 40], 0.78)) : ([40, 20, 40] as const);
  };
  const at = (lx: number, ly: number) => {
    const p = frame.toWorld(lx + pose.faceX, ly + pose.faceY);
    return { x: Math.floor(p.x / k), y: Math.floor(p.y / k) };
  };

  if (k > 1.25) return drawSmallFace(pose, k, at, draw, iris, nose, lineAt);

  const eye = EYES[pose.eyes];
  for (const side of [-1, 1]) {
    const c = at(side * 3.4, 0);
    eye.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      const x = c.x - 1 + (eye.mirror && side > 0 ? row.length - 1 - rx : rx), y = c.y - 1 + ry;
      if (ch === 'i') draw(x, y, iris(side));
      else if (ch === 'k') draw(x, y, [28, 20, 34]);
      else if (ch === 'w') draw(x, y, [255, 255, 255]);
      else if (ch === 'l') draw(x, y, lineAt(x, y));
    }));
  }

  const n = at(0, 2.6);
  const open = pose.mouth;
  if (open > 0.12) {
    const hiss = pose.mouthShape === 'hiss';
    const rx = hiss ? 2.9 : 1.4 + open * 1.4, ry = (hiss ? 1.9 : 2.2) * open + 0.4;
    const cy = n.y + 1 + ry;
    for (let y = n.y + 1; y <= cy + ry; y++) for (let x = n.x - 4; x <= n.x + 4; x++) {
      const ex = (x - n.x) / rx, ey = (y - cy) / ry;
      if (ex * ex + ey * ey > 1.1) continue;
      draw(x, y, ey > 0.25 ? [232, 112, 128] : [104, 28, 48]);
    }
    if (open > 0.4) for (const s of [-1, 1]) draw(n.x + s * (hiss ? 2 : 1), n.y + 2, [255, 255, 255]);
  } else {
    for (const [dx, dy] of [[-2, 1], [-1, 2], [0, 1], [1, 2], [2, 1]] as const) {
      const t = tone(n.x + dx, n.y + dy);
      if (t) draw(n.x + dx, n.y + dy, mixRgb(t.base, lineAt(n.x + dx, n.y + dy), dx === 0 ? 0.45 : 0.75));
    }
  }
  draw(n.x, n.y, nose); draw(n.x - 1, n.y, nose); draw(n.x + 1, n.y, nose);
}

/** Below ~58px the eye and mouth stamps no longer fit, so each feature becomes one or two pixels. */
function drawSmallFace(pose: Pose, k: number, at: (x: number, y: number) => { x: number; y: number }, draw: Put, iris: (side: number) => RGB, nose: RGB, lineAt: (x: number, y: number) => RGB) {
  const open = pose.eyes === 'open' || pose.eyes === 'wide' || pose.eyes === 'angry';
  const n = at(0, 2.6), gap = k < 1.9 ? 2 : k < 2.6 ? 2 : 1;
  const eyeY = Math.min(at(0, 0).y, n.y - 1);
  for (const side of [-1, 1]) {
    const x = n.x + side * gap;
    if (!open) {
      draw(x, eyeY, lineAt(x, eyeY));
      if (k < 1.9) draw(x + side, eyeY, lineAt(x + side, eyeY));
    } else {
      draw(x, eyeY, k < 1.9 ? [28, 20, 34] : mixRgb(iris(side), [28, 20, 34], 0.3));
      if (k < 1.9) draw(x, eyeY - 1, pose.eyes === 'angry' ? lineAt(x, eyeY - 1) : iris(side));
    }
  }
  draw(n.x, n.y, nose);
  if (pose.mouth > 0.25) {
    draw(n.x, n.y + 1, [150, 40, 62]);
    if (k < 1.9) { draw(n.x - 1, n.y + 1, [150, 40, 62]); draw(n.x + 1, n.y + 1, [150, 40, 62]); }
  }
}

function mirror(data: Uint8ClampedArray, W: number, H: number) {
  const px = new Uint32Array(data.buffer);
  for (let y = 0; y < H; y++) px.subarray(y * W, (y + 1) * W).reverse();
}

/** Effects are drawn after flipping so that letters stay readable. */
const LETTERS = new Set(['go', 'ro', 'shi', 'ya', 'bar', 'ke']);
function drawEffects(pose: Pose, put: Put, flip: boolean, W: number, k: number) {
  for (const fx of pose.effects) {
    if (k > 2.6 || (k > 1.25 && LETTERS.has(fx.glyph))) continue; // no room: they would turn to mush
    const g = GLYPHS[fx.glyph], w = Math.max(...g.rows.map((r) => r.length));
    const x0 = Math.round(flip ? W - fx.x / k - w : fx.x / k), y0 = Math.round(fx.y / k);
    const cells = g.rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [[x0 + x, y0 + y] as const] : [])));
    for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(x + dx, y + dy, [255, 255, 255]);
    for (const [x, y] of cells) put(x, y, hex(g.color));
  }
}
