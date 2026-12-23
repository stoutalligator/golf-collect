import { describe, expect, it } from 'vitest';

import { ACCENTS, accentById, alpha, mixHex } from './accents';

/** WCAG contrast between two `#rrggbb` colours. */
const contrast = (a: string, b: string) => {
  const lum = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('colour choices', () => {
  it('keeps text readable on every choice, light and dark', () => {
    for (const a of ACCENTS) {
      // Light: white on a filled button, and the colour as a title on white and on its soft fill.
      expect(contrast(a.light.main, '#FFFFFF'), a.name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a.light.main, a.light.tint), a.name).toBeGreaterThanOrEqual(4.5);
      // Dark: the page colour on a filled button, and the colour on a card and a soft fill.
      expect(contrast(a.dark.main, a.dark.page), a.name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a.dark.main, a.dark.raised), a.name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a.dark.main, a.dark.tint), a.name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('falls back to The Rough', () => {
    expect(accentById(null).id).toBe('rough');
    expect(accentById('gone').id).toBe('rough');
  });

  it('mixes and fades colours', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(alpha('#173D32', 0.1)).toBe('rgba(23,61,50,0.1)');
  });
});
