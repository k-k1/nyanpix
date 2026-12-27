// node examples/bench.ts  -> CPU ms per frame (CPU time, so a busy machine does not distort it much)
import { MOTIONS, drawCat, type FurId, type MotionId } from '../src/index.ts';
const run = (fur: FurId, rounds: number) => {
  let n = 0;
  const t = process.cpuUsage();
  for (let r = 0; r < rounds; r++) for (const motion of MOTIONS.keys()) for (let i = 0; i < 8; i++, n++) drawCat({ motion: motion as MotionId, fur, coat: 'calico', p: i / 8 });
  const { user, system } = process.cpuUsage(t);
  return ((user + system) / 1000 / n).toFixed(2);
};
run('short', 4); // warm up the JIT
console.log(`short ${run('short', 10)} ms, long ${run('long', 10)} ms per frame`);
