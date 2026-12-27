// node examples/media.ts  -> docs/media/*.png, the animated pictures in the README, and demo/public/, the gallery's icons
import { mkdirSync, writeFileSync } from 'node:fs';
import { COATS, drawCat, MOTIONS, type CatOptions, type CoatId, type Frame, type MotionId } from '../src/index.ts';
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
  yawn: { coat: 'cream', fur: 'long' }, groom: { coat: 'saba-white' }, stretch: { coat: 'black' }, hiss: { coat: 'blue' },
  threaten: { coat: 'black', fur: 'long' }, 'yanno-step': { coat: 'buchi', seed: 42 }, nuzzle: { coat: 'red-white' }, purr: { coat: 'tortie' },
  knead: { coat: 'dilute-calico' }, sleep: { coat: 'classic-tabby', fur: 'medium' }, scratch: { coat: 'red-white' }, sneak: { coat: 'kiji' },
  chatter: { coat: 'tuxedo' }, hunt: { coat: 'calico', age: 'kitten' }, pounce: { coat: 'saba-white' },
};

mkdirSync(`${OUT}/coats`, { recursive: true });
let bytes = 0;
for (const id of Object.keys(CAST) as MotionId[]) {
  const { frames, fps } = renderMotion({ ...CAST[id], motion: id });
  bytes += save(id, frames, 2, fps);
}
for (const coat of COATS.keys()) bytes += save(`coats/${coat}`, [drawCat({ coat: coat as CoatId, motion: 'stand' })], 2, FPS);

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
// the gallery's icon: the head of a sitting calico, 20 x 20 dots
const ICON = 20, PUBLIC = 'demo/public', sitting = drawCat({ coat: 'calico', motion: 'sit', effects: false });
const icon: Frame = { width: ICON, height: ICON, data: new Uint8ClampedArray(ICON * ICON * 4) };
for (let y = 0; y < ICON; y++) for (let x = 0; x < ICON; x++) {
  // the last two rows hold the shoulders as well: keep the chin, then close it with outline
  if ((y === 18 && x < 4) || (y === 19 && (x < 6 || x > 13))) continue;
  const from = y === 19 ? (13 * sitting.width + 33) * 4 : ((y + 13) * sitting.width + x + 30) * 4;
  icon.data.set(sitting.data.subarray(from, from + 4), (y * ICON + x) * 4);
}
const hex = (i: number) => `#${[0, 1, 2].map((c) => icon.data[i + c]!.toString(16).padStart(2, '0')).join('')}`;
const paths = new Map<string, string>();
for (let y = 0; y < ICON; y++) for (let x = 0; x < ICON; x++) {
  const i = (y * ICON + x) * 4;
  if (icon.data[i + 3]) paths.set(hex(i), `${paths.get(hex(i)) ?? ''}M${x} ${y}h1v1h-1z`);
}
mkdirSync(PUBLIC, { recursive: true });
writeFileSync(`${PUBLIC}/favicon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ICON} ${ICON}" shape-rendering="crispEdges">${[...paths].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</svg>\n`);
writeFileSync(`${PUBLIC}/favicon.png`, encodePng(upscale(icon, 2)));
// home screens want an opaque 180 px square
const TOUCH = 180, face = upscale(icon, 7), edge = (TOUCH - face.width) / 2, touch: Frame = { width: TOUCH, height: TOUCH, data: new Uint8ClampedArray(TOUCH * TOUCH * 4) };
for (let y = 0; y < TOUCH; y++) for (let x = 0; x < TOUCH; x++) {
  const i = ((y - edge) * face.width + x - edge) * 4, inside = x >= edge && y >= edge && x < TOUCH - edge && y < TOUCH - edge;
  touch.data.set(inside && face.data[i + 3] ? face.data.subarray(i, i + 4) : [245, 188, 178, 255], (y * TOUCH + x) * 4);
}
writeFileSync(`${PUBLIC}/apple-touch-icon.png`, encodePng(touch));

console.log(`${Object.keys(CAST).length + COATS.size + 1} files, ${Math.round(bytes / 1024)} kB -> ${OUT}`);
