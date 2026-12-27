import type { RGB } from './color.ts';

/** A point on the cat, in coordinates that move with the body: patterns never swim. */
export interface Surface {
  part: 'body' | 'head' | 'ear' | 'leg' | 'tail';
  /** body: hip 0 -> chest 1. leg/tail: root 0 -> tip 1. head/ear: x, -1..1 */
  u: number;
  /** body: back -1 -> belly 1. leg/tail: across. head/ear: y, -1 (crown) .. 1 (chin) */
  v: number;
  /** separates the four legs so they are not clones */
  index: number;
  seed: number;
}

/** How much is covered, 0..1. A [min, max] range lets the seed decide, so each cat differs. */
export type Amount = number | readonly [number, number];

/** Returns a palette key to paint, or undefined to leave what is below. */
export type LayerFn = (s: Surface) => string | undefined;

export type Layer =
  | { type: 'tabby'; color: string; pattern: 'mackerel' | 'classic' | 'spotted' | 'ticked' }
  /** `saddle` keeps the patches on the upper side: a cat's white spreads from the feet and belly up */
  | { type: 'patches'; color: string; amount: Amount; size?: number; salt?: number; saddle?: boolean }
  | { type: 'white'; color: string; amount: Amount }
  | { type: 'points'; color: string }
  | { type: 'muzzle'; color: string }
  | LayerFn;

export interface Coat {
  id: string;
  /** display names */
  label: { ja: string; en: string };
  /** `base` is the ground colour; layers name the others. */
  palette: { base: string } & Record<string, string>;
  layers: Layer[];
  eyes: string;
  nose?: string;
  outline?: string;
}

const hash = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const f = (t: number) => t * t * (3 - 2 * t);
  const fx = f(x - xi), fy = f(y - yi);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

const length = (x: number, y: number) => Math.sqrt(x * x + y * y);
const frac = (x: number) => x - Math.floor(x);
const amountOf = (a: Amount, seed: number, salt: number) => (typeof a === 'number' ? a : a[0] + (a[1] - a[0]) * hash(seed, salt, 17));
const PART_SALT = { body: 1, head: 2, ear: 2, leg: 3, tail: 4 } as const;

/** Surface position in approximate pixels, so noise has the same grain on every part. */
function grain(s: Surface): [number, number] {
  switch (s.part) {
    case 'body': return [s.u * 17, s.v * 7];
    case 'head': case 'ear': return [s.u * 9, s.v * 7];
    case 'leg': return [s.v * 2 + s.index * 20, s.u * 12];
    case 'tail': return [s.u * 18, s.v];
  }
}

/**
 * Where the hair covering this point grows from. Hair lies toward the tail and the belly, so long
 * hair carries its root's colour across a patch edge: every colour gets the same ragged fringe.
 */
export function hairRoot(s: Surface, fur: number): Surface {
  if (fur <= 0 || s.part === 'ear') return s;
  const strand = (across: number, salt: number) => hash(Math.floor(across), salt, s.seed) * fur;
  switch (s.part) {
    case 'body': { const d = strand(s.u * 17 + s.v * 2, 1); return { ...s, u: s.u + d * 0.035, v: s.v - d * 0.2 }; }
    case 'head': { const d = strand(s.u * 9, 2); return { ...s, v: s.v - d * 0.09 }; }
    case 'leg': { const d = strand(s.v * 2 + s.index * 5, 3); return { ...s, u: s.u - d * 0.045 }; }
    case 'tail': { const d = strand(s.v * 3, 4); return { ...s, u: s.u - d * 0.045 }; }
  }
}

/** Sparse locks that catch the light (1) or fall in shadow (-1), so solid colours read as long hair too. */
export function lock(s: Surface, fur: number): -1 | 0 | 1 {
  if (fur < 1 || (s.part !== 'body' && s.part !== 'tail')) return 0;
  const x = s.part === 'body' ? s.u * 17 + s.v * 3 : s.u * 18 - Math.abs(s.v) * 2.5, y = s.v * (s.part === 'body' ? 7 : 4);
  const cell = 3.6, col = Math.floor(x / cell), row = Math.floor((y + (col & 1) * 2) / 4);
  if (x - col * cell > 1 || hash(col, row, 23) > 0.3 + fur * 0.09) return 0;
  return hash(col, row, 29) < 0.6 ? 1 : -1;
}

function tabby(s: Surface, pattern: 'mackerel' | 'classic' | 'spotted' | 'ticked'): boolean {
  const { u, v, part } = s;
  if (part === 'head') {
    // the "M" on the forehead, then cheek streaks
    if (v < -0.38) return Math.abs(u) < 0.09 || Math.abs(Math.abs(u) - 0.33) < 0.07;
    return Math.abs(u) > 0.7 && (Math.abs(v - 0.02) < 0.09 || Math.abs(v - 0.42) < 0.08);
  }
  if (part === 'ear') return false;
  if (part === 'tail') return u > 0.86 || frac(u * 4.2) < 0.42;
  if (part === 'leg') return pattern === 'ticked' ? false : u < 0.82 && frac(u * 3.4 + 0.1) < 0.36;
  if (pattern === 'ticked') return v < -0.72;
  if (v < -0.8) return true; // dorsal stripe
  if (pattern === 'mackerel') return v < 0.55 && frac(u * 4.3 + v * v * 0.22 + 0.1) < 0.36 - Math.max(0, v) * 0.18;
  if (pattern === 'classic') {
    // one arm of a spiral on the flank, then a broad band over the shoulder
    const x = (u - 0.4) * 2.4, d = length(x, v);
    if (d < 0.95) return v < 0.7 && frac(d * 1.35 - Math.atan2(v, x) / 6.2832) < 0.44;
    return u > 0.84 && u < 1 && v < 0.5;
  }
  const row = Math.floor((v + 1) * 2.4);
  const cu = frac(u * 5 + (row % 2) * 0.5) - 0.5, cv = frac((v + 1) * 2.4) - 0.5;
  return v < 0.7 && length(cu, cv * 0.9) < 0.34;
}

/** Where the white starts on each leg. Some cats have white legs, others socks that need not match. */
function sock(s: Surface, amount: number): number {
  if (hash(s.seed, 5, 31) < 0.4) return 1.02 - amount * 1.35;
  const pick = hash(s.seed, s.index + 6, 31); // a bare leg, a toe cap, or anything up to a knee sock
  return pick < 0.14 ? 2 : pick < 0.34 ? 0.86 : 0.8 - (pick - 0.34) * 0.75;
}

function white(s: Surface, amount: number): boolean {
  const [gx, gy] = grain(s);
  const wobble = (noise(gx / 5, gy / 5, s.seed + 91) - 0.5) * 0.5;
  switch (s.part) {
    case 'body': return s.v > 0.5 || s.v + s.u * 0.25 + wobble > 1.15 - amount * 1.5; // the belly is always white
    case 'leg': return s.u > sock(s, amount) + wobble * 0.3;
    case 'tail': return amount > 0.55 && s.u > 0.82;
    case 'ear': return amount > 0.95;
    // inverted V opening from the forehead to the chin: the "hachiware" split
    case 'head': return amount > 0.12 && Math.abs(s.u - 0.12) < (s.v + 0.72 - (0.5 - amount) * 1.1) * 0.75;
  }
}

function hits(layer: Exclude<Layer, LayerFn>, s: Surface): boolean {
  switch (layer.type) {
    case 'tabby': return tabby(s, layer.pattern);
    case 'white': return white(s, amountOf(layer.amount, s.seed, 1));
    case 'patches': {
      const [x, y] = grain(s);
      const low = s.part === 'body' || s.part === 'head' ? s.v : -1; // patches shrink toward the belly and the chin
      if (layer.saddle && (s.part === 'leg' || low > 0.45)) return false;
      const size = layer.size ?? 6;
      const salt = s.seed * 31 + (layer.salt ?? 0) * 7 + PART_SALT[s.part];
      return noise(x / size + 40, y / size + 40, salt) * 0.7 + noise(x / size * 2.1, y / size * 2.1, salt + 5) * 0.3
        > 0.82 - amountOf(layer.amount, s.seed, 2 + (layer.salt ?? 0)) * 0.64 + (layer.saddle ? Math.max(0, low + 0.25) * 0.3 : 0);
    }
    case 'points':
      if (s.part === 'ear' || s.part === 'tail') return true;
      if (s.part === 'leg') return s.u > 0.5;
      return s.part === 'head' && length((s.u - 0.15) * 1.25, s.v - 0.22) < 0.6;
    case 'muzzle':
      if (s.part === 'head') return length((s.u - 0.15) * 1.5, (s.v - 0.62) * 1.5) < 0.62;
      return s.part === 'body' && s.v > 0.62;
  }
}

/** Resolve the palette key: the last layer that covers the point wins. */
export function paint(coat: Coat, s: Surface): string {
  for (let i = coat.layers.length - 1; i >= 0; i--) {
    const layer = coat.layers[i]!;
    const key = typeof layer === 'function' ? layer(s) : hits(layer, s) ? layer.color : undefined;
    if (key !== undefined) return key;
  }
  return 'base';
}

export type { RGB };
