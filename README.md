# nyanpix

[日本語](https://github.com/k-k1/nyanpix/blob/main/README.ja.md)

[![Five pixel-art cats kneading, scratching, hopping sideways, chattering and pouncing](https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/hero.png)](https://k-k1.github.io/nyanpix/)

**[▶ Play with the cats in your browser](https://k-k1.github.io/nyanpix/)** · **[🎲 Meet a random cat](https://k-k1.github.io/nyanpix/?cat=ffffffffffffffffffff)**

Animated pixel-art cats: any motion × any coat × any fur length. There are no image files; every frame is computed.
The core is dependency-free TypeScript and draws to React, a canvas, a terminal or a PNG.

<table>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/sit.png" width="144" alt="Sit"><br>Sit<br><code>sit</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/walk.png" width="144" alt="Walk"><br>Walk<br><code>walk</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/stand.png" width="144" alt="Stand"><br>Stand<br><code>stand</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/run.png" width="144" alt="Run"><br>Run<br><code>run</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/yawn.png" width="144" alt="Yawn"><br>Yawn<br><code>yawn</code></td></tr>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/groom.png" width="144" alt="Wash face"><br>Wash face<br><code>groom</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/stretch.png" width="144" alt="Stretch"><br>Stretch<br><code>stretch</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/hiss.png" width="144" alt="Hiss"><br>Hiss<br><code>hiss</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/threaten.png" width="144" alt="Halloween cat"><br>Halloween cat<br><code>threaten</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/yanno-step.png" width="144" alt="Crab walk"><br>Crab walk<br><code>yanno-step</code></td></tr>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/nuzzle.png" width="144" alt="Nuzzle"><br>Nuzzle<br><code>nuzzle</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/purr.png" width="144" alt="Purr"><br>Purr<br><code>purr</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/knead.png" width="144" alt="Make biscuits"><br>Make biscuits<br><code>knead</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/sleep.png" width="144" alt="Sleep"><br>Sleep<br><code>sleep</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/scratch.png" width="144" alt="Scratch"><br>Scratch<br><code>scratch</code></td></tr>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/sneak.png" width="144" alt="Sneak"><br>Sneak<br><code>sneak</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/chatter.png" width="144" alt="Chatter"><br>Chatter<br><code>chatter</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/hunt.png" width="144" alt="Butt wiggle"><br>Butt wiggle<br><code>hunt</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/pounce.png" width="144" alt="Pounce"><br>Pounce<br><code>pounce</code></td></tr>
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
<NyanPix roam={600} />                                       // ... and walks around in 600 px
<NyanPix code="10d009000100204825" />                        // rebuild a cat from its code
<NyanPix coat="black" motion="hiss" loop={false} onMotionEnd={() => {}} />
```

```ts
import { drawCat, encodeCat, decodeCat, randomCat } from 'nyanpix'; // drawCat returns one RGBA frame
import { encodePng, renderMotion } from 'nyanpix/node';             // transparent PNG / animated PNG
```

It is plain ESM with type definitions, so Vite and other bundlers need no plugin or configuration. React 18 or later.

### Without installing (one line of HTML)

Add this `<script>` to any page and drop in a cat.

```html
<script src="https://cdn.jsdelivr.net/npm/nyanpix@0.3.1"></script>
<nyan-pix coat="buchi" motion="yanno-step" seed="42"></nyan-pix>
```

jsDelivr is a free delivery service (CDN) that serves any package published on npm. Pinning the version is recommended, so that a new release does not change how your cats look or move.

`window.NyanPix` also has `drawCat`, `encodeCat` and the rest. To draw on your own canvas: `NyanPix.mountCat(canvas, { coat: 'kiji' })`.
To use `<nyan-pix>` from npm: `import 'nyanpix/element'`.

### Making animated PNGs

Clone this repository and run `node examples/export.ts <coat> <motion>` to make an animated PNG in `out/`.

## Auto mode

With `auto` the cat picks its own motions and moves smoothly between them (groom → yawn → purr → sleep, and so on). It never picks any of its last 4 motions.

The order is different every time the cat appears. For the same order every time, give a number: `autoSeed={7}`, or `auto-seed="7"` in HTML. `seed` only decides the markings.

Listen with `onMotionChange(id)`, or the `motionchange` event on `<nyan-pix auto>`. Without React or a canvas, use `AutoCat` and `CatPlayer` directly.

`exclude` lists motions the cat never picks: `exclude={['hiss', 'threaten']}`, or `<nyan-pix auto exclude="hiss threaten">`. At least one motion has to be left.

## Walking around

Give the cat some room with `roam` and it walks, runs, sneaks and pounces along it, stops to do other things, and turns around at the ends.

```tsx
<NyanPix roam={600} scale={2} />                     // 600 CSS pixels wide
<NyanPix roam="fill" scale={2} exclude={['sleep']} />  // all the width of its container, and it never sleeps
```

```html
<nyan-pix roam="fill" scale="2" exclude="sleep hiss"></nyan-pix>
```

`roam` turns on auto mode; walking may come up again within the last 4 motions. With `auto={false}` (`auto="false"` in HTML) the cat keeps to one motion, so `motion="walk"` paces back and forth.
Cat codes do not hold `roam` or `exclude`; set them next to `code`. Without a canvas, use `Roamer`, which gives the pose, the position and the direction.

## Reduced motion and errors

For people who ask their system for reduced motion, the cat is a still picture. It starts and stops moving as that setting changes.

If the browser cannot give the cat a canvas to draw on, `onError(error)` is called once (the `error` event on `<nyan-pix>`), so that you can show something else.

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
| |  | |  |    |  |  |  |  └ checksum (ff skips the check)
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

## Coats and fur length

<table>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/white.png" width="108" alt="White"><br>White<br><code>white</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/black.png" width="108" alt="Black"><br>Black<br><code>black</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/blue.png" width="108" alt="Blue"><br>Blue<br><code>blue</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/blue-tabby.png" width="108" alt="Blue tabby"><br>Blue tabby<br><code>blue-tabby</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/blue-white.png" width="108" alt="Blue &amp; white"><br>Blue &amp; white<br><code>blue-white</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/cream.png" width="108" alt="Cream"><br>Cream<br><code>cream</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/cream-white.png" width="108" alt="Cream &amp; white"><br>Cream &amp; white<br><code>cream-white</code></td></tr>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/red-tabby.png" width="108" alt="Orange tabby"><br>Orange tabby<br><code>red-tabby</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/red-white.png" width="108" alt="Orange &amp; white"><br>Orange &amp; white<br><code>red-white</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/kiji.png" width="108" alt="Brown mackerel tabby"><br>Brown mackerel tabby<br><code>kiji</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/kiji-white.png" width="108" alt="Brown tabby &amp; white"><br>Brown tabby &amp; white<br><code>kiji-white</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/saba.png" width="108" alt="Silver mackerel tabby"><br>Silver mackerel tabby<br><code>saba</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/saba-white.png" width="108" alt="Silver tabby &amp; white"><br>Silver tabby &amp; white<br><code>saba-white</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/classic-tabby.png" width="108" alt="Classic tabby"><br>Classic tabby<br><code>classic-tabby</code></td></tr>
<tr><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/spotted.png" width="108" alt="Spotted (Bengal)"><br>Spotted (Bengal)<br><code>spotted</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/tuxedo.png" width="108" alt="Tuxedo"><br>Tuxedo<br><code>tuxedo</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/buchi.png" width="108" alt="Cow cat"><br>Cow cat<br><code>buchi</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/calico.png" width="108" alt="Calico"><br>Calico<br><code>calico</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/dilute-calico.png" width="108" alt="Dilute calico"><br>Dilute calico<br><code>dilute-calico</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/tortie.png" width="108" alt="Tortoiseshell"><br>Tortoiseshell<br><code>tortie</code></td><td align="center"><img src="https://raw.githubusercontent.com/k-k1/nyanpix/main/docs/media/coats/point.png" width="108" alt="Seal point"><br>Seal point<br><code>point</code></td></tr>
</table>

Fur length (`fur`) is `short`, `medium` or `long`.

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

For the design, and how to add motions and coats, see [docs/design.md](https://github.com/k-k1/nyanpix/blob/main/docs/design.md).

## License

[MIT](https://github.com/k-k1/nyanpix/blob/main/LICENSE)
