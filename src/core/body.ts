import { GROUND, WIDTH, type Pose } from './pose.ts';

/** Build: geometry that belongs to the individual, not to the motion. Any motion works with any build. */
export interface Body {
  /** kinked = the bent tip common in Japanese cats, bob = a pompom */
  tail: 'long' | 'short' | 'bob' | 'kinked';
  ears: 'upright' | 'folded';
  age: 'adult' | 'kitten';
}
export const ADULT: Body = { tail: 'long', ears: 'upright', age: 'adult' };

/** torso and leg length, head size, leg thickness: a kitten is small with a big head */
export const PROPORTIONS = {
  adult: { torso: 1, head: 1, limb: 1 },
  kitten: { torso: 0.72, head: 0.9, limb: 0.86 },
} as const;

/** Refit a pose, which motions write for an adult long-tailed cat, to this body. */
export function fitPose(pose: Pose, body: Body): Pose {
  const { torso: t } = PROPORTIONS[body.age];
  const p = { ...pose };
  if (t !== 1) {
    const cx = WIDTH / 2, near = (1 + t) / 2;
    for (const k of ['hipX', 'chestX', 'fnX', 'ffX', 'hnX', 'hfX'] as const) p[k] = cx + (p[k] - cx) * t;
    for (const k of ['hipY', 'chestY'] as const) p[k] = GROUND - (GROUND - p[k]) * t;
    for (const k of ['hipR', 'chestR', 'arch', 'headX'] as const) p[k] *= t;
    // the head stays big, so it sits higher and a raised paw reaches further
    for (const k of ['headY', 'tailW', 'fnY', 'ffY', 'hnY', 'hfY'] as const) p[k] *= near;
    p.tailL *= 0.66;
    p.effects = p.effects.map((e) => ({ ...e, x: cx + (e.x - cx) * near, y: e.y > 45 ? e.y : GROUND - (GROUND - e.y) * near }));
  }
  if (body.tail === 'short') p.tailL *= 0.5;
  if (body.tail === 'bob') { p.tailL *= 0.27; p.tailW += 1; }
  return p;
}
