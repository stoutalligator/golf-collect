/**
 * The reverse of a collectible: its own drawing with every colour turned to brass and the lettering taken off, so the
 * back has exactly the outline of the front. Light and dark parts stay faintly apart, like a stamping.
 */
const DARK = [0xb3, 0x95, 0x56];
const LIGHT = [0xe9, 0xdc, 0xbe];

function brass(hex: string): string {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const t = 0.45 + 0.35 * ((r * 0.3 + g * 0.59 + b * 0.11) / 255);
  return '#' + DARK.map((v, i) => Math.round(v + (LIGHT[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/**
 * Where the words sit on the back, as insets in fractions of the square. The middle for most pieces; the flag-shaped pin
 * (the one drawing on a 122 x 150 canvas) has its cloth up and to the right of its pole.
 */
export function backWordsArea(xml: string) {
  return xml.includes('viewBox="0 0 122 150"')
    ? { left: 0.33, right: 0.14, top: 0.08, bottom: 0.45 }
    : { left: 0.22, right: 0.22, top: 0, bottom: 0 };
}

export function brassBack(xml: string): string {
  return xml
    .replace(/<text\b[\s\S]*?<\/text>/g, '')
    // Colours only where they're values, so ids such as url(#abc) are left alone.
    .replace(/((?:fill|stroke|stop-color)=")(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))(?=")/g, (_, a: string, c: string) => a + brass(c));
}
