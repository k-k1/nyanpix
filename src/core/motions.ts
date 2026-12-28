import { CROUCH, LOAF, SIT, STAND, keyframes, smooth, type Effect, type GlyphId, type Pose } from './pose.ts';

export interface Motion {
  id: string;
  label: { ja: string; en: string };
  /** ms for one cycle */
  duration: number;
  /** p runs 0..1 and wraps, so pose(0) must continue from pose(1) */
  pose(p: number): Pose;
  /** where to go after playing once; default 'sit' */
  next?: string;
  /** how far forward the cat gets by p, when it has somewhere to go (`Roamer`); travel(0) is 0 and travel(1) one whole cycle */
  travel?(p: number): number;
}
export const defineMotion = <const T extends Motion>(motion: T): T => motion;

const TAU = Math.PI * 2;
const wave = (p: number, cycles = 1, phase = 0) => Math.sin(TAU * (p * cycles + phase));
const wrap = (p: number) => p - Math.floor(p);
const between = (p: number, a: number, b: number) => p >= a && p < b;
/** `count` copies of a glyph drifting upward, evenly staggered over the cycle */
const rising = (p: number, glyphs: GlyphId[], x: number, y: number, rise = 12, dx = 5): Effect[] =>
  glyphs.flatMap((glyph, i) => {
    const k = wrap(p - i / glyphs.length);
    return k < 0.72 ? [{ glyph, x: x + i * dx + Math.sin(k * 9) * 1.2, y: y - k * rise }] : [];
  });
/** one foot of a walk cycle: on the ground for 60% of it, then swung forward */
const stride = (p: number, reach: number, lift: number) => {
  const k = wrap(p);
  if (k < 0.6) return { dx: reach * (1 - (2 * k) / 0.6), h: 0 };
  const s = (k - 0.6) / 0.4;
  return { dx: reach * (2 * s - 1), h: Math.sin(s * Math.PI) * lift };
};
/** A planted foot slides back over `2 * reach` in 60% of a cycle; going forward at that pace keeps it in place. */
const pace = (reach: number) => (2 * reach) / 0.6;
/** 0 before a, 1 after b */
const ramp = (p: number, a: number, b: number) => smooth(Math.min(1, Math.max(0, (p - a) / (b - a))));

const ARCHED: Pose = {
  ...STAND, hipX: 27, hipY: 37, chestX: 42, chestY: 37, hipR: 6, chestR: 5.8, arch: 7.5, headX: 8, headY: -5, puff: 1, ear: 0.75,
  hnX: 26, hfX: 30, fnX: 40, ffX: 43, tailA: 112, tailC: -45, tailL: 19, eyes: 'angry', mouthShape: 'hiss',
};

/** low to the ground, hips a little higher than the shoulders */
const STALK: Pose = {
  ...CROUCH, hipX: 26, hipY: 41, chestX: 42, chestY: 45, chestR: 5.8, headX: 7.5, headY: -4.5, faceY: 0.5, eyes: 'wide',
  hnX: 25, hfX: 29, fnX: 45, ffX: 49, tailA: 176, tailC: 14, tailL: 14.5,
};
/** side-to-side rump shimmy; `amount` 0..1 */
const wiggle = (pose: Pose, s: number, amount: number): Pose => ({
  ...pose, hipX: pose.hipX + s * 2.6 * amount, hipY: pose.hipY - (1.4 + Math.abs(s) * 1.4) * amount, arch: pose.arch + s * 1.1 * amount,
  hnX: pose.hnX + s * 1.4 * amount, hfX: pose.hfX - s * 1.4 * amount,
  hnY: Math.max(0, s) * 2.8 * amount, hfY: Math.max(0, -s) * 2.8 * amount,
  tailA: pose.tailA - 6 * amount - s * 8 * amount, tailC: pose.tailC + s * 38 * amount,
});

const list = [
  defineMotion({
    id: 'sit', label: { ja: 'おすわり', en: 'Sit' }, duration: 4000,
    pose: (p) => ({
      ...SIT, chestY: SIT.chestY + wave(p, 2) * 0.35, tailC: -70 + wave(p, 1) * 45,
      ear: between(p, 0.62, 0.66) ? 0.4 : 0,
      eyes: between(p, 0.4, 0.44) || between(p, 0.86, 0.89) ? 'closed' : 'open',
    }),
  }),
  defineMotion({
    id: 'walk', label: { ja: '歩く', en: 'Walk' }, duration: 900, next: 'stand', travel: (p) => p * pace(5),
    pose: (p) => {
      const [hn, fn, hf, ff] = [0, 0.25, 0.5, 0.75].map((o) => stride(p + o, 5, 3)) as [Foot, Foot, Foot, Foot];
      return {
        ...STAND, hipY: STAND.hipY + wave(p, 2) * 0.5, chestY: STAND.chestY + wave(p, 2, 0.25) * 0.5, headY: STAND.headY + wave(p, 2, 0.4) * 0.5,
        hnX: 24 + hn.dx, hnY: hn.h, fnX: 41 + fn.dx, fnY: fn.h, hfX: 26 + hf.dx, hfY: hf.h, ffX: 43 + ff.dx, ffY: ff.h,
        tailA: 125 + wave(p) * 8, tailC: -60 + wave(p, 1, 0.2) * 25,
      };
    },
  }),
  defineMotion({
    id: 'stand', label: { ja: '立つ', en: 'Stand' }, duration: 3200,
    pose: (p) => ({ ...STAND, chestY: STAND.chestY + wave(p, 2) * 0.3, tailC: -60 + wave(p) * 35, eyes: between(p, 0.5, 0.55) ? 'closed' : 'open' }),
  }),
  defineMotion({
    id: 'run', label: { ja: '走る', en: 'Run' }, duration: 460, next: 'stand', travel: (p) => p * 42,
    pose: (p) => {
      const ext = Math.cos(TAU * p); // 1 = stretched out, -1 = gathered
      return {
        ...STAND, y: -Math.max(0, ext) * 2.5, hipX: 24 - ext * 1.5, chestX: 41 + ext * 2, hipY: 38 - wave(p) * 1.2, chestY: 38.5 + wave(p) * 1.2,
        arch: 1 - ext * 2.2, headX: 8, headY: -6, faceX: 2,
        fnX: 42 + ext * 10, ffX: 45 + ext * 10, fnY: p > 0.5 ? -wave(p) * 5 : 0, ffY: p > 0.5 ? -wave(p) * 6 : 0,
        hnX: 26 - ext * 11, hfX: 29 - ext * 11, hnY: p < 0.5 ? wave(p) * 4 : 0, hfY: p < 0.5 ? wave(p) * 5 : 0,
        tailA: 165 + wave(p) * 10, tailC: -20 + wave(p, 1, 0.3) * 25, tailL: 11.5, ear: 0.3,
        effects: between(p, 0.1, 0.6) ? [{ glyph: 'dust', x: 22 - (p - 0.1) * 16, y: 49 }] : [],
      };
    },
  }),
  defineMotion({
    id: 'yawn', label: { ja: 'あくび', en: 'Yawn' }, duration: 3600,
    pose: (p) => {
      const open = { headY: -12, headX: 2.5, headTilt: -14, mouth: 1, ear: 0.35, eyes: 'closed', mouthShape: 'yawn', faceY: -2 } as const;
      return keyframes(SIT, [
        { at: 0 }, { at: 0.16, pose: { eyes: 'half' } }, { at: 0.24, pose: { headY: -10.5, eyes: 'half', mouthShape: 'yawn' } },
        { at: 0.42, pose: open }, { at: 0.62, pose: { ...open, headTilt: -17 } },
        { at: 0.74, pose: { headY: -10, eyes: 'closed', mouthShape: 'yawn' } }, { at: 0.86, pose: { eyes: 'half' } }, { at: 1 },
      ], p);
    },
  }),
  defineMotion({
    id: 'groom', label: { ja: '顔を洗う', en: 'Wash face' }, duration: 4200,
    pose: (p) => {
      const lifted: Pose = { ...SIT, pawOver: true, eyes: 'closed', headTilt: 6, headY: -10 };
      if (p < 0.08 || p > 0.93) {
        const k = p < 0.08 ? p / 0.08 : (1 - p) / 0.07;
        return { ...keyframes(SIT, [{ at: 0 }, { at: 1, pose: { ...lifted, fnX: 45, fnY: 17 } }], k), pawOver: k > 0.3 };
      }
      if (p < 0.4) { // lick the paw
        const lick = wave((p - 0.08) / 0.32, 4);
        return { ...lifted, fnX: 45, fnY: 17 + lick * 0.8, headY: -9.5 + lick * 0.6, mouth: lick > 0 ? 0.3 : 0 };
      }
      const rub = (p - 0.4) / 0.53; // ear-to-cheek strokes
      return { ...lifted, fnX: 45.5 + wave(rub, 3, 0.25) * 1.2, fnY: 23 - Math.cos(TAU * rub * 3) * 5, headTilt: 9 + wave(rub, 3) * 6, ear: 0.2 + 0.2 * wave(rub, 3) };
    },
  }),
  defineMotion({
    id: 'stretch', label: { ja: '伸びる', en: 'Stretch' }, duration: 4200, next: 'stand',
    pose: (p) => {
      const bow = { chestX: 43, chestY: 45, hipY: 36, hipX: 25, arch: -2.5, headX: 6, headY: -6, fnX: 53, ffX: 56, tailA: 100, tailC: -30, eyes: 'happy', ear: 0.3 } as const;
      const back = { hipX: 27, chestX: 45, chestY: 35.5, hipY: 39, arch: -1.5, headX: 7, headY: -9, headTilt: -10, fnX: 44, ffX: 48, hnX: 11, hnY: 1, tailA: 150, tailC: -30, eyes: 'closed' } as const;
      return keyframes(STAND, [
        { at: 0 }, { at: 0.2, pose: bow }, { at: 0.3, pose: { ...bow, fnX: 55, ffX: 58, hipY: 35 } }, { at: 0.42, pose: bow },
        { at: 0.6, pose: back }, { at: 0.75, pose: { ...back, hnX: 9, headTilt: -14 } }, { at: 0.92 }, { at: 1 },
      ], p);
    },
  }),
  defineMotion({
    id: 'hiss', label: { ja: 'シャー', en: 'Hiss' }, duration: 2200, next: 'threaten',
    pose: (p) => {
      const on = between(p, 0.22, 0.78), shake = on ? wave(p, 14) * 0.5 : 0;
      const base = { ...CROUCH, ear: 1, eyes: 'angry', mouthShape: 'hiss', puff: 0.55, tailC: 60, tailL: 14 } as const;
      const lunge = { headX: 9.5, headY: -6, mouth: 1, x: 1 + shake } as const;
      const pose = keyframes(base, [{ at: 0 }, { at: 0.14, pose: { headX: 5, x: -2 } }, { at: 0.24, pose: lunge }, { at: 0.74, pose: lunge }, { at: 0.9 }, { at: 1 }], p);
      const effects: Effect[] = [];
      if (on) {
        effects.push({ glyph: 'shi', x: 45, y: 10 });
        if (p > 0.3) effects.push({ glyph: 'ya', x: 53, y: 12 });
        if (p > 0.38) effects.push({ glyph: 'bar', x: 59, y: 13 });
      }
      return { ...pose, effects };
    },
  }),
  defineMotion({
    id: 'threaten', label: { ja: '威嚇', en: 'Halloween cat' }, duration: 2400,
    pose: (p) => ({
      ...ARCHED, x: wave(p, 24) * 0.35, arch: 7.5 + wave(p) * 0.7, tailC: -45 + wave(p, 2) * 14,
      mouth: 0.45 + wave(p, 2) * 0.12, headY: -5 + wave(p) * 0.6,
      effects: between(p, 0.15, 0.75) ? [{ glyph: 'anger', x: 60, y: 17 + (between(p, 0.4, 0.5) ? 1 : 0) }] : [],
    }),
  }),
  defineMotion({
    id: 'yanno-step', label: { ja: 'やんのかステップ', en: 'Crab walk' }, duration: 1900, next: 'threaten',
    // four stiff-legged sideways hops: two out, two back
    pose: (p) => {
      const t = wrap(p), hop = wrap(t * 4), air = hop < 0.6 ? Math.sin((hop / 0.6) * Math.PI) : 0;
      const step = Math.floor(t * 4), glide = Math.min(1, hop / 0.6);
      const stops = [-6, 0, 6, 0, -6];
      const land = hop >= 0.6 ? Math.sin(((hop - 0.6) / 0.4) * Math.PI) : 0;
      const spread = air * 2;
      return {
        ...ARCHED, x: stops[step]! + (stops[step + 1]! - stops[step]!) * glide, y: -air * 7, arch: 7.5 + air - land,
        hipY: 37 + land * 1.4, chestY: 37 + land * 1.4, headTilt: 10 + wave(t, 2) * 4, headY: -5, ear: 0.6, eyes: 'wide',
        hnX: 26 - spread, hfX: 30 - spread, fnX: 40 + spread, ffX: 43 + spread, tailC: -45 + air * 40,
        effects: hop >= 0.6 && hop < 0.82 ? [{ glyph: 'dust', x: 17 + stops[step + 1]!, y: 49 }, { glyph: 'dust', x: 49 + stops[step + 1]!, y: 49 }] : [],
      };
    },
  }),
  defineMotion({
    id: 'nuzzle', label: { ja: '甘える', en: 'Nuzzle' }, duration: 2600, next: 'stand',
    pose: (p) => ({
      ...STAND, chestX: 41 + wave(p) * 1.5, hipX: 25 + wave(p) * 1, headX: 7.5 + wave(p) * 1.5, headY: -7.5 + wave(p, 1, 0.25) * 2.5,
      headTilt: 8 + wave(p, 1, 0.1) * 14, eyes: 'happy', ear: 0.2, tailA: 100, tailC: -15 + wave(p, 2) * 14, tailL: 19,
      effects: rising(p, ['heart', 'heart'], 55, 19, 13, 6),
    }),
  }),
  defineMotion({
    id: 'purr', label: { ja: 'ゴロゴロ', en: 'Purr' }, duration: 2400,
    pose: (p) => ({
      ...LOAF, x: wave(p, 20) * 0.3, chestR: LOAF.chestR + wave(p) * 0.3, headY: -9 + wave(p) * 0.5, eyes: 'happy', tailC: -30 + wave(p) * 20,
      effects: rising(p, ['go', 'ro', 'go', 'ro'], 3, 31, 14, 8),
    }),
  }),
  defineMotion({
    id: 'knead', label: { ja: 'ふみふみ', en: 'Make biscuits' }, duration: 1700,
    // like working dough: lean in and push one paw away along the ground, then drag it back while the other pushes
    pose: (p) => {
      const push = wave(p), lean = push * push; // +1 = near paw fully pushed out, -1 = far paw
      const returning = wave(p, 1, 0.25); // < 0 while the near paw comes back
      return {
        ...CROUCH, hipX: 25 + lean * 0.8, hipY: 42.5 - lean * 0.6, hipR: 7.4, arch: 2 - lean, hnX: 29, hfX: 32,
        chestX: 38.5 + lean * 2, chestY: 41.5 + lean * 1.6,
        headX: 6, headY: -5 + lean * 0.8, headTilt: 6 + push * 5, faceY: 0.6, eyes: 'closed', ear: 0.3,
        fnX: 48 + push * 4.5, fnY: Math.max(0, -returning) * 1.6, ffX: 51 - push * 4.5, ffY: Math.max(0, returning) * 1.6,
        tailA: 172, tailC: -50 + wave(p) * 16, tailL: 15,
        effects: rising(p, ['note'], 57, 27, 10),
      };
    },
  }),
  defineMotion({
    id: 'sleep', label: { ja: 'ねむる', en: 'Sleep' }, duration: 4000,
    pose: (p) => ({
      ...LOAF, hipX: 28, hipY: 44 - wave(p) * 0.4, hipR: 7.8 + wave(p) * 0.3, chestX: 40, chestY: 45.5, headX: 5, headY: -1, headTilt: 8, eyes: 'closed',
      fnX: 40, ffX: 42, tailFront: true, tailA: 250, tailC: 130, tailL: 22, ear: 0.15,
      effects: rising(p, ['z', 'z'], 52, 34, 16, 6),
    }),
  }),
  defineMotion({
    id: 'scratch', label: { ja: '首をかく', en: 'Scratch' }, duration: 2600,
    pose: (p) => {
      const lean = { chestX: 39.5, chestY: 37.5, hipX: 28, headX: 5, headY: -8, headTilt: 26, faceY: 0.5, eyes: 'closed', ear: 0.45, tailC: -20, tailL: 12.5, kickOver: true, hnX: 37.5, hnY: 18.5 } as const;
      const pose = keyframes(SIT, [{ at: 0 }, { at: 0.14, pose: lean }, { at: 0.8, pose: lean }, { at: 0.94 }, { at: 1 }], p);
      if (!between(p, 0.14, 0.8)) return pose;
      const k = (p - 0.14) / 0.66, s = wave(k, 5); // ~3 strokes/s so each kick reads clearly at 12 fps
      return { ...pose, hnX: 37.5 + s * 1.4, hnY: 18.5 + s * 3.6, headTilt: 26 - s * 3.5, headX: 5 + s * 0.6, chestX: 39.5 + s * 0.3, ear: 0.45 + Math.max(0, s) * 0.35 };
    },
  }),
  defineMotion({
    id: 'sneak', label: { ja: '忍び足', en: 'Sneak' }, duration: 3400, next: 'stand', travel: (p) => (p - wave(p, 2) * 0.075) * pace(5),
    // slow steps with two frozen, nervous moments per cycle
    pose: (p) => {
      const q = p - wave(p, 2) * 0.075, still = (1 + Math.cos(TAU * p * 2)) / 2;
      const [hn, fn, hf, ff] = [0, 0.25, 0.5, 0.75].map((o) => stride(q + o, 5, 3.4)) as [Foot, Foot, Foot, Foot];
      const freeze = still ** 4, shiver = freeze * wave(p, 30) * 0.4;
      const glance = p > 0.25 && p < 0.75 ? -1.5 : 0.9;
      return {
        ...STALK, x: shiver, hipR: 6, hipY: 40.5 + freeze * 2, chestR: 5.4, chestY: 42 + freeze * 2, haunch: 0,
        headX: 8.5 - freeze * 2.5, headY: -4.5 + freeze * 0.6, headTilt: freeze * (p > 0.25 && p < 0.75 ? -5 : 4), faceX: 1 + freeze * glance,
        ear: 0.45 + freeze * 0.4, tailA: 192, tailC: 8 + wave(p) * 6, tailL: 14,
        hnX: 24 + hn.dx, hnY: hn.h, fnX: 45 + fn.dx, fnY: fn.h, hfX: 27 + hf.dx, hfY: hf.h, ffX: 47 + ff.dx, ffY: ff.h,
      };
    },
  }),
  defineMotion({
    id: 'chatter', label: { ja: 'ケケケケ', en: 'Chatter' }, duration: 2600,
    pose: (p) => {
      const eager = smooth(Math.min(1, Math.max(0, (p - 0.08) / 0.12))) * smooth(Math.min(1, Math.max(0, (0.94 - p) / 0.12)));
      const on = between(p, 0.18, 0.82);
      const jaw = on ? Number(wrap(p * 10) < 0.5) : 0;
      return {
        ...SIT, chestX: 37 + eager * 1.2, chestY: 36 - eager * 0.6,
        headX: 3 + eager * 1 + wave(p) * 0.4, headY: -11 + jaw * 0.6, headTilt: -16 - eager * 7 + jaw * 2.5,
        faceX: 2, faceY: -1.5, eyes: 'wide', mouthShape: 'yawn', mouth: jaw * 0.5,
        tailA: SIT.tailA - eager * 6 + wave(p, 2) * 4, tailC: -55 + wave(p, 4) * (12 + eager * 22),
        effects: on ? [0, 1, 2, 3].flatMap((i): Effect[] => (p > 0.2 + i * 0.07 ? [{ glyph: 'ke', x: 45 + i * 6, y: 4 + ((i + Math.floor(p * 20)) % 2) }] : [])) : [],
      };
    },
  }),
  defineMotion({
    id: 'hunt', label: { ja: 'お尻フリフリ', en: 'Butt wiggle' }, duration: 2400, next: 'pounce',
    // locked on: dead still, then the rump starts to shimmy, faster and wider
    pose: (p) => wiggle(STALK, wave(p, 6), smooth(Math.min(1, Math.max(0, (p - 0.16) / 0.22))) * smooth(Math.min(1, (1 - p) / 0.12))),
  }),
  defineMotion({
    id: 'pounce', label: { ja: '飛びかかり', en: 'Pounce' }, duration: 2800, next: 'stand',
    // a longer leap, and then no creeping back to the start: that takes up the 9 units the pose gives back
    travel: (p) => 14 * ramp(p, 0.42, 0.61) + 4.5 * ramp(p, 0.81, 0.91) + 4.5 * ramp(p, 0.91, 1),
    pose: (p) => {
      const ready: Pose = { ...STALK, x: -4, tailL: 11 };
      const coil = { x: -5, hipY: 44.5, chestY: 45.5, chestX: 41, hnX: 26, hfX: 30, arch: 2, ear: 0.3, tailA: 170, tailC: -15 } as const;
      const fly = { x: 1, y: -12, hipX: 24, hipY: 39, chestX: 43, chestY: 36, arch: -1.2, headX: 8, headY: -5.5, headTilt: 6, haunch: 0, hnX: 13, hnY: 4, hfX: 17, hfY: 3, fnX: 54, fnY: 9, ffX: 57, ffY: 7, tailA: 162, tailC: -22, ear: 0.25 } as const;
      const strike = { x: 5, y: 0, hipX: 28, hipY: 35, chestX: 42, chestY: 43.5, arch: 2.2, headX: 8, headY: -4, headTilt: 10, haunch: 0, hnX: 25, hnY: 3, hfX: 29, hfY: 2, fnX: 52, ffX: 55, tailA: 112, tailC: -42, ear: 0.2 } as const;
      const hold = { x: 5, hipY: 41, chestY: 45, headX: 8, headY: -4, headTilt: 12, fnX: 51, ffX: 54, tailA: 145, tailC: -42 } as const;
      const reset = { x: 0.5, hipY: 41, chestY: 44.5, fnY: 2.5, hfY: 2, tailA: 165, tailC: -10 } as const;
      const pose = keyframes(ready, [
        { at: 0 }, { at: 0.36 }, { at: 0.42, pose: coil }, { at: 0.51, pose: fly, ease: (k) => 1 - (1 - k) ** 2 }, { at: 0.61, pose: strike, ease: (k) => k * k },
        { at: 0.69, pose: hold }, { at: 0.81, pose: hold }, { at: 0.91, pose: reset }, { at: 1 },
      ], p);
      if (p < 0.36) return wiggle(pose, wave(p / 0.36, 4), Math.sin((p / 0.36) * Math.PI));
      return between(p, 0.6, 0.69) ? { ...pose, effects: [{ glyph: 'dust', x: 55, y: 49 }] } : pose;
    },
  }),
] satisfies Motion[];
type Foot = ReturnType<typeof stride>;

export type MotionId = (typeof list)[number]['id'];
export const MOTIONS: ReadonlyMap<string, Motion> = new Map(list.map((m) => [m.id, m]));
