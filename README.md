# nyanpix

[日本語](README.ja.md)

![Five pixel-art cats kneading, scratching, hopping sideways, chattering and pouncing](docs/media/hero.png)

Animated pixel-art cats: any motion × any coat × any fur length. There are no image files; every frame is computed.
The core is dependency-free TypeScript and draws to React, a canvas, a terminal or a PNG.

<table>
<tr><td align="center"><img src="docs/media/sit.png" width="144" alt="Sit"><br>Sit<br><code>sit</code></td><td align="center"><img src="docs/media/walk.png" width="144" alt="Walk"><br>Walk<br><code>walk</code></td><td align="center"><img src="docs/media/stand.png" width="144" alt="Stand"><br>Stand<br><code>stand</code></td><td align="center"><img src="docs/media/run.png" width="144" alt="Run"><br>Run<br><code>run</code></td><td align="center"><img src="docs/media/yawn.png" width="144" alt="Yawn"><br>Yawn<br><code>yawn</code></td></tr>
<tr><td align="center"><img src="docs/media/groom.png" width="144" alt="Wash face"><br>Wash face<br><code>groom</code></td><td align="center"><img src="docs/media/stretch.png" width="144" alt="Stretch"><br>Stretch<br><code>stretch</code></td><td align="center"><img src="docs/media/hiss.png" width="144" alt="Hiss"><br>Hiss<br><code>hiss</code></td><td align="center"><img src="docs/media/threaten.png" width="144" alt="Halloween cat"><br>Halloween cat<br><code>threaten</code></td><td align="center"><img src="docs/media/yanno-step.png" width="144" alt="Crab walk"><br>Crab walk<br><code>yanno-step</code></td></tr>
<tr><td align="center"><img src="docs/media/nuzzle.png" width="144" alt="Nuzzle"><br>Nuzzle<br><code>nuzzle</code></td><td align="center"><img src="docs/media/purr.png" width="144" alt="Purr"><br>Purr<br><code>purr</code></td><td align="center"><img src="docs/media/knead.png" width="144" alt="Make biscuits"><br>Make biscuits<br><code>knead</code></td><td align="center"><img src="docs/media/sleep.png" width="144" alt="Sleep"><br>Sleep<br><code>sleep</code></td><td align="center"><img src="docs/media/scratch.png" width="144" alt="Scratch"><br>Scratch<br><code>scratch</code></td></tr>
<tr><td align="center"><img src="docs/media/sneak.png" width="144" alt="Sneak"><br>Sneak<br><code>sneak</code></td><td align="center"><img src="docs/media/chatter.png" width="144" alt="Chatter"><br>Chatter<br><code>chatter</code></td><td align="center"><img src="docs/media/hunt.png" width="144" alt="Butt wiggle"><br>Butt wiggle<br><code>hunt</code></td><td align="center"><img src="docs/media/pounce.png" width="144" alt="Pounce"><br>Pounce<br><code>pounce</code></td></tr>
</table>

## Usage

### npm (React, Node, any bundler)

```sh
npm install nyanpix
```

```tsx
import { NyanPix } from 'nyanpix/react';

<NyanPix coat="calico" fur="long" motion="yawn" />
<NyanPix auto />                                             // the cat decides what to do next
<NyanPix code="10d009000100204825" />                        // rebuild a cat from its code
<NyanPix coat="black" motion="hiss" loop={false} onMotionEnd={() => {}} />
```

```ts
import { drawCat, encodeCat, decodeCat, randomCat } from 'nyanpix'; // drawCat returns one RGBA frame
import { encodePng, renderMotion } from 'nyanpix/node';             // transparent PNG / animated PNG
```

It is plain ESM with type definitions, so Vite and other bundlers need no plugin or configuration. React 18 or later.

### Without installing (one line of HTML)

A single `<script>` tag also works. jsDelivr is a free delivery service (CDN) that serves any package published on npm.
nyanpix is not on npm yet, so **this will work once it is published**.

```html
<script src="https://cdn.jsdelivr.net/npm/nyanpix@0.1.0"></script>
<nyan-pix coat="buchi" motion="yanno-step" seed="42"></nyan-pix>
```

`@0.1.0` in the URL is the version. Keeping it there means a new release will not suddenly change how your cats look or move.

`window.NyanPix` also has `drawCat`, `encodeCat` and the rest. To draw on your own canvas: `NyanPix.mountCat(canvas, { coat: 'kiji' })`.
To use `<nyan-pix>` from npm: `import 'nyanpix/element'`.

### In a README

A README cannot run scripts, but it can show an animated PNG. The pictures on this page come from `npm run media`; `node examples/export.ts <coat> <motion>` makes a single one.

## Auto mode

With `auto` the cat picks its own motions and moves smoothly between them (groom → yawn → purr → sleep, and so on). The same `seed` gives the same order. It never picks any of its last 4 motions.
Listen with `onMotionChange(id)`, or the `motionchange` event on `<nyan-pix auto>`. Without React or a canvas, use `AutoCat` and `CatPlayer` directly.

## Body

| | Values |
|---|---|
| `tail` | `long` `short` `bob` `kinked` |
| `ears` | `upright` `folded` (hides a sakura ear) |
| `age` | `adult` `kitten` |

## Eyes and ears

```tsx
<NyanPix coat="black" eyes="#7fb845" />
<NyanPix coat="white" eyes={{ left: '#4aa3e0', right: '#efc736' }} />  // odd eyes
<NyanPix coat="kiji" sakuraEar="right" />                              // notched ear
```

A *sakura ear* is the petal-shaped notch that marks a neutered community cat in Japan.
In HTML: `<nyan-pix eyes="#4aa3e0 #efc736" sakura-ear="right">` (left eye first). Left and right are the cat's own, and `flip` does not swap them.
Natural eye colours are in `EYE_COLORS`: `blue` `aqua` `green` `yellow` `amber` `copper`.

## Cat codes

`encodeCat` packs coat, fur, motion, auto mode, body, seed, sakura ear, direction, speed and size into 20 hex digits (up to 38 with custom eye or outline colours).
`decodeCat` reverses it. Two check digits catch typing mistakes. Custom coats and motions cannot be encoded.

### Random parts

Fill a part with `f` and it is random every time. `ffffffffffffffffffff` (twenty f's) is a fully random cat.

```
2 0d 0 09 0001 00 00 20 48 xx
| |  | |  |    |  |  |  |  └ check (ff skips it, for codes edited by hand)
| |  | |  |    |  |  |  └ width in dots (ff = the normal 72)
| |  | |  |    |  |  └ speed (ff = the normal 1)
| |  | |  |    |  └ flags (ff = random eyes, sakura ear and direction)
| |  | |  |    └ body (ff = random tail, ears and age)
| |  | |  └ pattern seed (ffff = random)
| |  | └ motion (7f = random, ff = random + auto)
| |  └ fur length (f = random)
| └ coat (ff = random)
└ version (f = the current one)
```

For example, `20dfffffffffffffffff` is "a calico, surprise me with the rest".
Values work too: `<NyanPix coat="calico" seed="random" fur="random" />`, `encodeCat({ coat: 'calico', seed: 'random' })`.
A random cat stays the same while it is on screen. To keep one for good, settle it with `rollCat(parseCat(code))` and pass the result to `encodeCat`; on `<nyan-pix>`, read `element.currentCode`.

## Size

`width` sets the number of dots across, 24 to 72 (height is 7/9 of it). The cat is redrawn at that size, not shrunk. `scale` is how many screen pixels one dot takes (4 by default).
For a smaller picture with the same dots, lower `scale`: `scale={1}` is 72×56 px. On a high-density screen, `scale={1 / devicePixelRatio}` maps one dot to one physical pixel and is still sharp.

| Width | What you get |
|---|---|
| 72 (default) | Everything |
| 48 | Coat and motion read well. No lettering such as シャー |
| 36, 32 | Eyes are one dot. Motions still read |
| 24 (minimum) | A cat of a recognisable colour. Fine motion and stripes are lost, and effects such as hearts are off |

## Ids

| | id |
|---|---|
| Coats | `white` `black` `gray` `cream` `red-tabby` `red-white` `kiji` (brown mackerel tabby) `kiji-white` `saba` (silver mackerel tabby) `saba-white` `classic-tabby` `spotted` `tuxedo` `buchi` (cow cat: white with black patches) `calico` `dilute-calico` `tortie` `point` |
| Fur | `short` `medium` `long` |

The motions are in the table at the top. Changing `seed` (0 to 65534) moves the patches and white areas of the same coat. `randomCat()` picks a coat, fur length and seed together.

## Development

```sh
npm run dev                            # gallery
npm test && npm run typecheck
npm run cat -- calico yanno-step       # play in a terminal (true colour, 72 columns or more)
npm run sheet                          # contact sheets of every motion and coat, into out/
npm run media                          # the pictures on this page
node examples/export.ts kiji walk      # animated PNG and sprite sheet
node examples/bench.ts                 # CPU time per frame
```

For the design, and how to add motions and coats, see [docs/design.md](docs/design.md).

## License

[MIT](LICENSE)
