import { ADULT, type Body } from './body.ts';
import type { CatOptions } from './cat.ts';
import type { CoatId } from './coats.ts';
import type { MotionId } from './motions.ts';
import { WIDTH } from './pose.ts';
import { EYE_COLORS, frameSize, type EyeColors, type RenderOptions } from './render.ts';
import type { FurId } from './shape.ts';

/**
 * APPEND ONLY. A position here is baked into every code anyone has saved: never reorder, rename or
 * remove an entry. If drawing changes so much that old codes would show a different cat, bump VERSION.
 */
export const COAT_CODES = [
  'white', 'black', 'blue', 'cream', 'red-tabby', 'red-white', 'kiji', 'kiji-white', 'saba', 'saba-white',
  'classic-tabby', 'spotted', 'tuxedo', 'calico', 'dilute-calico', 'tortie', 'point', 'buchi',
  'blue-tabby', 'blue-white', 'cream-white',
] as const satisfies readonly CoatId[];
export const MOTION_CODES = [
  'sit', 'stand', 'walk', 'run', 'yawn', 'groom', 'stretch', 'hiss', 'threaten', 'yanno-step', 'nuzzle', 'purr', 'knead', 'sleep',
  'scratch', 'sneak', 'chatter', 'hunt', 'pounce',
] as const satisfies readonly MotionId[];
export const FUR_CODES = ['short', 'medium', 'long'] as const satisfies readonly FurId[];

// body byte: tail in bits 0-2, ears in bits 3-4, age in bits 5-7, leaving room to grow
export const TAIL_CODES = ['long', 'short', 'bob', 'kinked'] as const satisfies readonly Body['tail'][];
export const EAR_CODES = ['upright', 'folded'] as const satisfies readonly Body['ears'][];
export const AGE_CODES = ['adult', 'kitten'] as const satisfies readonly Body['age'][];

/** 2 added the body byte. Version 1 codes still decode, as an adult with a long tail and upright ears. */
const VERSION = 2;
const FLIP = 1, NO_EFFECTS = 2, NO_OUTLINE = 4, EYES = 8, OUTLINE = 16, ODD_EYES = 32, SAKURA_LEFT = 64, SAKURA_RIGHT = 128;
/** speed is stored in 1/32 steps, so 0.25, 0.5 and 1.5 are exact */
const SPEED_STEP = 32;

type Rollable = 'coat' | 'fur' | 'motion' | 'seed' | 'tail' | 'ears' | 'age' | 'eyes' | 'sakuraEar' | 'flip';
type Base = CatOptions & RenderOptions & {
  speed?: number;
  /** the cat picks its own motions, starting from `motion` */
  auto?: boolean;
};
/** Settings in which any part of the cat may be 'random'; `rollCat` turns them into one actual cat. */
export type CatSettings = Omit<Base, Rollable> & { [K in Rollable]?: Base[K] | 'random' };
const AUTO = 0x80; // top bit of the motion byte

const checksum = (s: string) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 251;
  return h.toString(16).padStart(2, '0');
};
const index = (list: readonly string[], kind: string, value: unknown): number => {
  if (value === 'random') return -1; // -1 masked to the field width is all ones: the wildcard
  if (typeof value !== 'string') throw new Error(`nyanpix: only built-in ${kind}s fit in a code`);
  const i = list.indexOf(value);
  if (i < 0) throw new Error(`nyanpix: only built-in ${kind}s fit in a code`);
  return i;
};
const color = (value: string) => {
  const s = value.replace('#', '').toLowerCase(), full = s.length === 3 ? [...s].map((c) => c + c).join('') : s;
  if (!/^[0-9a-f]{6}$/.test(full)) throw new Error(`nyanpix: bad color "${value}"`);
  return full;
};

// ffffff means random eyes, so pure white moves one step aside
const eyeColor = (value: string) => { const c = color(value); return c === 'ffffff' ? 'fffffe' : c; };

/**
 * Settings -> hex string. 20 digits, plus 6 for a custom eye colour (12 for odd eyes, left first) and 6 for a custom outline:
 * version 1 | coat 2 | fur 1 | motion 2 | seed 4 | body 2 | flags 2 | speed 2 | width 2 | [eyes 6 or 12] | [outline 6] | check 2
 *
 * A part written as all f is random: coat ff, fur f, motion 7f (ff = random and auto), seed ffff, body ff (tail 7,
 * ears 3 and age 7 within it), eyes ffffff, both sakura bits. Flags ff = random ears, eyes and direction.
 * Speed ff and width ff mean the normal value, and check ff skips the check, so twenty f's are a fully random cat.
 */
export function encodeCat(s: CatSettings = {}): string {
  const seed = s.seed === 'random' ? 0xffff : (s.seed ?? 1), speed = Math.round((s.speed ?? 1) * SPEED_STEP);
  if (!Number.isInteger(seed) || seed < 0 || (seed >= 0xffff && s.seed !== 'random')) throw new Error('nyanpix: seed must be a whole number from 0 to 65534 to fit in a code');
  if (!(speed >= 0 && speed < 255)) throw new Error('nyanpix: speed must be from 0 to 7.9 to fit in a code');
  const anyFlags = s.flip === 'random' && s.eyes === 'random' && s.sakuraEar === 'random' && s.effects !== false && s.outline === undefined;
  if (s.flip === 'random' && !anyFlags) throw new Error('nyanpix: a random flip only exists in a code whose flags are ff');
  const eyes = anyFlags ? '' : s.eyes === 'random' ? 'ffffff' : typeof s.eyes === 'object' ? eyeColor(s.eyes.left) + eyeColor(s.eyes.right) : s.eyes ? eyeColor(s.eyes) : '';
  const ear = s.sakuraEar === 'random' ? SAKURA_LEFT | SAKURA_RIGHT : s.sakuraEar === 'left' ? SAKURA_LEFT : s.sakuraEar === 'right' ? SAKURA_RIGHT : 0;
  const flags = anyFlags ? 0xff : (s.flip ? FLIP : 0) | (s.effects === false ? NO_EFFECTS : 0) | (s.outline === null ? NO_OUTLINE : 0) | (eyes ? EYES : 0) | (s.outline ? OUTLINE : 0)
    | (eyes.length > 6 ? ODD_EYES : 0) | ear;
  const h = (n: number, digits: number) => n.toString(16).padStart(digits, '0');
  const body = h(VERSION, 1) + h(index(COAT_CODES, 'coat', s.coat ?? 'kiji') & 0xff, 2) + h(index(FUR_CODES, 'fur', s.fur ?? 'short') & 0xf, 1)
    + h((index(MOTION_CODES, 'motion', s.motion ?? 'sit') & 0x7f) | (s.auto ? AUTO : 0), 2) + h(seed, 4)
    + h((index(TAIL_CODES, 'tail', s.tail ?? ADULT.tail) & 7) | ((index(EAR_CODES, 'ear type', s.ears ?? ADULT.ears) & 3) << 3) | ((index(AGE_CODES, 'age', s.age ?? ADULT.age) & 7) << 5), 2)
    + h(flags, 2) + h(speed, 2) + h(frameSize(s.width).width, 2) + eyes + (s.outline ? color(s.outline) : '');
  return body + checksum(body);
}

export type DecodedCat = Required<Pick<Base, 'auto' | 'effects' | 'speed' | 'width'>>
  & Body & { coat: CoatId; fur: FurId; motion: MotionId; seed: number; flip: boolean; eyes?: EyeColors; sakuraEar?: 'left' | 'right'; outline?: string | null };

/** Hex string -> settings, with wildcard parts left as 'random'. Throws on anything mistyped or truncated. */
export function parseCat(code: string): CatSettings {
  const s = code.trim().replace(/^#|^0x/i, '').toLowerCase();
  const bad = (why: string) => new Error(`nyanpix: bad cat code "${code}" (${why})`);
  if (!/^[0-9a-f]{18,38}$/.test(s)) throw bad('expected 18 to 38 hex digits');
  // a real checksum is at most fa
  if (s.slice(-2) !== 'ff' && checksum(s.slice(0, -2)) !== s.slice(-2)) throw bad('checksum does not match, probably a typo');
  let at = 0;
  const take = (n: number) => s.slice(at, (at += n)), num = (n: number) => parseInt(take(n), 16);
  const version = num(1), old = version === 1;
  if (!old && version !== VERSION && version !== 0xf) throw bad(`version ${version} is not supported`);
  const pick = <T extends string>(list: readonly T[], i: number, wild: number): T | 'random' => {
    if (!old && i === wild) return 'random';
    const found = list[i];
    if (found === undefined) throw bad('it names a coat, motion or body type this version does not have');
    return found;
  };
  const coat = pick(COAT_CODES, num(2), 0xff), fur = pick(FUR_CODES, num(1), 0xf), act = num(2), motion = pick(MOTION_CODES, act & 0x7f, 0x7f);
  const seed = num(4), body = old ? 0 : num(2), flags = num(2), speed = num(2), width = num(2);
  const out: CatSettings = {
    coat, fur, motion, auto: !!(act & AUTO), seed: !old && seed === 0xffff ? 'random' : seed,
    tail: pick(TAIL_CODES, body & 7, 7), ears: pick(EAR_CODES, (body >> 3) & 3, 3), age: pick(AGE_CODES, body >> 5, 7),
    speed: !old && speed === 0xff ? 1 : speed / SPEED_STEP, width: !old && width === 0xff ? WIDTH : width, flip: !!(flags & FLIP), effects: !(flags & NO_EFFECTS),
  };
  frameSize(out.width);
  const anyFlags = !old && flags === 0xff, head = old ? 16 : 18;
  if (!anyFlags && ((flags & ODD_EYES && !(flags & EYES)) || (flags & OUTLINE && flags & NO_OUTLINE))) throw bad('invalid flags');
  if (s.length !== head + 2 + (anyFlags ? 0 : (flags & EYES ? 6 : 0) + (flags & ODD_EYES ? 6 : 0) + (flags & OUTLINE ? 6 : 0))) throw bad('wrong length');
  if (anyFlags) return { ...out, flip: 'random', effects: true, eyes: 'random', sakuraEar: 'random' };
  if (flags & EYES) {
    const left = take(6), right = flags & ODD_EYES ? take(6) : undefined;
    out.eyes = !old && left === 'ffffff' ? 'random' : right ? { left: `#${left}`, right: `#${right}` } : `#${left}`;
  }
  const ear = flags & (SAKURA_LEFT | SAKURA_RIGHT);
  if (ear) {
    if (ear === (SAKURA_LEFT | SAKURA_RIGHT)) {
      if (old) throw bad('invalid flags');
      out.sakuraEar = 'random';
    } else {
      out.sakuraEar = ear === SAKURA_LEFT ? 'left' : 'right';
    }
  }
  if (flags & OUTLINE) out.outline = `#${take(6)}`;
  else if (flags & NO_OUTLINE) out.outline = null;
  return out;
}

type Rolled<T> = { [K in keyof T]: Exclude<T[K], 'random'> };

/**
 * Replace every 'random' with an actual choice. Each part always draws the same numbers, so with a
 * repeatable generator, changing one part never re-rolls the others.
 */
export function rollCat<T extends CatSettings>(settings: T, random: () => number = Math.random): Rolled<T> {
  const r = Array.from({ length: 14 }, random);
  const pick = <V,>(list: readonly V[], i: number) => list[Math.floor(r[i]! * list.length)]!;
  const colors = Object.values(EYE_COLORS), eye = pick(colors, 7);
  const other = pick(colors.filter((c) => c !== eye), 8);
  const choice: Record<Rollable, unknown> = {
    coat: pick(COAT_CODES, 0), fur: pick(FUR_CODES, 1), motion: pick(MOTION_CODES, 2), seed: Math.floor(r[3]! * 0xffff),
    tail: r[4]! < 0.6 ? 'long' : pick(TAIL_CODES, 5), ears: r[6]! < 0.1 ? 'folded' : 'upright', age: r[9]! < 0.25 ? 'kitten' : 'adult',
    eyes: r[10]! < 0.2 ? { left: eye, right: other } : eye, sakuraEar: r[11]! < 0.3 ? (r[12]! < 0.5 ? 'left' : 'right') : undefined, flip: r[13]! < 0.5,
  };
  const out = { ...settings } as Record<string, unknown>;
  for (const key of Object.keys(choice) as Rollable[]) if (out[key] === 'random') {
    if (choice[key] === undefined) delete out[key]; else out[key] = choice[key];
  }
  return out as Rolled<T>;
}

/** Hex string -> one actual cat. Random parts come out different on every call. */
export function decodeCat(code: string, random?: () => number): DecodedCat {
  return rollCat(parseCat(code), random) as DecodedCat;
}

/** A random individual. Pass your own 0..1 generator for repeatable results. */
export function randomCat(random?: () => number): Pick<DecodedCat, 'coat' | 'fur' | 'seed' | keyof Body> {
  return rollCat({ coat: 'random', fur: 'random', seed: 'random', tail: 'random', ears: 'random', age: 'random' }, random) as Pick<DecodedCat, 'coat' | 'fur' | 'seed' | keyof Body>;
}
