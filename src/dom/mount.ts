import { AutoCat } from '../core/auto.ts';
import { CatPlayer, resolveLook, resolveMotion } from '../core/cat.ts';
import { encodeCat, parseCat, rollCat, type CatSettings } from '../core/code.ts';
import type { Motion } from '../core/motions.ts';
import { rng } from '../core/rng.ts';
import { frameSize, renderFrame, type Look } from '../core/render.ts';

export type CatView = CatSettings & {
  /** a string from encodeCat; any other option given here overrides what it says */
  code?: string;
  /** CSS pixels per cat pixel; whole numbers stay crisp */
  scale?: number;
  /** animation steps per second; low on purpose, it reads as pixel art */
  fps?: number;
  /** false plays the motion once, calls onMotionEnd, then moves to the motion's `next` */
  loop?: boolean;
  paused?: boolean;
  onMotionEnd?: () => void;
  /** called with the motion id each time an `auto` cat moves on */
  onMotionChange?: (id: string) => void;
};

export function withCode<T extends CatView>(view: T): T {
  if (!view.code) return view;
  const given = Object.fromEntries(Object.entries(view).filter(([, v]) => v !== undefined));
  return { ...parseCat(view.code), ...given } as T;
}

export function describe(view: CatView): { width: number; height: number; label: string } {
  const v = withCode(view), size = frameSize(v.width);
  // a random part is only known once mounted, so the name leaves it out (and server and client agree)
  const coatName = v.coat === 'random' ? '' : resolveLook({ coat: v.coat }).coat.label.en;
  const motionName = v.auto || v.motion === 'random' ? '' : resolveMotion(v.motion).label.en;
  const coat = !coatName ? 'cat' : /\bcat$/i.test(coatName) ? coatName : `${coatName} cat`;
  const motion = motionName ? `: ${motionName}` : '';
  const label = `${coat}${motion}`;
  return { ...size, label: label[0]!.toUpperCase() + label.slice(1) };
}

/** Animate a cat on a canvas. Off-screen cats stop, and reduced-motion users get a still. */
export function mountCat(canvas: HTMLCanvasElement, initial: CatView = {}) {
  const ctx = canvas.getContext('2d');
  const player = new CatPlayer();
  const roll = Math.floor(Math.random() * 2 ** 32); // random parts stay the same cat for as long as it is mounted
  let view: ReturnType<typeof rollCat<CatView>>, look: Look, motion: Motion | undefined, loop = true, auto: AutoCat | undefined, autoSeed: number | undefined;
  let clock = 0, raf = 0, last = 0, due = 0, visible = typeof IntersectionObserver !== 'function';
  const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const draw = () => {
    const changed = auto?.update(clock);
    if (changed) view.onMotionChange?.(changed.id);
    const f = renderFrame(player.sample(clock), look, view);
    if (canvas.width !== f.width) canvas.width = f.width;
    if (canvas.height !== f.height) canvas.height = f.height;
    ctx?.putImageData(new ImageData(f.data, f.width, f.height), 0, 0);
  };
  const tick = (now: number) => {
    raf = 0;
    const dt = Math.max(0, Math.min(now - last, 250)); // do not jump after a background tab returns, or go backwards
    due += dt;
    last = now;
    const fps = Number.isFinite(view.fps) && view.fps! > 0 ? view.fps! : 12;
    const speed = Number.isFinite(view.speed) && view.speed! >= 0 ? view.speed! : 1;
    if (due >= 1000 / fps) { clock += due * speed; due = 0; draw(); }
    if (visible && !view.paused && !reducedMotion()) raf = requestAnimationFrame(tick);
  };
  const run = () => {
    if (!visible || view.paused || reducedMotion()) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      return;
    }
    if (raf) return; // keep the running loop intact across prop updates
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const update = (next: CatView) => {
    view = rollCat(withCode(next), rng(roll));
    look = resolveLook(view);
    const to = resolveMotion(view.motion), wantLoop = view.auto || (view.loop ?? true);
    const seed = view.auto ? look.seed : undefined, restart = seed !== autoSeed;
    if (to !== motion || wantLoop !== loop || (restart && player.motion !== to)) {
      player.play(to, clock, { loop: wantLoop, onEnd: () => view.onMotionEnd?.(), ...(motion ? {} : { fade: 0 }) });
      motion = to; loop = wantLoop;
      if (auto) auto = new AutoCat(player, seed);
    }
    if (restart) { auto = seed === undefined ? undefined : new AutoCat(player, seed); autoSeed = seed; }
    draw(); run();
  };
  update(initial);
  const seen = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => { visible = entries.at(-1)!.isIntersecting; run(); })
    : undefined;
  seen?.observe(canvas);
  return {
    update,
    /** the code of the cat on screen, with random parts settled */
    code: () => encodeCat(view),
    destroy() { seen?.disconnect(); if (raf) { cancelAnimationFrame(raf); raf = 0; } },
  };
}
