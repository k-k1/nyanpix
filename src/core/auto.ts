import { MOTIONS, type Motion, type MotionId } from './motions.ts';
import type { CatPlayer } from './cat.ts';
import { rng } from './rng.ts';

/** What a cat plausibly does next: repeats before moving on, then the options with their weights. */
const HABITS: Record<MotionId, { times: readonly [number, number]; then: Partial<Record<MotionId, number>> }> = {
  sit: { times: [1, 2], then: { groom: 3, stand: 3, yawn: 2, purr: 2, scratch: 2, knead: 1, chatter: 1 } },
  stand: { times: [1, 1], then: { walk: 4, sit: 3, nuzzle: 2, stretch: 2, sneak: 1.5, hunt: 1, hiss: 0.5 } },
  walk: { times: [3, 7], then: { stand: 3, sit: 2, run: 2, sneak: 1.5, nuzzle: 1 } },
  run: { times: [4, 10], then: { walk: 4, stand: 1, 'yanno-step': 1 } },
  yawn: { times: [1, 1], then: { sit: 2, purr: 2, stretch: 2, sleep: 1 } },
  groom: { times: [1, 2], then: { sit: 3, yawn: 1 } },
  stretch: { times: [1, 1], then: { stand: 1, walk: 2, sit: 1 } },
  hiss: { times: [1, 1], then: { threaten: 3, stand: 1 } },
  threaten: { times: [1, 1], then: { 'yanno-step': 3, stand: 1 } },
  'yanno-step': { times: [1, 2], then: { run: 2, threaten: 1, stand: 1 } },
  nuzzle: { times: [1, 3], then: { sit: 2, stand: 1, purr: 1 } },
  purr: { times: [2, 3], then: { sleep: 3, sit: 1, knead: 1 } },
  knead: { times: [4, 7], then: { purr: 2, sit: 1 } },
  sleep: { times: [2, 4], then: { yawn: 3, stretch: 1 } },
  scratch: { times: [1, 2], then: { sit: 2, groom: 2, stand: 1 } },
  sneak: { times: [1, 3], then: { hunt: 4, stand: 1, run: 1 } },
  chatter: { times: [1, 2], then: { hunt: 2, sit: 2 } },
  // a wiggle always ends in the leap
  hunt: { times: [1, 2], then: { pounce: 1 } },
  pounce: { times: [1, 1], then: { run: 2, sit: 1, stand: 1, 'yanno-step': 1 } },
};

export interface AutoOptions {
  /** motions it never chooses; at least one has to be left */
  exclude?: readonly string[];
  /** canvas units it can walk along (see `Roamer`): it goes places more often, and further the more there is */
  span?: number;
}

/** The names, checked, and the motion to start from: `motion` itself unless it is one of them. */
export function startWithout(motion: Motion, exclude: readonly string[] = []): Motion {
  for (const id of exclude) if (!MOTIONS.has(id)) throw new Error(`nyanpix: unknown motion "${id}" to exclude. Known: ${[...MOTIONS.keys()].join(', ')}`);
  if (!exclude.includes(motion.id)) return motion;
  const first = [...MOTIONS.values()].find((m) => !exclude.includes(m.id));
  if (!first) throw new Error('nyanpix: every motion is excluded, so the cat has nothing left to do');
  return first;
}

/** With somewhere to go, a cat gets up and walks again after this many other motions. */
const RESTLESS = 2;
/** none of the last this-many motions is chosen again */
const MEMORY = 4;

/**
 * Lets a cat choose its own motions. Call `update` with the same clock as the player before sampling.
 * The same seed and starting motion always give the same sequence.
 */
export class AutoCat {
  #player: CatPlayer;
  #until: number | undefined;
  #scheduled: Motion | undefined;
  #random: () => number;
  /** the latest motions, current one included */
  #recent: string[] = [];

  #exclude: readonly string[];
  /** see AutoOptions */
  span: number;

  constructor(player: CatPlayer, seed = 1, { exclude = [], span = 0 }: AutoOptions = {}) {
    startWithout(MOTIONS.get('sit')!, exclude); // for its checks
    this.#player = player; this.#random = rng(seed); this.#exclude = exclude; this.span = span;
  }

  #goes(id: string) { return this.span > 0 && !!MOTIONS.get(id)?.travel; }

  /** Weighted choice among what this motion leads to, skipping anything done recently. Nothing if there is no other motion. */
  #choose(current: Motion): Motion | undefined {
    const allowed = (id: string) => MOTIONS.has(id) && !this.#exclude.includes(id);
    const fresh = (options: Partial<Record<string, number>>) =>
      (Object.entries(options) as [string, number][]).filter(([id]) => allowed(id) && !(this.#goes(id) ? this.#recent.slice(-RESTLESS) : this.#recent).includes(id))
        .map(([id, weight]): [string, number] => [id, this.#goes(id) ? weight * 2.5 : weight]);
    const follow = (id: string) => (HABITS as Record<string, { then: Partial<Record<string, number>> } | undefined>)[id]?.then ?? { [MOTIONS.get(id)?.next ?? 'sit']: 1 };
    const direct = current.id in HABITS ? follow(current.id) : { [current.next ?? 'sit']: 1 };
    let options = fresh(direct);
    // everything nearby was just done: look one step further, then anywhere
    if (!options.length) options = Object.keys(direct).flatMap((id) => fresh(follow(id)));
    if (!options.length) options = [...MOTIONS.keys()].filter((id) => allowed(id) && !this.#recent.includes(id)).map((id) => [id, 1]);
    // few motions left: the one done longest ago
    if (!options.length) options = this.#recent.filter((id) => allowed(id) && id !== current.id).slice(0, 1).map((id) => [id, 1]);
    if (!options.length) return undefined;
    let pick = this.#random() * options.reduce((sum, [, w]) => sum + w, 0);
    return MOTIONS.get((options.find(([, w]) => (pick -= w) < 0) ?? options[0]!)[0])!;
  }

  #schedule(motion: Motion, start: number) {
    const habit = HABITS[motion.id as MotionId] as (typeof HABITS)[MotionId] | undefined;
    this.#recent = [...this.#recent, motion.id].slice(-MEMORY);
    const [lo, hi] = habit?.times ?? [1, 1];
    let times = lo + Math.floor(this.#random() * (hi - lo + 1));
    // on a strip, a good part of its length, but not for ever
    if (this.#goes(motion.id) && motion.id !== 'pounce') times = Math.max(1, Math.round(Math.min((this.span * (0.3 + this.#random() * 0.6)) / motion.travel!(1), 9000 / motion.duration)));
    this.#until = this.#exclude.includes(motion.id) ? start : start + motion.duration * times;
    this.#scheduled = motion;
  }

  /** Always leaves at the end of a cycle, so a yawn is never cut short. Returns the new motion when it changes. */
  update(now: number): Motion | undefined {
    const current = this.#player.motion;
    if (this.#until === undefined || this.#scheduled !== current) this.#schedule(current, now);
    if (now < this.#until!) return undefined;
    const next = this.#choose(current);
    if (!next) { this.#schedule(current, now); return undefined; }
    this.#player.play(next, now);
    this.#schedule(next, now);
    return next;
  }
}
