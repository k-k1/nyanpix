// node examples/terminal.ts [coat] [motion] [fur] [seconds]   needs a truecolor terminal, 72 columns wide
import { CatPlayer, resolveLook, renderFrame, type CoatId, type FurId, type MotionId } from '../src/index.ts';
import { toAnsi } from '../src/node/index.ts';

const [coat = 'calico', motion = 'yanno-step', fur = 'short', seconds = 'Infinity'] = process.argv.slice(2);
const look = resolveLook({ coat: coat as CoatId, fur: fur as FurId });
const player = new CatPlayer(motion as MotionId), start = performance.now();
const quit = () => { process.stdout.write('\x1b[?25h\n'); process.exit(0); };
process.on('SIGINT', quit);
process.stdout.write('\x1b[2J\x1b[?25l');
setInterval(() => {
  const now = performance.now() - start;
  if (now > Number(seconds) * 1000) quit();
  process.stdout.write('\x1b[H' + toAnsi(renderFrame(player.sample(now), look)).replaceAll('\n', '\x1b[K\n'));
}, 1000 / 12);
