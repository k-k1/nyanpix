import { GROUND, type Pose } from './pose.ts';
import { ADULT, PROPORTIONS, type Body } from './body.ts';
import type { Surface } from './coat.ts';

/** Fur length: pure geometry, so any coat works at any length. */
export interface Fur { length: number; tail: number }
export const FURS = {
  short: { length: 0, tail: 0 },
  medium: { length: 1.5, tail: 1.2 },
  long: { length: 3.8, tail: 4 },
} satisfies Record<string, Fur>;
export type FurId = keyof typeof FURS;

export interface Hit { u: number; v: number; inner?: boolean }
export interface Part {
  part: Surface['part'];
  index: number;
  /** lines are drawn where different groups meet */
  group: 'tail' | 'far' | 'body' | 'haunch' | 'near' | 'head' | 'ear';
  box: Box;
  hit(x: number, y: number): Hit | null;
}

type Pt = { x: number; y: number };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** saw-tooth tufts, 0..1, anchored to the surface */
const tuft = (t: number) => 1 - (t - Math.floor(t));
const rad = Math.PI / 180;
// Math.hypot is many times slower than this in V8, and this runs per pixel per segment
const length = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** x0, y0, x1, y1: pixels outside cannot hit, so the renderer skips the exact test */
export type Box = readonly [number, number, number, number];
const boxOf = (points: Pt[], pad: number): Box => {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
};

type Shape = Pick<Part, 'hit' | 'box'>;

/** A tube along a polyline: nearest segment gives u (along) and v (across, -1 = left of travel). */
/** `extend` lets u run past 0..1 over the round end caps, so stripes do not smear there. */
function tube(points: Pt[], radius: (u: number, side: number) => number, extend = false): Shape {
  const n = points.length - 1;
  let widest = 0;
  for (let i = 0; i <= 60; i++) widest = Math.max(widest, radius(i / 60, -1), radius(i / 60, 0), radius(i / 60, 1));
  const hit = (x: number, y: number): Hit | null => {
    let best = Infinity, u = 0, side = 0, over = 0;
    for (let i = 0; i < n; i++) {
      const a = points[i]!, b = points[i + 1]!;
      const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1e-6;
      const along = ((x - a.x) * dx + (y - a.y) * dy) / len2, t = clamp(along, 0, 1);
      const px = x - a.x - dx * t, py = y - a.y - dy * t;
      const d = length(px, py);
      const uu = (i + t) / n;
      const score = d / radius(uu, 0);
      if (score < best) {
        best = score; u = uu;
        over = (i === 0 && along < 0) || (i === n - 1 && along > 1) ? (along - t) / n : 0;
        side = (px * dy - py * dx) > 0 ? -d : d;
      }
    }
    const r = radius(u, Math.sign(side));
    const v = side / r;
    return Math.abs(v) <= 1 ? { u: extend ? u + over : u, v } : null;
  };
  return { hit, box: boxOf(points, widest + 1) };
}

function leg(root: Pt, foot: Pt, bend: number, r0: number, fur: number, size: number): Shape {
  r0 *= size;
  const dist = length(foot.x - root.x, foot.y - root.y);
  const slack = clamp(13 * size - dist, 0, 5) * 0.55;
  const knee = { x: (root.x + foot.x) / 2 + bend * slack, y: (root.y + foot.y) / 2 };
  // feathering hangs off the back of the leg and stops above the paw
  const limb = tube([root, knee, { x: foot.x, y: foot.y - 1.5 }], (u, side) =>
    r0 + (1.75 * size - r0) * Math.min(1, u * 1.5) + (u < 0.85 ? fur * (side > 0 ? 0.12 + 0.42 * tuft(-u * 3) : 0.1) : 0));
  const hit: Part['hit'] = (x, y) => {
    // the paw: a small flat-bottomed oval that sticks out forward
    const px = (x - foot.x - 0.8) / (2.7 * size), py = (y - foot.y + 1.4) / 1.6;
    if (px * px + py * py <= 1) return { u: 1, v: px };
    const h = limb.hit(x, y);
    // nothing pokes out below a planted paw, but a raised limb hangs down from it
    return h && (y <= foot.y || foot.y < root.y) ? { u: h.u * 0.95, v: h.v } : null;
  };
  return { hit, box: boxOf([root, knee, foot], r0 + 2 + fur * 0.6) };
}

const HEAD_RX = 8.6, HEAD_RY = 7;

/** head units: 1 = one pixel on an adult, so everything in this frame scales with the head */
export function headLocal(pose: Pose, size: number): { cx: number; cy: number; toLocal(x: number, y: number): Pt; toWorld(x: number, y: number): Pt } {
  const cx = pose.x + pose.chestX + pose.headX, cy = pose.y + pose.chestY + pose.headY;
  const c = Math.cos(pose.headTilt * rad), s = Math.sin(pose.headTilt * rad);
  return {
    cx, cy,
    toLocal: (x, y) => ({ x: ((x - cx) * c + (y - cy) * s) / size, y: (-(x - cx) * s + (y - cy) * c) / size }),
    toWorld: (x, y) => ({ x: cx + (x * c - y * s) * size, y: cy + (x * s + y * c) * size }),
  };
}

function inTriangle(p: Pt, a: Pt, b: Pt, c: Pt): boolean {
  const e = (q: Pt, r: Pt) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y);
  const d1 = e(a, b), d2 = e(b, c), d3 = e(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/** Turn a pose into parts, back to front. */
export function buildParts(pose: Pose, fur: Fur, notched: -1 | 0 | 1 = 0, build: Body = ADULT): Part[] {
  const { limb, head: headSize } = PROPORTIONS[build.age];
  const at = (x: number, y: number): Pt => ({ x: x + pose.x, y: y + pose.y });
  const hip = at(pose.hipX, pose.hipY), chest = at(pose.chestX, pose.chestY);
  const dx = chest.x - hip.x, dy = chest.y - hip.y, len = length(dx, dy) || 1;
  const up = { x: dy / len, y: -dx / len };
  const ctrl = { x: (hip.x + chest.x) / 2 + up.x * pose.arch * 2, y: (hip.y + chest.y) / 2 + up.y * pose.arch * 2 };
  const spine: Pt[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, k = 1 - t;
    spine.push({ x: k * k * hip.x + 2 * k * t * ctrl.x + t * t * chest.x, y: k * k * hip.y + 2 * k * t * ctrl.y + t * t * chest.y });
  }
  const body = tube(spine, (u, side) => {
    const r = pose.hipR + (pose.chestR - pose.hipR) * u;
    if (side === 0) return r;
    const hang = fur.length * (side > 0 ? 0.3 + 0.9 * tuft(u * 4) : 0.15 + 0.4 * tuft(u * 5));
    const raised = side < 0 ? pose.puff * (0.2 + 2.8 * tuft(u * 6)) : pose.puff * 0.3;
    return r + hang + raised;
  }, true);

  // tail
  const tail: Pt[] = [];
  const back = { x: -dx / len, y: -dy / len };
  let tx = hip.x + back.x * (pose.hipR - 2) + up.x * 2, ty = hip.y + back.y * (pose.hipR - 2) + up.y * 2;
  const steps = 12;
  tail.push({ x: tx, y: ty });
  for (let i = 0; i < steps; i++) {
    const kink = build.tail === 'kinked' && i >= 8 ? 80 : 0;
    const a = (pose.tailA + pose.tailC * ((i + 0.5) / steps) + kink) * rad;
    tx += Math.cos(a) * pose.tailL / steps;
    ty = Math.min(GROUND - 1.6, ty - Math.sin(a) * pose.tailL / steps);
    tail.push({ x: tx, y: ty });
  }
  const tailShape = tube(tail, (u, side) => {
    // a plume: widest past the middle, still bushy near the tip
    const plume = Math.sin(Math.PI * (0.1 + 0.78 * u ** 1.25));
    const full = fur.tail * (build.tail === 'bob' ? 0.5 : 1) * plume + pose.puff * 3 * Math.sin(Math.min(1, u + 0.2) * Math.PI * 0.85);
    return pose.tailW + full * (side === 0 ? 1 : 0.55 + 0.75 * tuft(-u * 5));
  });

  const foot = (x: number, h: number) => ({ x: x + pose.x, y: GROUND + Math.min(0, pose.y) - h });
  const shoulder = { x: chest.x, y: chest.y + 2 }, rump = { x: hip.x, y: hip.y + 1 };
  const far: Part[] = [
    { part: 'leg', index: 3, group: 'far', ...leg({ x: rump.x + 2, y: rump.y }, foot(pose.hfX, pose.hfY), -1, 3, fur.length, limb) },
    { part: 'leg', index: 1, group: 'far', ...leg({ x: shoulder.x + 2, y: shoulder.y }, foot(pose.ffX, pose.ffY), -0.5, 2.4, fur.length, limb) },
  ];
  const nearHind: Part = { part: 'leg', index: 2, group: 'near', ...leg(rump, foot(pose.hnX, pose.hnY), pose.kickOver ? 5 : -1, 3.6, fur.length, limb) };
  const nearFront: Part = { part: 'leg', index: 0, group: 'near', ...leg(shoulder, foot(pose.fnX, pose.fnY), -0.5, 2.6, fur.length, limb) };

  const haunchR = pose.hipR - 1.2;
  const haunch: Part = {
    part: 'body', index: 0, group: 'haunch', box: body.box,
    hit: (x, y) => length(x - hip.x - 1, y - hip.y - 1.5) <= haunchR && y <= GROUND ? body.hit(x, y) : null,
  };

  // head and ears share one local frame
  const frame = headLocal(pose, headSize);
  const cheeks = fur.length * 0.85 + pose.puff * 0.8;
  const head: Part = {
    part: 'head', index: 0, group: 'head', box: boxOf([{ x: frame.cx, y: frame.cy }], HEAD_RX + cheeks * 1.3 + 2),
    hit: (x, y) => {
      const p = frame.toLocal(x, y);
      const low = clamp((p.y + 1) / HEAD_RY, 0, 1);
      const rx = HEAD_RX + cheeks * low * (0.5 + 0.8 * tuft(p.y / 3.2));
      const u = p.x / rx, v = p.y / (HEAD_RY + cheeks * 0.25);
      return Math.abs(u) ** 2.3 + Math.abs(v) ** 2.3 <= 1 ? { u, v } : null;
    },
  };
  const folded = build.ears === 'folded';
  const ears: Part[] = [-1, 1].map((side) => {
    const f = pose.ear;
    const lerp = (a: number, b: number) => a + (b - a) * f;
    if (folded) {
      // a low cap whose tip drops forward over the forehead, so it is drawn in front of the head
      const base = { x: side * 2.4, y: -6 }, outer = { x: side * 8.6, y: -2.6 };
      const ridge = { x: side * lerp(6.6, 8), y: lerp(-9, -7.2) }, flap = { x: side * lerp(5.4, 6.8), y: lerp(-2.6, -2) };
      return {
        part: 'ear', index: side, group: 'ear', box: boxOf([base, outer, ridge, flap].map((q) => frame.toWorld(q.x, q.y)), 1),
        hit: (x, y) => {
          const p = frame.toLocal(x, y);
          return inTriangle(p, base, ridge, outer) || inTriangle(p, base, outer, flap) ? { u: p.x / HEAD_RX, v: p.y / HEAD_RY } : null;
        },
      };
    }
    // a kitten's ears sit low on the sides of the head and point outward
    const young = build.age === 'kitten';
    const a = { x: side * (young ? 3.8 : 1.8), y: lerp(-5.6, -5.4) }, b = { x: side * 8.4, y: young ? 0.6 : lerp(-2.2, -0.6) };
    const tip = { x: side * lerp(young ? 11.6 : 7.2, 12.4), y: lerp(young ? -8.6 : -12.2, young ? -2.6 : -4.6) };
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const inset = (q: Pt, k: number) => ({ x: mid.x + (q.x - mid.x) * k, y: mid.y + (q.y - mid.y) * k });
    const [ia, ib, it] = [inset(a, 0.5), inset(b, 0.55), inset(tip, 0.7)];
    // the sakura ear: the tip is cut away in a V, so it is always smaller than a whole ear
    const h = length(tip.x - mid.x, tip.y - mid.y), ax = (tip.x - mid.x) / h, ay = (tip.y - mid.y) / h;
    const off = (down: number, across: number) => ({ x: tip.x - ax * down - ay * across, y: tip.y - ay * down + ax * across });
    const p1 = off(2.6, side * -1.9), p2 = off(2.6, side * 1.7), cut = off(4.8, 0);
    const inEar = side === notched
      ? (p: Pt) => inTriangle(p, a, b, cut) || inTriangle(p, a, p1, cut) || inTriangle(p, b, p2, cut)
      : (p: Pt) => inTriangle(p, a, b, tip);
    return {
      part: 'ear', index: side, group: 'ear', box: boxOf([a, b, tip, p1, p2].map((q) => frame.toWorld(q.x, q.y)), 1),
      hit: (x, y) => {
        const p = frame.toLocal(x, y);
        return inEar(p) ? { u: p.x / HEAD_RX, v: p.y / HEAD_RY, inner: inTriangle(p, ia, ib, it) } : null;
      },
    };
  });

  const tailPart: Part = { part: 'tail', index: 0, group: 'tail', box: tailShape.box, hit: (x, y) => (y <= GROUND ? tailShape.hit(x, y) : null) };
  const parts: Part[] = [];
  if (!pose.tailFront) parts.push(tailPart);
  parts.push(...far);
  if (pose.haunch <= 0.5 && !pose.kickOver) parts.push(nearHind);
  parts.push({ part: 'body', index: 0, group: 'body', box: body.box, hit: (x, y) => (y <= GROUND ? body.hit(x, y) : null) });
  if (pose.haunch > 0.5) parts.push(...(pose.kickOver ? [] : [nearHind]), haunch);
  if (!pose.pawOver) parts.push(nearFront);
  if (folded) parts.push(head, ...ears);
  else parts.push(...ears, head);
  if (pose.pawOver) parts.push(nearFront);
  if (pose.kickOver) parts.push(nearHind);
  if (pose.tailFront) parts.push(tailPart);
  return parts;
}
