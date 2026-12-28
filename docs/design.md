# Design

[日本語](design.ja.md)

## The decision

**Cats are computed from a pose, not drawn one picture at a time.**
19 motions × 21 coats × 3 fur lengths is 1,197 combinations: over 10,000 pictures at only 10 frames per motion. With sprite images, every new coat would mean redrawing every motion.

```
Motion(p) ──> Pose ──> shape (body parts) ──> coat ──> shading, outline, face ──> RGBA
              numbers  fur length acts here   painted in body coordinates
```

The three axes do not know about each other. A new motion works with every coat and fur length, and a new coat works with every motion.

| Alternative | Why not |
|---|---|
| Sprite images | The number of pictures multiplies. Transitions between motions need drawing too |
| Sprites with palette swaps | Fine for solids and tabbies. Calico and tortie patterns have a different shape, not just different colours |
| Scaling down 3D or vector art | The edges blur and it no longer looks like pixel art |

The price is that no frame is as refined as a hand-drawn one. Only the faces use small hand-placed stamps (`glyphs.ts`).

## Key points

- **Patterns stick to the body.** A coat is painted by "how far along the spine, how far from back to belly", not by screen position. When the back arches, the stripes fan out.
- **Coats are layered the way real ones are.** Ground colour → stripes → patches of red → white. A calico is black + red patches + white; a tortie is the same without the white.
- **Long fur changes the flow of the hair, not only the outline.** Each dot takes its colour from the root of the hair that covers it (`hairRoot`), so colour borders fray equally on every colour. `lock` adds light and dark tufts to solid areas.
- **Motions join up by themselves.** A pose is numbers, so any two can be blended. An interruption starts from the posture on screen. The length of the blend follows how far the body moves, and the feet step across instead of sliding (`transition`).
- **Body type is separate from motion.** Motions are written for a long-tailed adult only, and `fitPose` adapts them.
- **Auto mode is a table of habits.** `src/core/auto.ts` lists what a cat is likely to do next, with weights. Add new motions there too; forgetting is a type error.
- **A roaming cat does not slide.** A motion that goes somewhere says how far with `travel(p)`, matched to its feet. `Roamer` (`src/core/roam.ts`) adds that up, passes the part of a pixel left over to the pose, and turns the cat by way of a front view, which looks the same mirrored.
- **Nothing owns a clock.** `CatPlayer` is given the time, so it behaves the same under requestAnimationFrame, a game loop or a test.
- **12 frames a second.** Smoother motion stops looking like pixel art. `fps` changes it.

## Adding a motion

Add one entry to the list in `src/core/motions.ts`. `p` runs from 0 to 1 over one cycle.

```ts
defineMotion({
  id: 'nod', label: { ja: 'うなずく', en: 'Nod' }, duration: 1200,
  pose: (p) => keyframes(SIT, [
    { at: 0 }, { at: 0.4, pose: { headY: -8, eyes: 'happy' } }, { at: 1 },
  ], p),
})
```

The base poses are `SIT`, `STAND`, `LOAF` and `CROUCH`. You can also pass a motion directly, `motion={nod}`, without listing it. Tests check every listed motion for clipping and for a seam in the loop. They cannot tell whether it looks like a cat: run `npm run sheet` and look.

## Adding a coat

```ts
defineCoat({
  id: 'socks', label: { ja: 'くつした', en: 'Socks' }, eyes: '#e2c044',
  palette: { base: '#35323f', white: '#fff' },
  layers: [(s) => (s.part === 'leg' && s.u > 0.7 ? 'white' : undefined)],
})
```

The ready-made layers are `tabby` (mackerel / classic / spotted / ticked), `patches`, `white`, `points` and `muzzle`. `saddle: true` on `patches` keeps them off the legs, belly and chin. For anything else write a function, as above. Shadow and outline colours are derived from the ground colour.

Give a layer an `amount` range such as `[0.3, 0.6]` and the seed decides how much.

## The promise behind cat codes

People save codes and use them years later. So:

- When you add a built-in coat or motion, append it to the **end** of its table in `src/core/code.ts`. Never reorder or remove.
- If a change to the drawing or a coat turns an existing code into a different-looking cat, raise `VERSION`. The one exception is 0.2.0: on the day of the first release it changed the markings of coats with white (white belly, odd socks, cow-cat patches on the upper side) without raising it.
- All bits set (`f` in every digit of a part) means random, so never use it as a value.
- Never edit the fixed codes in the tests.

Format (version 2), in hex digits: version 1, coat 2, fur 1, motion 2 (top bit = auto), seed 4, body 2, flags 2, speed 2, width 2, [eye colour 6, or 12 for odd eyes], [outline colour 6], check 2. Version 1 has no body part and is still read.

## Packaging

Two outputs come from the same source. The ESM files are plain `tsc` output, and bundlers drop what you do not use. `dist/nyanpix.global.js` is a single file for `<script>` that registers `<nyan-pix>`. The React component and `<nyan-pix>` share `src/dom/mount.ts`, so they behave the same.

## Current limits

- Side view only (it can be mirrored). Front, back and belly-up views need their own set of body parts.
- Fur varies only in length. No curly or hairless coats, short legs or chubby cats.
- No sound.
- One frame takes about 3 ms of CPU (December 2026, development machine). Dozens of cats at once would need a frame cache.
