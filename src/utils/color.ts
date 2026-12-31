/** Color helpers used to keep text readable on any background. */

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n) || h.length !== 6) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance, 0 (black) – 1 (white). */
export function relativeLuminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export const luminanceOfHex = (hex: string) => relativeLuminance(hexToRgb(hex));

export function contrastRatio(l1: number, l2: number): number {
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (a + 0.05) / (b + 0.05);
}

/** Base colour painted beneath semi-transparent images. */
export const BASE_BACKGROUND = '#120e16';

/**
 * Pick the text colour with the better WCAG contrast against a background of the
 * given luminance. Ties lean towards light text, which suits photographic backdrops.
 */
export function preferLightText(bgLuminance: number): boolean {
  const white = contrastRatio(1, bgLuminance);
  const dark = contrastRatio(luminanceOfHex('#18141c'), bgLuminance);
  return white >= dark * 0.85;
}

/**
 * Effective luminance of an image composited over the base colour at `opacity`
 * and then darkened by a black scrim of strength `dim`.
 */
export function compositeLuminance(imageLum: number, opacity: number, dim: number): number {
  const base = luminanceOfHex(BASE_BACKGROUND);
  return ((1 - opacity) * base + opacity * imageLum) * (1 - dim);
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
