// node examples/media.ts  -> docs/media/*.png, the animated pictures in the README
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawCat, MOTIONS, type CatOptions, type Frame, type MotionId } from '../src/index.ts';
import { encodePng, renderMotion, spriteSheet, upscale } from '../src/node/index.ts';

const OUT = 'docs/media', FPS = 12;
/** An opaque tile, so that a black cat still shows on a dark page. */
const onTile = (f: Frame): Frame => {
  for (let i = 0; i < f.data.length; i += 4) if (!f.data[i + 3]) f.data.set([246, 226, 208, 255], i);
  return f;
};
const save = (name: string, frames: Frame[], scale: number, fps: number) => {
  const png = encodePng(frames.map((f) => upscale(onTile(f), scale)), fps);
  writeFileSync(`${OUT}/${name}.png`, png);
  return png.length;
};

const CAST: Record<MotionId, CatOptions> = {
  sit: { coat: 'calico' }, stand: { coat: 'kiji' }, walk: { coat: 'red-tabby' }, run: { coat: 'spotted' },
  yawn: { coat: 'cream', fur: 'long' }, groom: { coat: 'saba-white' }, stretch: { coat: 'black' }, hiss: { coat: 'gray' },
  threaten: { coat: 'black', fur: 'long' }, 'yanno-step': { coat: 'buchi', seed: 42 }, nuzzle: { coat: 'red-white' }, purr: { coat: 'tortie' },
  knead: { coat: 'dilute-calico' }, sleep: { coat: 'classic-tabby', fur: 'medium' }, scratch: { coat: 'red-white' }, sneak: { coat: 'kiji' },
  chatter: { coat: 'tuxedo' }, hunt: { coat: 'calico', age: 'kitten' }, pounce: { coat: 'saba-white' },
};

mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const id of Object.keys(CAST) as MotionId[]) {
  const { frames, fps } = renderMotion({ ...CAST[id], motion: id });
  bytes += save(id, frames, 2, fps);
}

// one strip of five cats; every motion is fitted to a whole number of cycles so that the strip loops
const SECONDS = 7.5, STRIP: CatOptions[] = [
  { motion: 'knead', coat: 'calico', fur: 'long' }, { motion: 'scratch', coat: 'red-white' }, { motion: 'yanno-step', coat: 'black' },
  { motion: 'chatter', coat: 'tuxedo' }, { motion: 'pounce', coat: 'kiji', age: 'kitten' },
];
const count = SECONDS * FPS;
bytes += save('hero', Array.from({ length: count }, (_, i) => spriteSheet(STRIP.map((o) => {
  const cycles = Math.max(1, Math.round((SECONDS * 1000) / MOTIONS.get(o.motion as string)!.duration));
  return drawCat({ ...o, p: ((i / count) * cycles) % 1 });
}))), 2, FPS);
console.log(`${Object.keys(CAST).length + 1} files, ${Math.round(bytes / 1024)} kB -> ${OUT}`);
