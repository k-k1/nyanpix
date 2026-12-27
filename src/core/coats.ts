import type { Amount, Coat, Layer } from './coat.ts';

export const defineCoat = <const T extends Coat>(coat: T): T => coat;

const BROWN = { base: '#a98058', dark: '#4e3629', cream: '#e6cda6', white: '#fbf7f0' };
const SILVER = { base: '#a9b0ba', dark: '#4c5462', cream: '#e2e6ea', white: '#fafafa' };
const BLUE = { base: '#97a2b6', dark: '#5c6883', cream: '#e3dfdc', white: '#fafafa' };
const RED = { base: '#e9a052', dark: '#c26a2a', cream: '#fbe0b4', white: '#fffaf1' };
const muzzle: Layer = { type: 'muzzle', color: 'cream' };
const stripes = (pattern: 'mackerel' | 'classic' | 'spotted' | 'ticked' = 'mackerel'): Layer =>
  ({ type: 'tabby', color: 'dark', pattern });
const white = (amount: Amount): Layer => ({ type: 'white', color: 'white', amount });

/**
 * Layers follow how real coats are built: ground colour -> tabby -> orange patches -> white.
 * Order matters, and white always comes last.
 */
const list = [
  defineCoat({ id: 'white', label: { ja: '白', en: 'White' }, palette: { base: '#f7f3ee' }, layers: [], eyes: '#5aa9d6' }),
  defineCoat({ id: 'black', label: { ja: '黒', en: 'Black' }, palette: { base: '#35323f' }, layers: [], eyes: '#f0c23c', nose: '#6b5560', outline: '#14121b' }),
  defineCoat({ id: 'blue', label: { ja: 'ブルー', en: 'Blue' }, palette: { base: '#7f8ba1' }, layers: [], eyes: '#e2a63a', nose: '#646478' }),
  defineCoat({ id: 'blue-tabby', label: { ja: 'ブルータビー', en: 'Blue tabby' }, palette: BLUE, layers: [stripes(), muzzle], eyes: '#c9a83c' }),
  defineCoat({ id: 'blue-white', label: { ja: 'ブルー白', en: 'Blue & white' }, palette: { base: '#7f8ba1', white: '#fafafa' }, layers: [white([0.4, 0.62])], eyes: '#e2a63a' }),
  defineCoat({ id: 'cream', label: { ja: 'クリーム', en: 'Cream' }, palette: { base: '#f4d9b0', dark: '#e3b983', cream: '#fdf1dc' }, layers: [stripes('ticked'), muzzle], eyes: '#c98b34' }),
  defineCoat({ id: 'cream-white', label: { ja: 'クリーム白', en: 'Cream & white' }, palette: { base: '#f0cf9f', dark: '#dcae76', white: '#fffcf6' }, layers: [stripes('ticked'), white([0.4, 0.62])], eyes: '#c98b34' }),
  defineCoat({ id: 'red-tabby', label: { ja: '茶トラ', en: 'Orange tabby' }, palette: RED, layers: [stripes(), muzzle], eyes: '#7fae3f' }),
  defineCoat({ id: 'red-white', label: { ja: '茶白', en: 'Orange & white' }, palette: RED, layers: [stripes(), white([0.4, 0.62])], eyes: '#d39a2d' }),
  defineCoat({ id: 'kiji', label: { ja: 'キジトラ', en: 'Brown mackerel tabby' }, palette: BROWN, layers: [stripes(), muzzle], eyes: '#a8bf45' }),
  defineCoat({ id: 'kiji-white', label: { ja: 'キジ白', en: 'Brown tabby & white' }, palette: BROWN, layers: [stripes(), white([0.4, 0.62])], eyes: '#a8bf45' }),
  defineCoat({ id: 'saba', label: { ja: 'サバトラ', en: 'Silver mackerel tabby' }, palette: SILVER, layers: [stripes(), muzzle], eyes: '#8fc05a' }),
  defineCoat({ id: 'saba-white', label: { ja: 'サバ白', en: 'Silver tabby & white' }, palette: SILVER, layers: [stripes(), white([0.4, 0.62])], eyes: '#e0b03c' }),
  defineCoat({ id: 'classic-tabby', label: { ja: 'クラシックタビー', en: 'Classic tabby' }, palette: { ...SILVER, dark: '#33363f' }, layers: [stripes('classic'), muzzle], eyes: '#7fc06a' }),
  defineCoat({ id: 'spotted', label: { ja: 'スポット', en: 'Spotted (Bengal)' }, palette: { base: '#d6a262', dark: '#5a3623', cream: '#f5dfb8' }, layers: [stripes('spotted'), muzzle], eyes: '#8dbb58' }),
  defineCoat({ id: 'tuxedo', label: { ja: 'ハチワレ', en: 'Tuxedo' }, palette: { base: '#35323f', white: '#faf8f6' }, layers: [white([0.36, 0.56])], eyes: '#e2c044', outline: '#191620' }),
  defineCoat({ id: 'buchi', label: { ja: '白黒ブチ', en: 'Cow cat' }, palette: { base: '#faf8f6', black: '#35323f' }, layers: [{ type: 'patches', color: 'black', amount: [0.3, 0.46], size: 8, saddle: true }], eyes: '#d9b23a' }),
  defineCoat({ id: 'calico', label: { ja: '三毛', en: 'Calico' }, palette: { base: '#3a3440', red: '#e79345', white: '#fffaf2' }, layers: [{ type: 'patches', color: 'red', amount: [0.4, 0.62], size: 7 }, white([0.5, 0.72]), { type: 'patches', color: 'white', amount: [0.36, 0.54], size: 7, salt: 3 }], eyes: '#d8a32f' }),
  defineCoat({ id: 'dilute-calico', label: { ja: 'パステル三毛', en: 'Dilute calico' }, palette: { base: '#8f97a8', red: '#f1cd9d', white: '#fffaf4' }, layers: [{ type: 'patches', color: 'red', amount: [0.4, 0.62], size: 7 }, white([0.5, 0.72]), { type: 'patches', color: 'white', amount: [0.36, 0.54], size: 7, salt: 3 }], eyes: '#79b27a' }),
  defineCoat({ id: 'tortie', label: { ja: 'サビ', en: 'Tortoiseshell' }, palette: { base: '#3b3036', red: '#b9662f', pale: '#dc9a52' }, layers: [{ type: 'patches', color: 'red', amount: [0.36, 0.62], size: 3 }, { type: 'patches', color: 'pale', amount: 0.24, size: 2.6, salt: 4 }], eyes: '#d9b23a', nose: '#7a5055' }),
  defineCoat({ id: 'point', label: { ja: 'ポイント', en: 'Seal point' }, palette: { base: '#efe0c8', seal: '#5d4338' }, layers: [{ type: 'points', color: 'seal' }], eyes: '#4aa3e0', nose: '#3b2a28' }),
] satisfies Coat[];

export type CoatId = (typeof list)[number]['id'];
export const COATS: ReadonlyMap<string, Coat> = new Map(list.map((c) => [c.id, c]));
