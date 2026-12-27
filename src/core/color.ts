export type RGB = readonly [number, number, number];
export interface Ramp { light: RGB; base: RGB; shade: RGB; line: RGB; outline: RGB }

export function hex(value: string): RGB {
  const s = value.replace('#', '');
  const full = s.length === 3 ? [...s].map((c) => c + c).join('') : s;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`nyanpix: bad color "${value}"`);
  const n = parseInt(full, 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export const mixRgb = (a: RGB, b: RGB, k: number): RGB =>
  [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * k)) as unknown as RGB;

/** Highlights drift warm and shadows drift violet: the usual pixel-art hue shift. */
export function ramp(value: string): Ramp {
  const base = hex(value);
  const lum = (base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11) / 255;
  return {
    light: mixRgb(base, [255, 246, 226], lum < 0.25 ? 0.13 : 0.28),
    base,
    shade: mixRgb(base, [62, 40, 92], lum < 0.25 ? 0.22 : 0.2),
    // On near-black fur a darker line would vanish, so the inner line goes lighter instead.
    line: lum < 0.2 ? mixRgb(base, [150, 145, 180], 0.32) : mixRgb(base, [48, 26, 50], 0.55),
    outline: mixRgb(base, [44, 24, 44], 0.74),
  };
}
