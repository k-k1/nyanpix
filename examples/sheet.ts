// node examples/sheet.ts [outDir]  -> contact sheets for eyeballing every motion and coat
import { mkdirSync, writeFileSync } from 'node:fs';
import { COATS, FURS, MOTIONS, drawCat, type CoatId, type Frame, type FurId, type MotionId } from '../src/index.ts';
import { encodePng, spriteSheet, upscale } from '../src/node/index.ts';

const out = process.argv[2] ?? 'out';
mkdirSync(out, { recursive: true });
const onPaper = (f: Frame): Frame => {
  for (let i = 0; i < f.data.length; i += 4) if (!f.data[i + 3]) f.data.set([206, 222, 214, 255], i);
  return f;
};
const save = (name: string, frames: Frame[], columns: number, scale: number) =>
  writeFileSync(`${out}/${name}.png`, encodePng(upscale(onPaper(spriteSheet(frames, columns)), scale)));

const phases = Array.from({ length: 8 }, (_, i) => i / 8);
const motions = [...MOTIONS.keys()] as MotionId[], half = Math.ceil(motions.length / 2);
[motions.slice(0, half), motions.slice(half)].forEach((group, n) =>
  save(`motions-${n + 1}`, group.flatMap((motion) => phases.map((p) => drawCat({ motion, p, coat: 'red-tabby' }))), 8, 3));
const coats = [...COATS.keys()] as CoatId[];
save('coats', coats.map((coat) => drawCat({ coat })), 6, 4);
save('coats-stand', coats.map((coat) => drawCat({ coat, motion: 'stand' })), 6, 4);
const furs = Object.keys(FURS) as FurId[];
save('furs', (['white', 'kiji', 'calico'] as const).flatMap((coat) => furs.flatMap((fur) => (['sit', 'stand'] as const).map((motion) => drawCat({ coat, fur, motion })))), 6, 4);
console.log(`wrote sheets to ${out}/`);
