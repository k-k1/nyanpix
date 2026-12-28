import type { CatPlayer } from './cat.ts';
import type { Motion } from './motions.ts';
import { WIDTH, blendPose, smooth, type Pose } from './pose.ts';
import { rng } from './rng.ts';

/** ms to turn around */
const TURN = 460;
/** room in front that a cat wants before it takes aim, so that the leap fits */
const LEAP = 26;

/** Facing the viewer: the same from both sides, so the picture can be mirrored here without a jump. */
const facing = (p: Pose): Pose => ({
  ...p, x: 0, hipX: 36, chestX: 36, headX: 0, headTilt: 0, faceX: 0, arch: 0, fnX: 33, ffX: 39, hnX: 34, hfX: 38, tailA: 90, tailC: 0, tailL: p.tailL * 0.7,
});

export interface Place { pose: Pose; /** left edge of the cat's frame, in canvas units (72 to a cat) */ x: number; flip: boolean }

/**
 * Carries a cat along a strip while a CatPlayer moves its legs: it advances by the motion's own `travel`, so the feet
 * stay where they land, and it turns around before it runs out of room. Same clock as the player.
 */
export class Roamer {
  #player: CatPlayer;
  #random: () => number;
  #span = 0;
  #x: number;
  #dir: 1 | -1;
  #started = -1;
  #gone = 0;
  #last: number | undefined;
  #turn: { at: number; flipped: boolean } | undefined;
  /** stride of this body, 1 for an adult */
  stride = 1;

  /** `span` is how far the left edge of the frame can move: the strip's width less one frame. */
  constructor(player: CatPlayer, span: number, { seed = 1, flip = false }: { seed?: number; flip?: boolean } = {}) {
    this.#player = player; this.#random = rng(seed ^ 0x5bd1e995); this.#dir = flip ? -1 : 1;
    this.span = span;
    this.#x = this.#random() * this.#span;
  }
  get span(): number { return this.#span; }
  set span(to: number) { this.#span = Math.max(0, to); this.#x = Math.min(this.#x, this.#span); }

  /** Where the cat is at `now`. Call it with a clock that never goes back. */
  sample(now: number): Place {
    const player = this.#player, pose = player.sample(now), motion = player.motion, { started, cycles, settled } = player.progress(now);
    const ahead = this.#dir > 0 ? this.#span - this.#x : this.#x, behind = this.#span - ahead;
    if (started !== this.#started) {
      this.#started = started; this.#gone = 0;
      const leaps = motion.id === 'hunt' || motion.id === 'pounce';
      if (leaps ? ahead < LEAP && behind > ahead : motion.travel && this.#random() < (behind / (this.#span || 1)) * 0.5) this.#turn ??= { at: now, flipped: false };
    }
    let away = 0; // 0 = side view, 1 = facing the viewer
    if (this.#turn) {
      const k = (now - this.#turn.at) / TURN;
      if (k >= 0.5 && !this.#turn.flipped) { this.#turn.flipped = true; this.#dir = this.#dir > 0 ? -1 : 1; }
      if (k >= 1) this.#turn = undefined; else away = smooth(1 - Math.abs(2 * k - 1));
    }
    const gone = distance(motion, cycles), step = (gone - this.#gone) * this.stride * smooth(settled) * (1 - away), dt = now - (this.#last ?? now);
    this.#gone = gone; this.#last = now;
    this.#x = Math.min(this.#span, Math.max(0, this.#x + step * this.#dir));
    // it still covers about a quarter of its pace while turning
    if (!this.#turn && motion.travel && motion.id !== 'pounce' && this.#span > 0) {
      const left = this.#dir > 0 ? this.#span - this.#x : this.#x;
      if (left <= Math.max(step, (step / (dt || 1)) * TURN * 0.25)) this.#turn = { at: now, flipped: false };
    }
    return { pose: away ? blendPose(pose, facing(pose), Math.min(away, 0.9999)) : pose, x: this.#x, flip: this.#dir < 0 };
  }
}

/** Canvas units covered after this many cycles. */
const distance = (motion: Motion, cycles: number) => {
  if (!motion.travel) return 0;
  const whole = Math.floor(cycles);
  return whole * motion.travel(1) + motion.travel(cycles - whole);
};

/** Splits a place into the whole pixel to draw the frame at and a pose that carries the rest, so planted feet do not shiver. */
export function onPixels({ pose, x, flip }: Place, frameWidth: number): { pose: Pose; left: number } {
  const unit = WIDTH / frameWidth, left = Math.floor(x / unit);
  return { left, pose: { ...pose, x: pose.x + (x - left * unit) * (flip ? -1 : 1) } };
}
