import { AutoCat, startWithout } from '../core/auto.ts';
import { CatPlayer, resolveLook, resolveMotion } from '../core/cat.ts';
import { encodeCat, parseCat, rollCat, type CatSettings } from '../core/code.ts';
import { PROPORTIONS } from '../core/body.ts';
import { type Motion, type MotionId } from '../core/motions.ts';
import { WIDTH } from '../core/pose.ts';
import { Roamer, onPixels } from '../core/roam.ts';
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
  /** room to walk around in: CSS pixels across, or 'fill' for all the width there is. The cat chooses its own motions unless `auto` is false */
  roam?: number | 'fill';
  /** makes an `auto` cat do the same things in the same order every time; without it each mount is different. `seed` is only about markings */
  autoSeed?: number;
  /** motions an `auto` cat never chooses */
  exclude?: readonly MotionId[];
  onMotionEnd?: () => void;
  /** the canvas cannot be drawn on, for example because the browser is out of canvas memory; called once, to show something else instead */
  onError?: (error: Error) => void;
  /** called with the motion id each time an `auto` cat moves on */
  onMotionChange?: (id: string) => void;
};

export function withCode<T extends CatView>(view: T, still = false): T {
  const auto = view.auto ?? (view.roam ? true : undefined); // a code says whether its cat is auto; roaming goes first
  const motion = view.motion ?? (view.roam && auto ? (still ? 'sit' : 'walk') : undefined); // sets off at once, whatever the code starts with; a still is better seated than in mid-step
  if (!view.code) return auto === view.auto && motion === view.motion ? view : { ...view, auto, motion };
  const given = Object.fromEntries(Object.entries({ ...view, auto, motion }).filter(([, v]) => v !== undefined));
  return { ...parseCat(view.code), ...given } as T;
}

/** Dots across the canvas: one frame, or as many as fit the strip. */
const stripWidth = (view: CatView, frame: number, room = view.roam) => (typeof room === 'number' ? Math.max(frame, Math.floor(room / (view.scale && view.scale > 0 ? view.scale : 4)) || 0) : frame);

/** For roam: 'fill'. The canvas follows its container and shows its dots at their size, whatever the width; at most part of one is cut off. */
export const FILL = { width: '100%', objectFit: 'cover', objectPosition: 'left bottom' } as const;

export function describe(view: CatView): { width: number; height: number; label: string } {
  const v = withCode(view), size = frameSize(v.width);
  // a random part is only known once mounted, so the name leaves it out (and server and client agree)
  const coatName = v.coat === 'random' ? '' : resolveLook({ coat: v.coat }).coat.label.en;
  const motionName = v.auto || v.motion === 'random' ? '' : resolveMotion(v.motion).label.en;
  const coat = !coatName ? 'cat' : /\bcat$/i.test(coatName) ? coatName : `${coatName} cat`;
  const motion = motionName ? `: ${motionName}` : '';
  const label = `${coat}${motion}`;
  return { width: stripWidth(v, size.width), height: size.height, label: label[0]!.toUpperCase() + label.slice(1) };
}

/** Animate a cat on a canvas. Off-screen cats stop, and reduced-motion users get a still. */
export function mountCat(canvas: HTMLCanvasElement, initial: CatView = {}) {
  const ctx = canvas.getContext('2d');
  const player = new CatPlayer();
  const roll = Math.floor(Math.random() * 2 ** 32); // random parts stay the same cat for as long as it is mounted
  let view: ReturnType<typeof rollCat<CatView>>, look: Look, motion: Motion | undefined, loop = true, auto: AutoCat | undefined, autoSeed: number | undefined, avoided = '', roamer: Roamer | undefined;
  let clock = 0, raf = 0, last = 0, due = 0, visible = typeof IntersectionObserver !== 'function', destroyed = false, asGiven = initial;
  const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), reducedMotion = () => !!preference?.matches;

  const strip = (frame: number) => stripWidth(view, frame, view.roam === 'fill' ? canvas.clientWidth : view.roam);
  /** how far the frame can move, in canvas units */
  const span = () => { const { width } = frameSize(view.width); return view.roam ? ((strip(width) - width) * WIDTH) / width : 0; };
  const draw = () => {
    const changed = auto?.update(clock);
    if (changed) view.onMotionChange?.(changed.id);
    const place = roamer?.sample(clock), frame = frameSize(view.width).width;
    const at = place ? onPixels(place, frame) : { pose: player.sample(clock), left: 0 }, width = strip(frame) + (view.roam === 'fill' ? 1 : 0);
    const f = renderFrame(at.pose, look, place ? { ...view, flip: place.flip } : view);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== f.height) canvas.height = f.height;
    if (place) ctx?.clearRect(0, 0, width, f.height);
    ctx?.putImageData(new ImageData(f.data, f.width, f.height), at.left, 0);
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
    if (destroyed || !ctx) return;
    if (!visible || view.paused || reducedMotion()) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      return;
    }
    if (raf) return; // keep the running loop intact across prop updates
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const update = (next: CatView) => {
    asGiven = next;
    view = rollCat(withCode(next, reducedMotion()), rng(roll));
    look = resolveLook(view);
    const asked = resolveMotion(view.motion), exclude = view.exclude ?? [];
    const to = view.auto ? startWithout(asked, exclude) : asked, wantLoop = view.auto || (view.loop ?? true);
    const seed = view.auto ? (view.autoSeed ?? roll) : undefined, restart = seed !== autoSeed;
    const habits = () => new AutoCat(player, seed, { exclude, span: span() });
    if (to !== motion || wantLoop !== loop || (restart && player.motion !== to)) {
      player.play(to, clock, { loop: wantLoop, onEnd: () => view.onMotionEnd?.(), ...(motion && !reducedMotion() ? {} : { fade: 0 }) });
      motion = to; loop = wantLoop;
      if (auto) auto = habits();
    }
    if (restart) { auto = seed === undefined ? undefined : habits(); autoSeed = seed; }
    else if (auto && avoided !== exclude.join()) auto = habits(); // carries on from the motion on screen, unless that is now excluded
    avoided = exclude.join();
    if (!view.roam) roamer = undefined;
    else {
      roamer ??= new Roamer(player, span(), { seed: view.autoSeed ?? roll, flip: view.flip });
      if (roamer.span !== span()) { roamer.span = span(); if (auto) auto.span = span(); }
      roamer.stride = PROPORTIONS[look.body.age].torso;
    }
    draw(); run();
  };
  update(initial);
  if (!ctx) initial.onError?.(new Error('nyanpix: this canvas has no 2d context'));
  const preferenceChanged = () => update(asGiven);
  preference?.addEventListener?.('change', preferenceChanged);
  const seen = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => { visible = entries.at(-1)!.isIntersecting; run(); })
    : undefined;
  seen?.observe(canvas);
  const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (view.roam !== 'fill' || !roamer || roamer.span === span()) return;
    roamer.span = span();
    if (auto) auto.span = span();
    draw();
  }) : undefined;
  resized?.observe(canvas);
  return {
    update,
    /** the code of the cat on screen, with random parts settled */
    code: () => encodeCat(view),
    destroy() { destroyed = true; preference?.removeEventListener?.('change', preferenceChanged); seen?.disconnect(); resized?.disconnect(); if (raf) { cancelAnimationFrame(raf); raf = 0; } },
  };
}
