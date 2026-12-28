import { ADULT, type Body } from './body.ts';
import type { Coat } from './coat.ts';
import { COATS, type CoatId } from './coats.ts';
import { MOTIONS, type Motion, type MotionId } from './motions.ts';
import { transition, transitionTime, type Pose } from './pose.ts';
import { renderFrame, type EyeColors, type Frame, type Look, type RenderOptions } from './render.ts';
import { FURS, type Fur, type FurId } from './shape.ts';

export interface CatOptions extends Partial<Body> {
  coat?: CoatId | Coat;
  fur?: FurId | Fur;
  motion?: MotionId | Motion;
  seed?: number;
  /** eye colour, overriding the coat's; give both sides for odd eyes */
  eyes?: EyeColors;
  /** the notched "cherry blossom" ear tip of a neutered street cat; often right for males, left for females */
  sakuraEar?: 'left' | 'right';
  outline?: string | null;
}

function find<T>(map: ReadonlyMap<string, T>, kind: string, value: string | T): T {
  if (typeof value !== 'string') return value;
  const found = map.get(value);
  if (!found) throw new Error(`nyanpix: unknown ${kind} "${value}". Known: ${[...map.keys()].join(', ')}`);
  return found;
}
const FUR_MAP: ReadonlyMap<string, Fur> = new Map(Object.entries(FURS));

export const resolveMotion = (m: MotionId | Motion = 'sit'): Motion => find<Motion>(MOTIONS, 'motion', m);
export const resolveLook = (o: CatOptions): Look => ({
  coat: find<Coat>(COATS, 'coat', o.coat ?? 'kiji'),
  fur: find<Fur>(FUR_MAP, 'fur', o.fur ?? 'short'),
  seed: o.seed ?? 1,
  eyes: o.eyes,
  sakuraEar: o.sakuraEar,
  body: { tail: o.tail ?? ADULT.tail, ears: o.ears ?? ADULT.ears, age: o.age ?? ADULT.age },
  outline: o.outline,
});

/** One still frame, p = 0..1 through the motion. */
export function drawCat(options: CatOptions & RenderOptions & { p?: number } = {}): Frame {
  const p = options.p ?? 0;
  return renderFrame(resolveMotion(options.motion).pose(p - Math.floor(p)), resolveLook(options), options);
}

export interface PlayOptions { loop?: boolean; /** ms to blend from the current pose; default depends on how far the body has to move, 0 cuts */ fade?: number; onEnd?: () => void }

/**
 * Plays motions and blends between them. It owns no timer: the caller passes the clock in, so the
 * same class drives requestAnimationFrame, a terminal loop, a game tick or a test.
 */
export class CatPlayer {
  #motion: Motion;
  #start = 0;
  #loop = true;
  #onEnd: (() => void) | undefined;
  #from: Pose | undefined;
  #fade = 0;

  constructor(motion?: MotionId | Motion) { this.#motion = resolveMotion(motion); }
  get motion(): Motion { return this.#motion; }
  /** When the motion started, how many cycles it has done, and how far (0..1) the blend into it has come. */
  progress(now: number): { started: number; cycles: number; settled: number } {
    const t = Math.max(0, now - this.#start), cycles = t / this.#motion.duration;
    return { started: this.#start, cycles: this.#loop ? cycles : Math.min(cycles, 1), settled: this.#from && t < this.#fade ? t / this.#fade : 1 };
  }

  play(motion: MotionId | Motion, now: number, { loop = true, fade, onEnd }: PlayOptions = {}): void {
    const next = resolveMotion(motion);
    const from = this.#blended(now);
    fade ??= transitionTime(from, next.pose(0));
    this.#from = fade > 0 ? from : undefined;
    this.#motion = next; this.#start = now; this.#loop = loop; this.#fade = fade; this.#onEnd = onEnd;
  }

  /** Pose at `now` (ms, same clock as play). */
  sample(now: number): Pose {
    if (!this.#loop && now - this.#start >= this.#motion.duration) {
      const done = this.#onEnd;
      this.play(find<Motion>(MOTIONS, 'motion', this.#motion.next ?? 'sit'), now);
      done?.();
    }
    return this.#blended(now);
  }

  #blended(now: number): Pose {
    const t = Math.max(0, now - this.#start);
    const raw = t / this.#motion.duration;
    const pose = this.#motion.pose(this.#loop ? raw % 1 : Math.min(raw, 1));
    return this.#from && t < this.#fade ? transition(this.#from, pose, t / this.#fade) : pose;
  }
}
