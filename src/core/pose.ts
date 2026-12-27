/**
 * A pose is a flat bag of numbers plus a few discrete switches. Because it is only data, any two
 * poses can be blended, which is what makes motion-to-motion transitions free.
 * The cat faces right. x/y are canvas pixels (y down); foot *Y values are height above the ground.
 */
export const WIDTH = 72;
export const HEIGHT = 56;
export const GROUND = 52;

export type Eyes = 'open' | 'wide' | 'half' | 'closed' | 'happy' | 'angry';
export type MouthShape = 'smile' | 'yawn' | 'hiss';
export type GlyphId = 'heart' | 'note' | 'z' | 'anger' | 'go' | 'ro' | 'shi' | 'ya' | 'bar' | 'dust' | 'spark' | 'ke';
export interface Effect { glyph: GlyphId; x: number; y: number }

export interface Pose {
  /** whole-cat offset */
  x: number; y: number;
  hipX: number; hipY: number; hipR: number;
  chestX: number; chestY: number; chestR: number;
  /** spine bow in px, + is up */
  arch: number;
  /** head centre relative to the chest */
  headX: number; headY: number;
  /** degrees, + is clockwise */
  headTilt: number;
  /** where the face points, in px from the head centre */
  faceX: number; faceY: number;
  /** front-near, front-far, hind-near, hind-far feet */
  fnX: number; fnY: number; ffX: number; ffY: number;
  hnX: number; hnY: number; hfX: number; hfY: number;
  /** tail: base angle (deg, 180 = straight back, 90 = up), total bend, length, half width */
  tailA: number; tailC: number; tailL: number; tailW: number;
  /** 0 = upright, 1 = flat "airplane" ears */
  ear: number;
  /** 0..1 mouth opening */
  mouth: number;
  /** 0..1 fur standing on end */
  puff: number;
  /** >0.5 draws the folded haunch */
  haunch: number;
  eyes: Eyes; mouthShape: MouthShape;
  tailFront: boolean; pawOver: boolean;
  /** the near hind leg is in front of everything, e.g. to scratch the neck */
  kickOver: boolean;
  effects: Effect[];
}

export const STAND: Pose = {
  x: 0, y: 0,
  hipX: 25, hipY: 38, hipR: 6.6, chestX: 41, chestY: 37.5, chestR: 6.2, arch: 0,
  headX: 7, headY: -9, headTilt: 0, faceX: 1, faceY: 0,
  fnX: 41, fnY: 0, ffX: 45, ffY: 0, hnX: 22, hnY: 0, hfX: 27, hfY: 0,
  tailA: 130, tailC: -60, tailL: 18, tailW: 1.7,
  ear: 0, mouth: 0, puff: 0, haunch: 0,
  eyes: 'open', mouthShape: 'smile', tailFront: false, pawOver: false, kickOver: false, effects: [],
};

export const SIT: Pose = {
  ...STAND,
  hipX: 29, hipY: 43.5, hipR: 8, chestX: 37, chestY: 36, chestR: 6, arch: 1,
  headX: 3, headY: -11, fnX: 40, ffX: 44, hnX: 34, hfX: 37,
  tailA: 185, tailC: -70, tailL: 17, haunch: 1,
};

export const LOAF: Pose = {
  ...STAND,
  hipX: 27, hipY: 44.5, hipR: 7.4, chestX: 41, chestY: 45, chestR: 6.6, arch: 1.5,
  headX: 5, headY: -9, fnX: 43, ffX: 46, hnX: 30, hfX: 32,
  tailA: 178, tailC: -30, tailL: 13, haunch: 1,
};

export const CROUCH: Pose = {
  ...STAND,
  hipY: 42, chestY: 42.5, headX: 7, headY: -7, fnX: 43, ffX: 47, hnX: 24, hfX: 28,
  tailA: 170, tailC: 20, haunch: 1,
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function blendPose(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const discrete = k < 0.5 ? a : b;
  const out: Record<string, unknown> = { ...discrete };
  for (const key of Object.keys(a) as (keyof Pose)[]) {
    const from = a[key], to = b[key];
    if (typeof from === 'number' && typeof to === 'number') out[key] = mix(from, to, k);
  }
  return out as unknown as Pose;
}

/** ms a cat needs to get from one pose to the other: a glance is quick, getting up takes a moment. */
export function transitionTime(a: Pose, b: Pose): number {
  const moved = Math.hypot(a.hipX - b.hipX, a.hipY - b.hipY) + Math.hypot(a.chestX - b.chestX, a.chestY - b.chestY)
    + Math.abs(a.fnX - b.fnX) * 0.5 + Math.abs(a.hnX - b.hnX) * 0.5 + Math.abs(a.arch - b.arch);
  return Math.min(750, 220 + moved * 22);
}

/** Like blendPose, but the feet step to their new place, one diagonal pair after the other, instead of sliding. */
export function transition(from: Pose, to: Pose, k: number): Pose {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const out = { ...blendPose(from, to, smooth(k)) };
  for (const [foot, start] of [['fn', 0], ['hf', 0.12], ['ff', 0.38], ['hn', 0.5]] as const) {
    const x = `${foot}X` as const, y = `${foot}Y` as const;
    const s = smooth(Math.min(1, Math.max(0, (k - start) / 0.5)));
    const lift = Math.min(3, Math.abs(to[x] - from[x]) * 0.6);
    out[x] = mix(from[x], to[x], s);
    out[y] = mix(from[y], to[y], s) + Math.sin(s * Math.PI) * lift;
  }
  // in mid-swing the tail is stretched out sideways; tuck it in a little
  out.tailL -= Math.sin(k * Math.PI) * Math.min(5.5, out.tailL * 0.3);
  return out;
}

export interface Key { at: number; pose?: Partial<Pose>; ease?: (k: number) => number }
export const smooth = (k: number) => k * k * (3 - 2 * k);

/** Sample a keyframe track at p (0..1). Every key is a diff against `base`, not the previous key. */
export function keyframes(base: Pose, keys: Key[], p: number): Pose {
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1]!.at <= p) i++;
  const a = keys[i]!, b = keys[i + 1];
  const from: Pose = { ...base, ...a.pose };
  if (!b) return from;
  const span = b.at - a.at;
  const k = span <= 0 ? 1 : Math.min(1, Math.max(0, (p - a.at) / span));
  return blendPose(from, { ...base, ...b.pose }, (b.ease ?? smooth)(k));
}
