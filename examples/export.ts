// node examples/export.ts <coat> <motion> [fur] [scale]  -> out/<name>.png (animated PNG) and out/<name>-sheet.png
import { mkdirSync, writeFileSync } from 'node:fs';
import type { CoatId, FurId, MotionId } from '../src/index.ts';
import { encodePng, renderMotion, spriteSheet, upscale } from '../src/node/index.ts';

const [coat = 'calico', motion = 'yanno-step', fur = 'short', scale = '4'] = process.argv.slice(2);
const { frames, fps } = renderMotion({ coat: coat as CoatId, motion: motion as MotionId, fur: fur as FurId });
mkdirSync('out', { recursive: true });
writeFileSync(`out/${coat}-${motion}.png`, encodePng(frames.map((f) => upscale(f, Number(scale))), fps));
writeFileSync(`out/${coat}-${motion}-sheet.png`, encodePng(spriteSheet(frames)));
console.log(`${frames.length} frames at ${fps.toFixed(1)} fps -> out/${coat}-${motion}.png`);
