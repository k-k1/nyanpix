import type { Eyes, GlyphId } from './pose.ts';

export const GLYPHS: Record<GlyphId, { color: string; rows: string[] }> = {
  heart: { color: '#f0567a', rows: ['.#.#.', '#####', '#####', '.###.', '..#..'] },
  note: { color: '#5a78d8', rows: ['..##', '..#.', '..#.', '###.', '##..'] },
  z: { color: '#6a7fc4', rows: ['####', '..#.', '.#..', '####'] },
  anger: { color: '#e23b3b', rows: ['.#.#.', '##.##', '.....', '##.##', '.#.#.'] },
  go: { color: '#8a5fb8', rows: ['.....#.#', '#####...', '....#...', '....#...', '#####...'] },
  ro: { color: '#8a5fb8', rows: ['#####', '#...#', '#...#', '#####'] },
  shi: { color: '#d63a3a', rows: ['##...#', '.....#', '##...#', '....#.', '####..'] },
  ya: { color: '#d63a3a', rows: ['.#..', '####', '.#.#', '.#..'] },
  bar: { color: '#d63a3a', rows: ['#####'] },
  ke: { color: '#2f8f83', rows: ['.#...', '.####', '#..#.', '...#.', '..#..'] },
  dust: { color: '#b9aa98', rows: ['.#.', '###'] },
  spark: { color: '#f2b632', rows: ['.#.', '###', '.#.'] },
};

/** k = pupil, i = iris, w = glint, l = lid line. Left eye; the right one is mirrored where noted. */
export const EYES: Record<Eyes, { rows: string[]; mirror?: boolean }> = {
  open: { rows: ['iwk', 'ikk', 'ikk'], mirror: false },
  wide: { rows: ['wkk', 'ikk', 'iii'], mirror: false },
  half: { rows: ['lll', 'ikk'], mirror: false },
  closed: { rows: ['...', 'lll'] },
  happy: { rows: ['.l.', 'l.l'] },
  angry: { rows: ['l..', 'ill', 'iki'], mirror: true },
};
